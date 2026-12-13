import { useState, createContext, useContext, Suspense } from "react";
import {
  Calendar,
  Image,
  Link as LinkIcon,
  Tag as TagIcon,
  Settings,
  Pencil,
  X,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import TagSelector from "./TagSelector";
import { MetadataEditor, type AlbumMetadata } from "./MetadataEditor";

type Tag = {
  id: string;
  name: string;
};

type AlbumData = {
  id: string;
  title: string | null;
  pageTitle: string | null;
  pageDate: string | null;
  url: string;
  count: number;
  tags: Tag[];
  metadata: AlbumMetadata;
};

type SidebarContextType = {
  open: boolean;
  setOpen: (open: boolean) => void;
};

const SidebarContext = createContext<SidebarContextType | null>(null);

function useSidebar() {
  const context = useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within AlbumEditSidebar");
  }
  return context;
}

export function AlbumEditSidebarTrigger({ className }: { className?: string }) {
  const { setOpen } = useSidebar();
  return (
    <Button
      size="icon"
      onClick={() => setOpen(true)}
      className={cn(
        "fixed right-6 z-50 rounded-full shadow-lg transition-all duration-300 bottom-[11.5rem]",
        className,
      )}
      aria-label="Album settings"
    >
      <Settings className="h-4 w-4" />
    </Button>
  );
}

type Props = {
  album: AlbumData;
  children: React.ReactNode;
};

function AlbumEditSidebar({ album, children }: Props) {
  const [open, setOpen] = useState(false);
  const [tags, setTags] = useState<Tag[]>(
    album.tags.map((t) => ({ id: t.id, name: t.name })),
  );
  const [isEditingTags, setIsEditingTags] = useState(false);

  const handleTagsChange = (newTags: Tag[]) => {
    setTags(newTags);
  };

  return (
    <SidebarContext.Provider value={{ open, setOpen }}>
      {children}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Album Details</SheetTitle>
            <SheetDescription>View and edit album information</SheetDescription>
          </SheetHeader>

          <ScrollArea className="h-[calc(100vh-8rem)] py-4">
            <div className="space-y-6">
              {/* Album Info Section */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium flex items-center gap-2">
                  <Image className="h-4 w-4" />
                  Album Information
                </h3>

                <div className="space-y-3">
                  {album.title && (
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground">
                        Title
                      </span>
                      <p className="text-sm font-medium">{album.title}</p>
                    </div>
                  )}

                  {album.pageTitle && (
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground">
                        Page Title
                      </span>
                      <p className="text-sm">{album.pageTitle}</p>
                    </div>
                  )}

                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">URL</span>
                    <a
                      href={album.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-blue-600 dark:text-blue-400 hover:underline break-all flex items-center gap-1"
                    >
                      <LinkIcon className="h-3 w-3 flex-shrink-0" />
                      {album.url}
                    </a>
                  </div>

                  <div className="space-y-1">
                    <span className="text-xs text-muted-foreground">
                      Image Count
                    </span>
                    <p className="text-sm flex items-center gap-1">
                      <Image className="h-3 w-3" />
                      {album.count} images
                    </p>
                  </div>

                  {album.pageDate && (
                    <div className="space-y-1">
                      <span className="text-xs text-muted-foreground">
                        Date
                      </span>
                      <p className="text-sm flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {album.pageDate}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              <Separator />

              {/* Tags Section */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium flex items-center gap-2">
                    <TagIcon className="h-4 w-4" />
                    Tags
                  </h3>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setIsEditingTags((prev) => !prev)}
                  >
                    {isEditingTags ? (
                      <X className="h-4 w-4" />
                    ) : (
                      <Pencil className="h-4 w-4" />
                    )}
                  </Button>
                </div>

                <Suspense fallback={<Skeleton className="h-20 w-full" />}>
                  <TagSelector
                    albumId={album.id}
                    tags={tags}
                    onTagsChange={handleTagsChange}
                    isOpen={isEditingTags}
                  />
                </Suspense>
              </section>

              <Separator />

              {/* ComicInfo metadata editor */}
              <section className="space-y-4">
                <h3 className="text-sm font-medium flex items-center gap-2">
                  <Settings className="h-4 w-4" />
                  Metadata (ComicInfo)
                </h3>
                <MetadataEditor albumId={album.id} album={album.metadata} />
              </section>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </SidebarContext.Provider>
  );
}

export default AlbumEditSidebar;
