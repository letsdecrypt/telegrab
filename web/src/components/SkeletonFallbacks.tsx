import { Skeleton } from "@animal-island/react";
import { HEADER_HEIGHT } from "@/constants";

function GallerySkeleton() {
  return (
    <main
      className="mt-12 p-2 md:p-4 max-w-full mx-auto bg-background text-foreground overflow-visible"
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 md:gap-4 p-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton loading variant="rect" className="aspect-3/4 w-full rounded-xl" />
            <Skeleton loading variant="rect" className="h-4 w-3/4" />
            <Skeleton loading variant="rect" className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </main>
  );
}

function AlbumSkeleton() {
  return (
    <main
      className="mt-12 p-2 md:p-4 max-w-full mx-auto bg-background text-foreground relative overflow-visible"
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div className="sticky top-0 bg-background border-b px-2 py-1 z-10">
        <div className="flex items-center justify-between">
          <Skeleton loading variant="rect" className="h-4 w-20" />
          <Skeleton loading variant="rect" className="h-4 w-24" />
        </div>
        <Skeleton loading variant="rect" className="h-4 w-2/3 mt-1" />
      </div>
      <div className="space-y-4 p-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton
            key={i}
            className="w-full rounded-lg"
            style={{ height: 600 }}
          />
        ))}
      </div>
    </main>
  );
}

function TagPageSkeleton() {
  return (
    <div
      className="mt-12 p-2 md:p-4 max-w-full mx-auto bg-background text-foreground"
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div className="p-4 border-b">
        <Skeleton loading variant="rect" className="h-8 w-48" />
        <Skeleton loading variant="rect" className="h-4 w-64 mt-2" />
        <Skeleton loading variant="rect" className="h-4 w-32 mt-2" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 md:gap-4 p-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton loading variant="rect" className="aspect-3/4 w-full rounded-xl" />
            <Skeleton loading variant="rect" className="h-4 w-3/4" />
            <Skeleton loading variant="rect" className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  );
}

function TagsManagementSkeleton() {
  return (
    <div
      className="mt-12 p-2 md:p-4 max-w-full mx-auto bg-background text-foreground"
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div className="p-4">
        <Skeleton loading variant="rect" className="h-8 w-32 mb-4" />
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton loading variant="rect" key={i} className="h-8 w-20 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

function SearchSkeleton() {
  return (
    <div
      className="mt-12 p-2 md:p-4 max-w-full mx-auto bg-background text-foreground"
      style={{ minHeight: `calc(100vh - ${HEADER_HEIGHT}px)` }}
    >
      <div className="p-4">
        <Skeleton loading variant="rect" className="h-10 w-full mb-4 rounded-md" />
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 md:gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-2">
              <Skeleton loading variant="rect" className="aspect-3/4 w-full rounded-xl" />
              <Skeleton loading variant="rect" className="h-4 w-3/4" />
              <Skeleton loading variant="rect" className="h-3 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export {
  GallerySkeleton,
  AlbumSkeleton,
  TagPageSkeleton,
  TagsManagementSkeleton,
  SearchSkeleton,
};
