import { useCallback, useEffect } from "react";
import { Monitor, Moon, Sun } from "@/lib/icons";
import { useLocalStorageState } from "ahooks";
import { Button } from "@animal-island/react";
import { THEME_STORAGE_KEY, type Theme, themeSerDes } from "@/constants";

const themeConfig: Record<
  Theme,
  { icon: React.ReactNode; label: string; next: Theme }
> = {
  light: {
    icon: <Sun />,
    label: "Light",
    next: "dark",
  },
  dark: {
    icon: <Moon />,
    label: "Dark",
    next: "system",
  },
  system: {
    icon: <Monitor />,
    label: "System",
    next: "light",
  },
};

export function ThemeToggle() {
  const [theme, setTheme] = useLocalStorageState<Theme>(THEME_STORAGE_KEY, {
    defaultValue: "system",
    listenStorageChange: true,
    ...themeSerDes,
  });
  const currentTheme = theme || "system";

  useEffect(() => {
    const root = document.documentElement;
    const resolvedTheme =
      currentTheme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : currentTheme;

    // Keep the legacy .light/.dark classes during the migration window; new
    // animal-island components read data-theme.
    root.classList.remove("light", "dark");
    root.classList.add(resolvedTheme);
    root.setAttribute("data-theme", resolvedTheme);
  }, [currentTheme]);

  const handleClick = useCallback(() => {
    const nextTheme = themeConfig[currentTheme].next;
    setTheme(nextTheme);
  }, [currentTheme, setTheme]);

  return (
    <Button
      type="text"
      size="small"
      onClick={handleClick}
      title={`Theme: ${themeConfig[currentTheme].label} (click to switch)`}
      aria-label={`Current theme: ${themeConfig[currentTheme].label}, click to switch`}
      icon={themeConfig[currentTheme].icon}
    />
  );
}
