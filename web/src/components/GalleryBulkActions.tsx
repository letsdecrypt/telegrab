import { useState, useMemo } from "react";
import { graphql } from "relay-runtime";
import { useMutation, useLazyLoadQuery } from "react-relay";
import { toast } from "@/lib/notify";
import { ListChecks, Trash2, Tag as TagIcon, Loader2, X } from "@/lib/icons";
import {
  Button,
  Checkbox,
  Input,
  Modal,
  Tag,
} from "@animal-island/react";
import type {
  GalleryBulkActionsEnqueueMutation as GalleryBulkActionsEnqueueMutationType,
} from "./__generated__/GalleryBulkActionsEnqueueMutation.graphql";
import type {
  GalleryBulkActionsDeleteMutation as GalleryBulkActionsDeleteMutationType,
} from "./__generated__/GalleryBulkActionsDeleteMutation.graphql";
import type {
  GalleryBulkActionsTagMutation as GalleryBulkActionsTagMutationType,
} from "./__generated__/GalleryBulkActionsTagMutation.graphql";
import type {
  GalleryBulkActionsTagSearchQuery as GalleryBulkActionsTagSearchQueryType,
} from "./__generated__/GalleryBulkActionsTagSearchQuery.graphql";

const EnqueueAlbumsMutation = graphql`
  mutation GalleryBulkActionsEnqueueMutation($ids: [String!]!) {
    enqueueAlbums(ids: $ids) {
      enqueuedIds
      skippedIds
    }
  }
`;

const DeleteAlbumsMutation = graphql`
  mutation GalleryBulkActionsDeleteMutation($ids: [String!]!) {
    deleteAlbums(ids: $ids) {
      deletedIds
      missingIds
    }
  }
`;

const GalleryBulkActionsTagMutation = graphql`
  mutation GalleryBulkActionsTagMutation(
    $albumIds: [ID!]!
    $tagIds: [ID!]!
    $add: Boolean!
  ) {
    batchTagAlbums(albumIds: $albumIds, tagIds: $tagIds, add: $add) {
      affectedAlbums
      changedAssociations
    }
  }
`;

const TagSearchQuery = graphql`
  query GalleryBulkActionsTagSearchQuery($keyword: String, $first: Int) {
    tagSearch(keyword: $keyword, first: $first) {
      id
      name
    }
  }
`;

/**
 * Floating action bar shown when albums are selected in the gallery.
 * Supports bulk enqueue / delete / tag (add & remove).
 */
