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
 * Calculate number of columns based on responsive breakpoints
 * @param responsive - Responsive state from useResponsive hook
 * @returns Number of columns for the grid layout
 */
export function getColumns(responsive: Record<string, boolean>): number {
  if (responsive.xxl) return 7;
  if (responsive.xl) return 6;
  if (responsive.lg) return 5;
  if (responsive.md) return 4;
  if (responsive.sm) return 3;
  if (responsive.xs) return 2;
  return 2;
}

/**
 * Default row height for gallery items in pixels
 */
export const GALLERY_ROW_HEIGHT = 380;

/**
 * Default number of items to load per page
 */
export const GALLERY_PAGE_SIZE = 12;
