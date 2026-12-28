import { graphql, useLazyLoadQuery, useMutation } from "react-relay";
import { toast } from "@/lib/notify";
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
} from "@/lib/icons";
import {
  Button,
  Card,
  Input,
  Modal,
  NoData,
  Table,
  Tag,
  Title,
  type TableColumn,
  type TableRecord,
} from "@animal-island/react";
import { HEADER_HEIGHT, parentClz } from "@/constants";
import useWindowHeight from "@/hooks/useWindowHeight";
import type { TagsManagementQuery } from "./__generated__/TagsManagementQuery.graphql";
import type { TagsManagementCreateMutation } from "./__generated__/TagsManagementCreateMutation.graphql";
import type { TagsManagementUpdateMutation } from "./__generated__/TagsManagementUpdateMutation.graphql";
import type { TagsManagementDeleteMutation } from "./__generated__/TagsManagementDeleteMutation.graphql";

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

type TagRow = TagData & TableRecord;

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
  const [createTagMutation, isCreating] =
    useMutation<TagsManagementCreateMutation>(CreateTagMutation);
  const [updateTagMutation, isUpdating] =
    useMutation<TagsManagementUpdateMutation>(UpdateTagMutation);
  const [deleteTagMutation, isDeleting] =
    useMutation<TagsManagementDeleteMutation>(DeleteTagMutation);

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

  const columns: TableColumn[] = [
    {
      title: "Name",
      dataIndex: "name",
      render: (_value, record) => {
        const tag = record as unknown as TagRow;
        return (
          <button
            type="button"
            onClick={() =>
              router.navigate({
                to: "/tag/$id",
                params: { id: tag.id },
              })
            }
            className="flex items-center gap-2 hover:underline hover:text-primary font-medium"
          >
            <TagIcon className="h-4 w-4" />
            {tag.name}
          </button>
        );
      },
    },
    {
      title: "Description",
      dataIndex: "description",
      render: (_value, record) => {
        const tag = record as unknown as TagRow;
        return (
          <span style={{ color: "var(--animal-text-color-secondary)" }}>
            {tag.description || "-"}
          </span>
        );
      },
    },
    {
      title: "Album Count",
      dataIndex: "albumCount",
      width: 130,
      render: (_value, record) => {
        const tag = record as unknown as TagRow;
        return (
          <Tag size="small" color="default" variant="soft">
            {tag.albumCount}
          </Tag>
        );
      },
    },
    {
      title: "Actions",
      align: "right",
      width: 130,
      render: (_value, record) => {
        const tag = record as unknown as TagRow;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              type="text"
              size="small"
              title="Edit tag"
              onClick={() => openEditDialog(tag)}
              icon={<Pencil />}
            />
            <Button
              type="text"
              size="small"
              danger
              title="Delete tag"
              onClick={() => openDeleteDialog(tag)}
              icon={<Trash2 />}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className={parentClz} style={{ height: `${availableHeight}px` }}>
      <div className="p-4">
        <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
          <Title size="middle" variant="ribbon">
            Tags Management
          </Title>
          <div className="flex items-center gap-2">
            <Button
              type="default"
              size="small"
              onClick={() =>
                setSortKey((k) => (k === "name" ? "usage" : "name"))
              }
              title="Toggle sort between name and usage"
              icon={<ArrowUpDown />}
            >
              Sort: {sortKey === "name" ? "Name" : "Usage"}
            </Button>
            <Button
              type="default"
              size="small"
              onClick={() =>
                setViewMode((m) => (m === "table" ? "cloud" : "table"))
              }
              title="Toggle between table and cloud view"
              icon={viewMode === "table" ? <Cloud /> : <Table2 />}
            >
              {viewMode === "table" ? "Cloud" : "Table"}
            </Button>
            <Button
              type="primary"
              onClick={() => setIsCreateDialogOpen(true)}
              icon={<Plus />}
            >
              Add Tag
            </Button>
          </div>
        </div>

        {viewMode === "table" ? (
          <Card className="p-4">
            <Title size="small" variant="ribbon">
              All Tags
            </Title>
            <div className="mt-3">
              {sortedTags.length === 0 ? (
                <NoData description="No tags yet. Create one to get started." />
              ) : (
                <Table
                  columns={columns}
                  dataSource={sortedTags as unknown as TagRow[]}
                  rowKey="id"
                  striped
                />
              )}
            </div>
          </Card>
        ) : (
          <Card className="p-4">
            <Title size="small" variant="ribbon">
              Tag Cloud
            </Title>
            <div className="mt-3">
              {sortedTags.length === 0 ? (
                <NoData description="No tags yet. Create one to get started." />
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
            </div>
          </Card>
        )}
      </div>

      {/* Create Dialog */}
      <Modal
        open={isCreateDialogOpen}
        onClose={() => setIsCreateDialogOpen(false)}
        title="Create New Tag"
        width={460}
        typewriter={false}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="default"
              onClick={() => setIsCreateDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              onClick={handleCreateTag}
              loading={isCreating}
              disabled={isCreating}
            >
              Create
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="new-tag-name">
              Name
            </label>
            <Input
              id="new-tag-name"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="Enter tag name"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="new-tag-desc">
              Description
            </label>
            <Input
              id="new-tag-desc"
              value={newTagDescription}
              onChange={(e) => setNewTagDescription(e.target.value)}
              placeholder="Enter tag description (optional)"
            />
          </div>
        </div>
      </Modal>

      {/* Edit Dialog */}
      <Modal
        open={isEditDialogOpen}
        onClose={() => setIsEditDialogOpen(false)}
        title="Edit Tag"
        width={460}
        typewriter={false}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="default"
              onClick={() => setIsEditDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              onClick={handleEditTag}
              loading={isUpdating}
              disabled={isUpdating}
            >
              Save
            </Button>
          </div>
        }
      >
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="edit-tag-name">
              Name
            </label>
            <Input
              id="edit-tag-name"
              value={editTagName}
              onChange={(e) => setEditTagName(e.target.value)}
              placeholder="Enter tag name"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium" htmlFor="edit-tag-desc">
              Description
            </label>
            <Input
              id="edit-tag-desc"
              value={editTagDescription}
              onChange={(e) => setEditTagDescription(e.target.value)}
              placeholder="Enter tag description (optional)"
            />
          </div>
        </div>
      </Modal>

      {/* Delete Dialog */}
      <Modal
        open={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        title="Delete Tag"
        width={440}
        typewriter={false}
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="default"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              danger
              onClick={handleDeleteTag}
              loading={isDeleting}
              disabled={isDeleting}
            >
              Delete
            </Button>
          </div>
        }
      >
        <div className="py-2">
          <p>
            Are you sure you want to delete the tag{" "}
            <span className="font-semibold">{selectedTag?.name}</span>?
          </p>
          <p
            className="text-sm mt-2"
            style={{ color: "var(--animal-text-color-secondary)" }}
          >
            This will remove the tag from all associated albums. The albums
            themselves will not be deleted.
          </p>
        </div>
      </Modal>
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