export function GalleryBulkActions({
  selectedIds,
  onDone,
}: {
  selectedIds: Set<string>;
  onDone: () => void;
}) {
  const [busy, setBusy] = useState<null | "enqueue" | "delete" | "tag">(null);
  const [tagDialog, setTagDialog] = useState<null | "add" | "remove">(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const [commitEnqueue] = useMutation<GalleryBulkActionsEnqueueMutationType>(EnqueueAlbumsMutation);
  const [commitDelete] = useMutation<GalleryBulkActionsDeleteMutationType>(DeleteAlbumsMutation);
  const [commitTag] = useMutation<GalleryBulkActionsTagMutationType>(GalleryBulkActionsTagMutation);

  const ids = useMemo(() => Array.from(selectedIds), [selectedIds]);

  if (selectedIds.size === 0) return null;

  const handleEnqueue = () => {
    setBusy("enqueue");
    commitEnqueue({
      variables: { ids },
      onCompleted: (r) => {
        setBusy(null);
        const { enqueuedIds, skippedIds } = r.enqueueAlbums;
        toast.success(
          `${enqueuedIds.length} enqueued${skippedIds.length ? `, ${skippedIds.length} skipped (busy or missing)` : ""}`,
        );
      },
      onError: (e) => {
        setBusy(null);
        toast.error(e.message);
      },
    });
  };

  const handleDelete = () => {
    setBusy("delete");
    commitDelete({
      variables: { ids },
      onCompleted: (r) => {
        setBusy(null);
        setDeleteDialogOpen(false);
        const { deletedIds, missingIds } = r.deleteAlbums;
        toast.success(`${deletedIds.length} deleted${missingIds.length ? `, ${missingIds.length} already gone` : ""}`);
        onDone();
      },
      onError: (e) => {
        setBusy(null);
        toast.error(e.message);
      },
    });
  };

  return (
    <>
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 rounded-full border bg-background/95 backdrop-blur shadow-lg px-3 py-2 flex items-center gap-1.5">
        <span className="text-sm font-medium px-2">{selectedIds.size} selected</span>
        <Button
          type="text"
          size="small"
          className="rounded-full"
          onClick={handleEnqueue}
          disabled={busy !== null}
          loading={busy === "enqueue"}
          aria-label="Bulk enqueue"
          icon={busy === "enqueue" ? <Loader2 className="animate-spin" /> : <ListChecks />}
        />
        <Button
          type="text"
          size="small"
          className="rounded-full"
          onClick={() => setTagDialog("add")}
          disabled={busy !== null}
          aria-label="Bulk add tags"
          icon={<TagIcon />}
        />
        <Button
          type="text"
          size="small"
          className="rounded-full"
          onClick={() => setTagDialog("remove")}
          disabled={busy !== null}
          aria-label="Bulk remove tags"
          icon={<TagIcon className="line-through opacity-60" />}
        />
        <Button
          type="text"
          size="small"
          danger
          className="rounded-full"
          onClick={() => setDeleteDialogOpen(true)}
          disabled={busy !== null}
          loading={busy === "delete"}
          aria-label="Bulk delete"
          icon={busy === "delete" ? <Loader2 className="animate-spin" /> : <Trash2 />}
        />
        <Button
          type="text"
          size="small"
          className="rounded-full"
          onClick={onDone}
          aria-label="Exit selection"
          icon={<X />}
        />
      </div>

      <Modal
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title={`Delete ${ids.length} album(s)?`}
        width={440}
        typewriter={false}
        footer={
          <div className="flex justify-end gap-2">
            <Button type="default" onClick={() => setDeleteDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="primary"
              danger
              loading={busy === "delete"}
              disabled={busy !== null}
              onClick={handleDelete}
            >
              Delete
            </Button>
          </div>
        }
      >
        <p>
          This also removes their images and cannot be undone.
        </p>
      </Modal>

      {tagDialog && (
        <TagPickerDialog
          mode={tagDialog}
          albumIds={ids}
          onClose={() => setTagDialog(null)}
          onBusyChange={(b) => setBusy(b ? "tag" : null)}
          commit={commitTag}
        />
      )}
    </>
  );
}

function TagPickerDialog({
  mode,
  albumIds,
  onClose,
  onBusyChange,
  commit,
}: {
  mode: "add" | "remove";
  albumIds: string[];
  onClose: () => void;
  onBusyChange: (busy: boolean) => void;
  commit: ReturnType<typeof useMutation<GalleryBulkActionsTagMutationType>>[0];
}) {
  const [keyword, setKeyword] = useState("");
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const data = useLazyLoadQuery<GalleryBulkActionsTagSearchQueryType>(TagSearchQuery, {
    keyword: keyword || null,
    first: 30,
  });
  const tags = data.tagSearch;

  const apply = () => {
    const tagIds = Array.from(chosen);
    if (tagIds.length === 0) return;
    setBusy(true);
    onBusyChange(true);
    commit({
      variables: { albumIds, tagIds, add: mode === "add" },
      onCompleted: (r) => {
        setBusy(false);
        onBusyChange(false);
        toast.success(
          `${mode === "add" ? "Added" : "Removed"} tags across ${r.batchTagAlbums.affectedAlbums} album(s) (${r.batchTagAlbums.changedAssociations} change(s))`,
        );
        onClose();
      },
      onError: (e) => {
        setBusy(false);
        onBusyChange(false);
        toast.error(e.message);
      },
    });
  };

  return (
    <Modal
      open
      onClose={() => !busy && onClose()}
      title={`${mode === "add" ? "Add tags" : "Remove tags"} · ${albumIds.length} album(s)`}
      width={460}
      typewriter={false}
      maskClosable={!busy}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="default" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button
            type="primary"
            onClick={apply}
            loading={busy}
            disabled={chosen.size === 0 || busy}
          >
            {mode === "add" ? "Add to selected" : "Remove from selected"}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {chosen.size} tag(s) selected
        </p>
        <Input
          autoFocus
          placeholder="Search tags…"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <div className="max-h-64 overflow-y-auto space-y-1 rounded-md border p-2">
          {tags.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-4">
              No tags found
            </p>
          ) : (
            <Checkbox
              direction="vertical"
              value={Array.from(chosen)}
              options={tags.map((tag) => ({
                value: tag.id,
                label: (
                  <Tag size="small" color="default" variant="outlined">
                    {tag.name}
                  </Tag>
                ),
              }))}
              onChange={(values) =>
                setChosen(new Set(values.map((v) => String(v))))
              }
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
