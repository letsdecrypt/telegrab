use crate::schema::helper::{ArcPgPool, ArcStates, ArcStoragePaths};
use crate::schema::{AdminAuth, RelayTy, from_global_id, to_global_id};
use async_graphql::{Context, ID, InputObject, Object, Result, SimpleObject};
use telegrab_fx::cache::CacheClient;
use telegrab_model::entity::task::Task;

/// Per-album integrity summary
#[derive(SimpleObject, Debug, Clone)]
struct AlbumIntegrity {
    /// Global Album id
    pub id: ID,
    /// Album title (fallback to page title or URL)
    pub title: Option<String>,
    /// Images whose files are absent from disk
    pub missing: i32,
    /// Images whose content hash does not match the recorded hash
    pub corrupt: i32,
    /// Images present on disk but without a hash sidecar (pre-hashing downloads)
    pub unverified: i32,
    /// Total images known for the album
    pub total: i32,
}

/// Library-wide integrity report
#[derive(SimpleObject, Debug, Clone)]
struct IntegrityReport {
    /// Albums that have at least one problem (missing or corrupt images)
    pub problem_albums: Vec<AlbumIntegrity>,
    /// Albums scanned
    pub checked_albums: i32,
    /// Total missing images across the library
    pub missing_images: i32,
    /// Total corrupt images across the library
    pub corrupt_images: i32,
}

/// Input for repairing an album's missing/corrupt images
#[derive(InputObject, Debug, Clone)]
struct RepairAlbumInput {
    /// Global Album id
    pub album_id: ID,
    /// Client mutation id for Relay
    pub client_mutation_id: Option<String>,
}

/// Result of a repair request
#[derive(SimpleObject, Debug, Clone)]
struct RepairAlbumPayload {
    /// Number of download tasks enqueued
    pub enqueued_tasks: i32,
    /// Images reset to pending for re-download
    pub reset_pics: i32,
    /// Client mutation id echoed back
    pub client_mutation_id: Option<String>,
}

/// Library integrity queries
#[derive(Default)]
pub struct IntegrityQuery;

/// Library integrity mutations
#[derive(Default)]
pub struct IntegrityMutation;

#[Object]
impl IntegrityQuery {
    /// Scan the library for missing / corrupt / unverified images.
    ///
    /// Filesystem-bound: verifies hashes only where a sidecar exists.
    async fn integrity_report(&self, ctx: &Context<'_>) -> Result<IntegrityReport> {
        let pool = ctx.data::<ArcPgPool>()?;
        let paths = ctx.data::<ArcStoragePaths>()?;
        let docs = telegrab_flows::album_flow::get_all_albums(pool)
            .await
            .map_err(|e| async_graphql::Error::new(e.to_string()))?;

        let mut problem_albums = Vec::new();
        let mut missing_images = 0;
        let mut corrupt_images = 0;
        let mut checked = 0i32;

        for album in docs {
            let (missing, corrupt, unverified) = telegrab_fx::integrity::album_integrity_counts(
                pool,
                album.id,
                &album.url,
                &paths.pic_dir,
            )
            .await
            .map_err(|e| async_graphql::Error::new(e.to_string()))?;
            checked += 1;
            missing_images += missing as i32;
            corrupt_images += corrupt as i32;
            if missing + corrupt > 0 {
                let total = missing + corrupt + unverified;
                problem_albums.push(AlbumIntegrity {
                    id: ID(to_global_id(RelayTy::Album, album.id as usize)),
                    title: album
                        .title
                        .clone()
                        .or(album.page_title.clone())
                        .or(Some(album.url.clone())),
                    missing: missing as i32,
                    corrupt: corrupt as i32,
                    unverified: unverified as i32,
                    total: total as i32,
                });
            }
        }

        Ok(IntegrityReport {
            problem_albums,
            checked_albums: checked,
            missing_images,
            corrupt_images,
        })
    }
}

#[Object]
impl IntegrityMutation {
    /// Enqueue re-downloads for an album's missing and corrupt images
    async fn repair_album_integrity(
        &self,
        ctx: &Context<'_>,
        input: RepairAlbumInput,
    ) -> Result<RepairAlbumPayload> {
        AdminAuth::require(ctx)?;
        let pool = ctx.data::<ArcPgPool>()?;
        let states = ctx.data::<ArcStates>()?;
        let paths = ctx.data::<ArcStoragePaths>()?;

        let (ty, raw_id) = from_global_id(input.album_id.as_str())?;
        if ty != RelayTy::Album {
            return Err(async_graphql::Error::new(
                "albumId must be an Album global id",
            ));
        }
        let album = telegrab_flows::album_flow::get_album_by_id(pool, raw_id as i32)
            .await
            .map_err(|e| async_graphql::Error::new(e.to_string()))?;

        let results = telegrab_fx::integrity::check_album_integrity(
            pool,
            album.id,
            &album.url,
            &paths.pic_dir,
        )
        .await
        .map_err(|e| async_graphql::Error::new(e.to_string()))?;

        let mut enqueued = 0;
        let mut reset = 0;
        for r in results {
            if r.state != telegrab_fx::integrity::PicState::Missing
                && r.state != telegrab_fx::integrity::PicState::Corrupt
            {
                continue;
            }
            // Reset to pending so the worker will download over the old file
            telegrab_fx::db::pic::update_pic_status(pool, r.pic_id, 0)
                .await
                .map_err(|e| async_graphql::Error::new(e.to_string()))?;
            reset += 1;
            if states.find_pic_in_queue(r.pic_id).await.is_none() {
                states.enqueue(Task::new_pic_download_task(r.pic_id)).await;
                enqueued += 1;
            }
        }

        if let Ok(cache) = ctx.data::<CacheClient>() {
            cache.bump_versions(&["albums", "opds", "stats"]).await;
        }
        Ok(RepairAlbumPayload {
            enqueued_tasks: enqueued,
            reset_pics: reset,
            client_mutation_id: input.client_mutation_id,
        })
    }
}
