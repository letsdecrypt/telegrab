import { graphql } from "relay-runtime";

/**
 * Gallery filter panel state and helpers, kept out of the component file so
 * the component module only exports components (react-refresh requirement).
 */

export const GalleryFilterPanelTagsQuery = graphql`
  query GalleryFilterPanelTagsQuery {
    tags {
      id
      name
      albumCount
    }
  }
`;

export type GalleryFilters = {
  status: number | null;
  tagIds: string[];
  dateFrom: string | null;
  dateTo: string | null;
  minCount: number | null;
  maxCount: number | null;
};

export const EMPTY_GALLERY_FILTERS: GalleryFilters = {
  status: null,
  tagIds: [],
  dateFrom: null,
  dateTo: null,
  minCount: null,
  maxCount: null,
};

export function hasActiveFilters(f: GalleryFilters): boolean {
  return (
    f.status !== null ||
    f.tagIds.length > 0 ||
    f.dateFrom !== null ||
    f.dateTo !== null ||
    f.minCount !== null ||
    f.maxCount !== null
  );
}
