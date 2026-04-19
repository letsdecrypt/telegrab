import clsx from "clsx";

export const albumClz = clsx(
  "flex items-end justify-center",
  "wrap-break-word",
  "border rounded shadow-sm",
  "absolute top-0 left-0",
  "px-1",
);

// Header height is 48px (h-12)
export const HEADER_HEIGHT = 48;

export const parentClz = "mt-12 p-2 md md:p-4 max-w-full mx-auto overflow-auto";
export const wrapperClz = "w-full relative";
export const THEME_STORAGE_KEY = "theme";

export type Theme = "light" | "dark" | "system";

export const themeSerDes = {
  serializer: (v: Theme): string => v ?? "system",
  deserializer: (v: string): Theme => v as Theme,
};
