import clsx from "clsx";

/**
 * Album card base styles
 */
export const albumClz = clsx(
  "flex items-end justify-center",
  "wrap-break-word",
  "border rounded shadow-sm",
  "absolute top-0 left-0",
  "px-1",
);

/**
 * Header height in pixels (h-12 = 3rem = 48px)
 * Using CSS variable: var(--header-height, 48px)
 */
export const HEADER_HEIGHT = 48;

/**
 * Main content container styles
 * mt-12 accounts for fixed header height
 */
export const parentClz = clsx(
  "mt-12",
  "p-2 md:p-4",
  "max-w-full mx-auto",
  "overflow-auto",
  "min-h-screen",
  "bg-background",
  "text-foreground",
);

/**
 * Content wrapper styles
 */
export const wrapperClz = "w-full relative";

/**
 * Theme storage key for localStorage
 */
export const THEME_STORAGE_KEY = "theme";

export const TASK_TYPE_LABELS: Record<string, string> = {
  ALBUM_PARSE: "Album Parse",
  ALBUM_DOWNLOAD: "Album Download",
  IMAGE_DOWNLOAD: "Image Download",
  CBZ_ARCHIVE: "CBZ Archive",
  SCAN_DIR: "Scan Directory",
  REMOVE_CBZ: "Remove CBZ",
  FS_CBZ_ADDED: "FS CBZ Added",
  FS_CBZ_REMOVED: "FS CBZ Removed",
  HTML_PARSE_ALL: "HTML Parse All",
};

export type Theme = "light" | "dark" | "system";

/**
 * Theme serializer/deserializer for localStorage
 */
export const themeSerDes = {
  serializer: (v: Theme): string => v ?? "system",
  deserializer: (v: string): Theme => v as Theme,
};
