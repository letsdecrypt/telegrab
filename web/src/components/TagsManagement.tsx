import { graphql, useLazyLoadQuery, useMutation } from "react-relay";
import { toast } from "sonner";
import { useState, Suspense } from "react";
import { TagsManagementSkeleton } from "./SkeletonFallbacks";
import { useRouter } from "@tanstack/react-router";
import {
  Plus,
  Pencil,
  Trash2,
  Tag as TagIcon,
  ArrowUpDown,
  Cloud,
  Table2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { HEADER_HEIGHT, parentClz } from "@/constants";
import useWindowHeight from "@/hooks/useWindowHeight";
import type { TagsManagementQuery } from "./__generated__/TagsManagementQuery.graphql";

const TagsQuery = graphql`
  query TagsManagementQuery {
    tags {
      id
      name
      description
      albumCount
    }
  }
`;

const CreateTagMutation = graphql`
  mutation TagsManagementCreateMutation($name: String!, $description: String) {
    createTag(input: { name: $name, description: $description }) {
      tag {
        id
        name
        description
        albumCount
      }
    }
  }
`;

const UpdateTagMutation = graphql`
  mutation TagsManagementUpdateMutation(
    $id: String!
    $name: String
    $description: String
  ) {
    updateTag(input: { id: $id, name: $name, description: $description }) {
      tag {
        id
        name
        description
        albumCount
      }
    }
  }
`;

const DeleteTagMutation = graphql`
  mutation TagsManagementDeleteMutation($id: String!) {
    deleteTag(input: { id: $id }) {
      deletedId
    }
  }
`;

type TagData = {
  id: string;
  name: string;
  description: string | null | undefined;
  albumCount: number;
};

type TagSortKey = "name" | "usage";

type TagViewMode = "table" | "cloud";

function sortTags(tags: readonly TagData[], key: TagSortKey): TagData[] {
  const sorted = [...tags];
  if (key === "usage") {
    sorted.sort((a, b) => b.albumCount - a.albumCount || a.name.localeCompare(b.name));
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
  return sorted;
}

/** Font size for a tag in the cloud view, interpolated from usage percentile. */
function cloudFontSize(count: number, maxCount: number): string {
  if (maxCount <= 0 || count <= 0) return "0.875rem";
  const ratio = Math.sqrt(count / maxCount);
  return `${(0.875 + ratio * 1.125).toFixed(3)}rem`;
}

function TagsManagement() {
  const windowHeight = useWindowHeight();
  const availableHeight = windowHeight - HEADER_HEIGHT;

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedTag, setSelectedTag] = useState<TagData | null>(null);
  const [newTagName, setNewTagName] = useState("");
  const [newTagDescription, setNewTagDescription] = useState("");
  const [editTagName, setEditTagName] = useState("");
  const [editTagDescription, setEditTagDescription] = useState("");
  const [sortKey, setSortKey] = useState<TagSortKey>("name");
  const [viewMode, setViewMode] = useState<TagViewMode>("table");

  const router = useRouter();
  const data = useLazyLoadQuery<TagsManagementQuery>(TagsQuery, {});
  const [createTagMutation, isCreating] = useMutation(CreateTagMutation);
  const [updateTagMutation, isUpdating] = useMutation(UpdateTagMutation);
  const [deleteTagMutation, isDeleting] = useMutation(DeleteTagMutation);

  const tags: readonly TagData[] = data?.tags ?? [];

  const handleCreateTag = () => {
    if (!newTagName.trim()) {
      toast.error("Tag name is required");
      return;
    }
    createTagMutation({
      variables: {
        name: newTagName.trim(),
        description: newTagDescription.trim() || null,
      },
      onCompleted: () => {
        toast.success("Tag created successfully");
        setIsCreateDialogOpen(false);
        setNewTagName("");
        setNewTagDescription("");
      },
      onError: (error) => {
        toast.error(`Failed to create tag: ${error.message}`);
      },
    });
  };

  const handleEditTag = () => {
    if (!selectedTag || !editTagName.trim()) {
      toast.error("Tag name is required");
      return;
    }
    updateTagMutation({
      variables: {
        id: selectedTag.id,
        name: editTagName.trim(),
        description: editTagDescription.trim() || null,
      },
      onCompleted: () => {
        toast.success("Tag updated successfully");
        setIsEditDialogOpen(false);
        setSelectedTag(null);
      },
      onError: (error) => {
        toast.error(`Failed to update tag: ${error.message}`);
      },
    });
  };

  const handleDeleteTag = () => {
    if (!selectedTag) return;
    deleteTagMutation({
      variables: { id: selectedTag.id },
      onCompleted: () => {
        toast.success("Tag deleted successfully");
        setIsDeleteDialogOpen(false);
        setSelectedTag(null);
      },
      onError: (error) => {
        toast.error(`Failed to delete tag: ${error.message}`);
      },
    });
  };

  const openEditDialog = (tag: TagData) => {
    setSelectedTag(tag);
    setEditTagName(tag.name);
    setEditTagDescription(tag.description || "");
    setIsEditDialogOpen(true);
  };

  const openDeleteDialog = (tag: TagData) => {
    setSelectedTag(tag);
    setIsDeleteDialogOpen(true);
  };

  const sortedTags = sortTags(tags, sortKey);
  const maxCount = Math.max(1, ...tags.map((t) => t.albumCount));

  return (
    <div className={parentClz} style={{ height: `${availableHeight}px` }}>
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">Tags Management</h1>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setSortKey((k) => (k === "name" ? "usage" : "name"))
              }
              title="Toggle sort between name and usage"
            >
              <ArrowUpDown className="h-4 w-4 mr-1.5" />
              Sort: {sortKey === "name" ? "Name" : "Usage"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                setViewMode((m) => (m === "table" ? "cloud" : "table"))
              }
              title="Toggle between table and cloud view"
            >
              {viewMode === "table" ? (
                <Cloud className="h-4 w-4 mr-1.5" />
              ) : (
                <Table2 className="h-4 w-4 mr-1.5" />
              )}
              {viewMode === "table" ? "Cloud" : "Table"}
            </Button>
            <Button onClick={() => setIsCreateDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Tag
            </Button>
          </div>
        </div>

        {viewMode === "table" ? (
          <Card>
            <CardHeader>
              <CardTitle>All Tags</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Album Count</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedTags.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={4}
                        className="text-center text-muted-foreground"
                      >
                        No tags yet. Create one to get started.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortedTags.map((tag) => (
                    <TableRow key={tag.id}>
                      <TableCell className="font-medium">
                        <button
                          onClick={() =>
                            router.navigate({
                              to: "/tag/$id",
                              params: { id: tag.id },
                            })
                          }
                          className="flex items-center gap-2 hover:underline hover:text-primary"
                        >
                          <TagIcon className="h-4 w-4" />
                          {tag.name}
                        </button>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {tag.description || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{tag.albumCount}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditDialog(tag)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openDeleteDialog(tag)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Tag Cloud</CardTitle>
            </CardHeader>
            <CardContent>
              {sortedTags.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">
                  No tags yet. Create one to get started.
                </p>
              ) : (
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2 py-2">
                  {sortedTags.map((tag) => (
                    <button
                      key={tag.id}
                      onClick={() =>
                        router.navigate({
                          to: "/tag/$id",
                          params: { id: tag.id },
                        })
                      }
                      className="hover:underline hover:text-primary transition-colors"
                      style={{ fontSize: cloudFontSize(tag.albumCount, maxCount) }}
                      title={`${tag.name}: ${tag.albumCount} album(s)`}
                    >
                      {tag.name}
                      <span className="text-muted-foreground text-xs ml-1">
                        {tag.albumCount}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Tag</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Name</label>
              <Input
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="Enter tag name"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Input
                value={newTagDescription}
                onChange={(e) => setNewTagDescription(e.target.value)}
                placeholder="Enter tag description (optional)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateTag} disabled={isCreating}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Tag</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Name</label>
              <Input
                value={editTagName}
                onChange={(e) => setEditTagName(e.target.value)}
                placeholder="Enter tag name"
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Description</label>
              <Input
                value={editTagDescription}
                onChange={(e) => setEditTagDescription(e.target.value)}
                placeholder="Enter tag description (optional)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsEditDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleEditTag} disabled={isUpdating}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Tag</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>
              Are you sure you want to delete the tag{" "}
              <span className="font-semibold">{selectedTag?.name}</span>?
            </p>
            <p className="text-sm text-muted-foreground mt-2">
              This will remove the tag from all associated albums. The albums
              themselves will not be deleted.
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteTag}
              disabled={isDeleting}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Route entry for `/tags`: tag management with suspense skeleton */
export function TagsPage() {
  return (
    <Suspense fallback={<TagsManagementSkeleton />}>
      <TagsManagement />
    </Suspense>
  );
}

export default TagsPage;
