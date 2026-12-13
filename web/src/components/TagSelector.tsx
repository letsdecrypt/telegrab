import { useState, useCallback, useRef, useEffect } from "react";
import {
  graphql,
  useMutation,
  useQueryLoader,
  usePreloadedQuery,
} from "react-relay";
import { toast } from "sonner";
import {
  X,
  Plus,
  Tag as TagIcon,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { TagSelectorSearchQuery } from "./__generated__/TagSelectorSearchQuery.graphql";
import type { TagSelectorRemoveTagMutation } from "./__generated__/TagSelectorRemoveTagMutation.graphql";
import type { TagSelectorAddTagMutation } from "./__generated__/TagSelectorAddTagMutation.graphql";
import type { TagSelectorCreateTagMutation } from "./__generated__/TagSelectorCreateTagMutation.graphql";
import type { PreloadedQuery } from "react-relay";
import type { RecordSourceSelectorProxy } from "relay-runtime";

const TagSearchQuery = graphql`
  query TagSelectorSearchQuery($keyword: String, $albumId: ID, $first: Int) {
    tagSearch(keyword: $keyword, albumId: $albumId, first: $first) {
      id
      name
    }
  }
`;

const AddTagToAlbumMutation = graphql`
  mutation TagSelectorAddTagMutation($albumId: String!, $tagId: String!) {
    addTagToAlbum(input: { albumId: $albumId, tagId: $tagId }) {
      tag {
        id
        name
        albumCount
      }
    }
  }
`;

const RemoveTagFromAlbumMutation = graphql`
  mutation TagSelectorRemoveTagMutation($albumId: String!, $tagId: String!) {
    removeTagFromAlbum(input: { albumId: $albumId, tagId: $tagId }) {
      removedTagId
    }
  }
`;

const CreateTagAndAddMutation = graphql`
  mutation TagSelectorCreateTagMutation($name: String!) {
    createTag(input: { name: $name }) {
      tag {
        id
        name
        albumCount
      }
    }
  }
`;

type Tag = {
  id: string;
  name: string;
};

type Props = {
  albumId: string;
  tags: Tag[];
  onTagsChange?: (tags: Tag[]) => void;
  className?: string;
  isOpen?: boolean;
};

function TagSelectorContent({
  albumId,
  tags,
  onTagsChange,
  className,
  isOpen: controlledIsOpen,
  initialQueryRef,
}: Props & { initialQueryRef: PreloadedQuery<TagSelectorSearchQuery> }) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? internalIsOpen;
  const [searchQuery, setSearchQuery] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const isComposingRef = useRef(false);

  const [addTagMutation, isAdding] = useMutation<TagSelectorAddTagMutation>(
    AddTagToAlbumMutation,
  );
  const [removeTagMutation, isRemoving] =
    useMutation<TagSelectorRemoveTagMutation>(RemoveTagFromAlbumMutation);
  const [createTagMutation, isCreating] =
    useMutation<TagSelectorCreateTagMutation>(CreateTagAndAddMutation);

  // Use queryLoader to control loading state manually
  const [queryRef, loadQuery] =
    useQueryLoader<TagSelectorSearchQuery>(TagSearchQuery);

  // Track searching state - true when loading new data
  const [isSearching, setIsSearching] = useState(false);
  const queryRefRef = useRef(queryRef);

  // Use preloaded query
  const currentQueryRef = queryRef ?? initialQueryRef;
  const searchResults = usePreloadedQuery<TagSelectorSearchQuery>(
    TagSearchQuery,
    currentQueryRef,
  );

  // Reset searching state when queryRef changes (new data loaded)
  useEffect(() => {
    if (queryRef !== queryRefRef.current) {
      setIsSearching(false);
      queryRefRef.current = queryRef;
    }
  }, [queryRef]);

  // Filter out already associated tags from search results
  const availableTags = (searchResults?.tagSearch ?? []).filter(
    (tag: Tag) => !tags.some((t) => t.id === tag.id),
  );

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleAddTag = useCallback(
    (tag: Tag) => {
      addTagMutation({
        variables: { albumId, tagId: tag.id },
        onCompleted: () => {
          toast.success(`Tag "${tag.name}" added`);
          const newTags = [...tags, tag];
          onTagsChange?.(newTags);
          if (inputRef.current) inputRef.current.value = "";
          setSearchQuery("");
          setShowDropdown(false);
          // Reset search to initial state
          setIsSearching(true);
          loadQuery({ keyword: null, albumId, first: 5 });
        },
        onError: (error) => {
          toast.error(`Failed to add tag: ${error.message}`);
        },
      });
    },
    [albumId, tags, onTagsChange, addTagMutation, loadQuery],
  );

  const handleRemoveTag = useCallback(
    (tagId: string, tagName: string) => {
      removeTagMutation({
        variables: { albumId, tagId },
        onCompleted: () => {
          toast.success(`Tag "${tagName}" removed`);
          const newTags = tags.filter((t) => t.id !== tagId);
          onTagsChange?.(newTags);
        },
        onError: (error) => {
          toast.error(`Failed to remove tag: ${error.message}`);
        },
        updater: (store: RecordSourceSelectorProxy) => {
          // Manually decrement albumCount in cache since mutation doesn't return tag
          const tagRecord = store.get(tagId);
          if (tagRecord) {
            const currentCount = tagRecord.getValue("albumCount") as number;
            if (typeof currentCount === "number" && currentCount > 0) {
              tagRecord.setValue(currentCount - 1, "albumCount");
            }
          }
        },
      });
    },
    [albumId, tags, onTagsChange, removeTagMutation],
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isComposingRef.current) return;
      const value = e.target.value;
      setSearchQuery(value);
      setShowDropdown(true);
      setIsSearching(true);
      loadQuery({ keyword: value || null, albumId, first: 5 });
    },
    [albumId, loadQuery, isComposingRef],
  );

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e: React.CompositionEvent<HTMLInputElement>) => {
      isComposingRef.current = false;
      const value = (e.target as HTMLInputElement).value;
      setSearchQuery(value);
      setShowDropdown(true);
      setIsSearching(true);
      loadQuery({ keyword: value || null, albumId, first: 5 });
    },
    [albumId, loadQuery, isComposingRef],
  );

  const handleCreateTag = useCallback(
    (name: string) => {
      createTagMutation({
        variables: { name },
        onCompleted: (response) => {
          const newTag = response.createTag.tag;
          addTagMutation({
            variables: { albumId, tagId: newTag.id },
            onCompleted: () => {
              toast.success(`Tag "${newTag.name}" created and added`);
              onTagsChange?.([...tags, { id: newTag.id, name: newTag.name }]);
              if (inputRef.current) inputRef.current.value = "";
              setSearchQuery("");
              setShowDropdown(false);
              setIsSearching(true);
              loadQuery({ keyword: null, albumId, first: 5 });
            },
            onError: (error) => {
              toast.error(`Failed to add tag: ${error.message}`);
            },
          });
        },
        onError: (error) => {
          toast.error(`Failed to create tag: ${error.message}`);
        },
      });
    },
    [albumId, tags, onTagsChange, createTagMutation, addTagMutation, loadQuery],
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter" || isComposingRef.current) return;
      const value = (e.target as HTMLInputElement).value.trim();
      if (!value || availableTags.length > 0) return;
      e.preventDefault();
      handleCreateTag(value);
    },
    [availableTags, handleCreateTag, isComposingRef],
  );

  const handleInputFocus = () => {
    setInternalIsOpen(true);
    setShowDropdown(true);
  };

  const toggleDropdown = () => {
    setShowDropdown((prev) => !prev);
    if (!isOpen && controlledIsOpen === undefined) {
      setInternalIsOpen(true);
    }
  };

  const isLoading = isAdding || isRemoving || isCreating || isSearching;

  return (
    <div className={cn("space-y-2", className)} ref={containerRef}>
      <div className="flex flex-wrap gap-1.5">
        {tags.map((tag) => (
          <Badge key={tag.id} variant="secondary" className="gap-1 pr-1">
            <TagIcon className="h-3 w-3" />
            {tag.name}
            <Button
              variant="ghost"
              size="icon"
              className="h-4 w-4 p-0 hover:bg-transparent"
              onClick={() => handleRemoveTag(tag.id, tag.name)}
              disabled={isLoading}
            >
              <X className="h-3 w-3" />
            </Button>
          </Badge>
        ))}
      </div>

      {isOpen && (
        <div className="relative">
          <div className="relative">
            <Input
              ref={inputRef}
              placeholder="Search or add tags..."
              defaultValue=""
              onChange={handleInputChange}
              onCompositionStart={handleCompositionStart}
              onCompositionEnd={handleCompositionEnd}
              onKeyDown={handleKeyDown}
              onFocus={handleInputFocus}
              disabled={isLoading}
              className="w-full pr-20"
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
              {isSearching ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              ) : (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 p-0"
                  onClick={toggleDropdown}
                  disabled={isLoading}
                  aria-label={showDropdown ? "收起下拉选框" : "展开下拉选框"}
                >
                  {showDropdown ? (
                    <ChevronUp className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              )}
            </div>
          </div>

          {showDropdown && availableTags.length > 0 && (
            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg">
              <ScrollArea className="max-h-60">
                {availableTags.map((tag) => (
                  <button
                    key={tag.id}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-accent flex items-center gap-2"
                    onClick={() => handleAddTag(tag)}
                  >
                    <Plus className="h-3 w-3" />
                    {tag.name}
                  </button>
                ))}
              </ScrollArea>
            </div>
          )}

          {showDropdown && searchQuery && availableTags.length === 0 && (
            <div className="absolute z-50 w-full mt-1 bg-background border rounded-md shadow-lg">
              <div className="px-3 py-2 text-sm text-muted-foreground">
                No tags found. Press Enter to create "{searchQuery}"
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TagSelector(props: Props) {
  const [queryRef, loadQuery] =
    useQueryLoader<TagSelectorSearchQuery>(TagSearchQuery);

  // Initial load
  useEffect(() => {
    loadQuery({ keyword: null, albumId: props.albumId, first: 5 });
  }, [props.albumId, loadQuery]);

  if (!queryRef) {
    return null;
  }

  return <TagSelectorContent {...props} initialQueryRef={queryRef} />;
}

export default TagSelector;
