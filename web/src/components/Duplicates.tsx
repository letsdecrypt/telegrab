import { useState, useMemo, Suspense } from "react";
import { graphql } from "relay-runtime";
import { useLazyLoadQuery, useMutation, useRefetchableFragment } from "react-relay";
import { toast } from "@/lib/notify";
import { Link } from "@tanstack/react-router";
import { Copy, Shield, Trash2 } from "@/lib/icons";
import { Button, Checkbox, Modal, Tag } from "@animal-island/react";
import { HEADER_HEIGHT } from "@/constants";
import { GallerySkeleton } from "@/components/SkeletonFallbacks";
import type {
  DuplicatesQuery as DuplicatesQueryType,
} from "./__generated__/DuplicatesQuery.graphql";
import type { DuplicatesRefetchQuery } from "./__generated__/DuplicatesRefetchQuery.graphql";
import type {
  DuplicateGroupsFragment$data,
  DuplicateGroupsFragment$key,
} from "./__generated__/DuplicateGroupsFragment.graphql";

type DuplicateGroupsData = DuplicateGroupsFragment$data["duplicateAlbums"];
import type {
  DuplicatesDeleteMutation as DuplicatesDeleteMutationType,
} from "./__generated__/DuplicatesDeleteMutation.graphql";

const DuplicatesQuery = graphql`
  query DuplicatesQuery {
    ...DuplicateGroupsFragment
  }
`;

const DuplicateGroupsFragment = graphql`
  fragment DuplicateGroupsFragment on QueryRoot
  @refetchable(queryName: "DuplicatesRefetchQuery") {
    duplicateAlbums {
      key
      albums {
        id
        albumId
        url
        title
        pageTitle
        pageDate
        count
      }
    }
  }
`;

const DeleteAlbumsMutation = graphql`
  mutation DuplicatesDeleteMutation($ids: [String!]!) {
    deleteAlbums(ids: $ids) {
      deletedIds
      missingIds
    }
  }
`;

function GroupSection({
  groups,
}: {
  groups: DuplicateGroupsData;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [commitDelete] = useMutation<DuplicatesDeleteMutationType>(DeleteAlbumsMutation);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = () => {
    if (selected.size === 0) return;
    const ids = Array.from(selected);
    setIsDeleting(true);
    setDeleteOpen(false);
    commitDelete({
      variables: { ids },
      onCompleted: (response) => {
        setIsDeleting(false);
        const deleted = response.deleteAlbums.deletedIds.length;
        const missing = response.deleteAlbums.missingIds.length;
        toast.success(`${deleted} deleted${missing ? `, ${missing} already gone` : ""}`);
        setSelected(new Set());
      },
      onError: (error) => {
        setIsDeleting(false);
        toast.error(`Delete failed: ${error.message}`);
      },
    });
  };

  return (
    <div className="space-y-4 min-h-[calc(100vh-48px)]">
      <div className="flex items-center gap-3">
        <Button
          type="primary"
          danger
          size="small"
          onClick={() => setDeleteOpen(true)}
          disabled={selected.size === 0 || isDeleting}
          loading={isDeleting}
          icon={<Trash2 />}
        >
          Delete selected ({selected.size})
        </Button>
        <Modal
          open={deleteOpen}
          onClose={() => setDeleteOpen(false)}
          title="Delete duplicate albums"
          width={420}
          typewriter={false}
          footer={
            <div className="flex justify-end gap-2">
              <Button type="default" onClick={() => setDeleteOpen(false)}>
                Cancel
              </Button>
              <Button type="primary" danger onClick={handleDelete}>
                Delete
              </Button>
            </div>
          }
        >
          <p>
            Delete {selected.size} duplicate album(s)? This cannot be undone.
          </p>
        </Modal>
        <span className="text-xs text-muted-foreground">
          first album in each group is the suggested keeper
        </span>
      </div>

      {groups.map((group) => (
        <section key={group.key} className="rounded-lg border p-3 space-y-2">
          <h2 className="text-sm font-semibold truncate" title={group.key}>
            <Copy className="inline h-4 w-4 mr-1.5 text-muted-foreground" />
            key: <span className="font-mono text-xs">{group.key}</span>
          </h2>
          <ul className="space-y-1.5">
            {group.albums.map((album, idx) => {
              const isSelected = selected.has(album.id);
              return (
                <li
                  key={album.id}
                  className="flex items-center gap-3 text-sm rounded-md px-2 py-1.5 hover:bg-muted/50"
                >
                  {idx === 0 ? (
                    <Tag size="small" color="app-green" variant="soft" className="gap-1 shrink-0">
                      <Shield className="h-3 w-3" />
                      keep
                    </Tag>
                  ) : (
                    <Checkbox
                      className="shrink-0"
                      options={[
                        {
                          value: album.id,
                          label: (
                            <span className="sr-only">
                              select album {album.albumId} for deletion
                            </span>
                          ),
                        },
                      ]}
                      value={isSelected ? [album.id] : []}
                      onChange={(values) => {
                        const now = values.includes(album.id);
                        if (now !== isSelected) toggle(album.id);
                      }}
                    />
                  )}
                  <Tag size="small" color="default" variant="outlined" className="shrink-0">
                    album {album.albumId}
                  </Tag>
                  <Link
                    to="/album/$id"
                    params={{ id: album.id }}
                    className="flex-1 truncate hover:underline"
                  >
                    {album.title || album.pageTitle || album.url}
                  </Link>
                  <span className="text-xs text-muted-foreground shrink-0">
                    {album.count ?? "?"} p
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Duplicates() {
  const queryData = useLazyLoadQuery<DuplicatesQueryType>(DuplicatesQuery, {});
  const [data] = useRefetchableFragment<
    DuplicatesRefetchQuery,
    DuplicateGroupsFragment$key
  >(DuplicateGroupsFragment, queryData);

  const groups = data.duplicateAlbums;
  const totalDuplicates = useMemo(
    () => groups.reduce((acc, g) => acc + g.albums.length - 1, 0),
    [groups],
  );

  return (
    <main
      className="absolute inset-0 bg-background text-foreground overflow-y-auto px-4 md:px-6 py-4 space-y-6"
      style={{ paddingTop: HEADER_HEIGHT }}
    >
      <div className="flex items-center gap-2">
        <Copy className="h-5 w-5" />
        <h1 className="text-lg font-bold">Duplicates</h1>
      </div>
      <p className="text-sm text-muted-foreground">
        {groups.length === 0
          ? "No duplicate groups found."
          : `${groups.length} group(s), ${totalDuplicates} removable duplicate(s). Groups are keyed by normalized title.`}
      </p>
      <GroupSection groups={groups} />
    </main>
  );
}

export default function DuplicatesPage() {
  return (
    <Suspense fallback={<GallerySkeleton />}>
      <Duplicates />
    </Suspense>
  );
}
