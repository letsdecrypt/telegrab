import { useState, useMemo } from "react";
import { graphql } from "relay-runtime";
import { useMutation, useLazyLoadQuery } from "react-relay";
import { toast } from "sonner";
import { ListChecks, Trash2, Tag as TagIcon, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
    if (
      !window.confirm(
        `Delete ${ids.length} album(s)? This also removes their images and cannot be undone.`,
      )
    ) {
      return;
    }
    setBusy("delete");
    commitDelete({
      variables: { ids },
      onCompleted: (r) => {
        setBusy(null);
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
                size="icon"
                variant="ghost"
                className="rounded-full"
                onClick={handleEnqueue}
                disabled={busy !== null}
                aria-label="Bulk enqueue"
              >
                {busy === "enqueue" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ListChecks className="h-4 w-4" />
                )}
              </Button>
          <Button
                size="icon"
                variant="ghost"
                className="rounded-full"
                onClick={() => setTagDialog("add")}
                disabled={busy !== null}
                aria-label="Bulk add tags"
              >
                <TagIcon className="h-4 w-4" />
              </Button>
          <Button
                size="icon"
                variant="ghost"
                className="rounded-full"
                onClick={() => setTagDialog("remove")}
                disabled={busy !== null}
                aria-label="Bulk remove tags"
              >
                <TagIcon className="h-4 w-4 text-muted-foreground line-through" />
              </Button>
          <Button
                size="icon"
                variant="ghost"
                className="rounded-full text-destructive"
                onClick={handleDelete}
                disabled={busy !== null}
                aria-label="Bulk delete"
              >
                {busy === "delete" ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </Button>
          <Button
            size="icon"
            variant="ghost"
            className="rounded-full"
            onClick={onDone}
            aria-label="Exit selection"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      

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
  const data = useLazyLoadQuery<GalleryBulkActionsTagSearchQueryType>(TagSearchQuery, {
    keyword: keyword || null,
    first: 30,
  });
  const tags = data.tagSearch;

  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const apply = () => {
    const tagIds = Array.from(chosen);
    if (tagIds.length === 0) return;
    onBusyChange(true);
    commit({
      variables: { albumIds, tagIds, add: mode === "add" },
      onCompleted: (r) => {
        onBusyChange(false);
        toast.success(
          `${mode === "add" ? "Added" : "Removed"} tags across ${r.batchTagAlbums.affectedAlbums} album(s) (${r.batchTagAlbums.changedAssociations} change(s))`,
        );
        onClose();
      },
      onError: (e) => {
        onBusyChange(false);
        toast.error(e.message);
      },
    });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "add" ? "Add tags" : "Remove tags"} · {albumIds.length} album(s)
          </DialogTitle>
          <DialogDescription>
            {chosen.size} tag(s) selected
          </DialogDescription>
        </DialogHeader>
        <Input
          autoFocus
          placeholder="Search tags…"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <div className="max-h-64 overflow-y-auto space-y-1 rounded-md border p-2">
          {tags.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-4">
              No tags found
            </p>
          )}
          {tags.map((tag) => (
            <label
              key={tag.id}
              className="flex items-center gap-2 rounded px-2 py-1 text-sm cursor-pointer hover:bg-muted/50"
            >
              <input
                type="checkbox"
                checked={chosen.has(tag.id)}
                onChange={() => toggle(tag.id)}
                className="h-4 w-4 accent-primary"
              />
              <Badge variant="outline">{tag.name}</Badge>
            </label>
          ))}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={apply} disabled={chosen.size === 0}>
            {mode === "add" ? "Add to selected" : "Remove from selected"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
