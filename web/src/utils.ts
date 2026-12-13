import { last } from "es-toolkit";

export interface IPic {
  url: string;
  seq: number;
}

export type LocalPic = {
  seq: string;
  ext: string;
};

export function generateDocPath(album: { url: string }) {
  const pp = album.url.split("/");
  return last(pp);
}

/**
 * Pad page number with leading zeros.
 * Target digits: max of 3 or total pages digit count.
 * @param pageNum - Page number to pad (must be non-negative integer)
 * @param totalPages - Total pages (determines padding width)
 * @returns Zero-padded page number string
 */
function padPageNumber(pageNum: number, totalPages: number): string {
  const totalDigits = Math.max(totalPages.toString().length, 3);
  return pageNum.toString().padStart(totalDigits, "0");
}

export function generatePicUrl(pic: IPic, total: number): LocalPic {
  const parsedUrl = new URL(pic.url);
  const pathname = parsedUrl.pathname;
  const fileName = pathname.split("/").pop();
  const seq = padPageNumber(pic.seq, total);
  if (!fileName) {
    return {
      seq,
      ext: "",
    };
  }
  const pureFileName = fileName.split(/[?#]/)[0];
  const extMatch = pureFileName.match(/\.([^.]+)$/);
  const ext = extMatch ? extMatch[1] : "";
  return {
    seq,
    ext,
  };
}

// ==================== Gallery Component Utils ====================

/**
 * Gallery view density
 * - comfortable: default grid
 * - compact: denser grid (more columns, shorter rows)
 * - list: single-column list rows
 */
export type GalleryDensity = "comfortable" | "compact" | "list";

/**
 * Calculate number of columns based on responsive breakpoints
 * @param responsive - Responsive state from useResponsive hook
 * @param density - Gallery view density (default comfortable)
 * @returns Number of columns for the grid layout
 */
export function getColumns(
  responsive: Record<string, boolean>,
  density: GalleryDensity = "comfortable",
): number {
  const base = (() => {
    if (responsive.xxl) return 7;
    if (responsive.xl) return 6;
    if (responsive.lg) return 5;
    if (responsive.md) return 4;
    if (responsive.sm) return 3;
    if (responsive.xs) return 2;
    return 2;
  })();
  return density === "compact" ? Math.min(base + 2, 9) : base;
}

/**
 * Default row height for gallery items in pixels
 */
export const GALLERY_ROW_HEIGHT = 380;

/**
 * Row height for the compact gallery density in pixels
 */
export const GALLERY_COMPACT_ROW_HEIGHT = 240;

/**
 * Row height for the list density in pixels
 */
export const GALLERY_LIST_ROW_HEIGHT = 96;

/**
 * Format a byte count into a human-readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 100 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/**
 * Default number of items to load per page
 */
export const GALLERY_PAGE_SIZE = 12;
