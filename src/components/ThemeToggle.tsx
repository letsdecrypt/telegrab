import { useCallback, useEffect } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useLocalStorageState } from "ahooks";
import { Button } from "@/components/ui/button";
import { THEME_STORAGE_KEY, type Theme, themeSerDes } from "@/constants";

const themeConfig: Record<
  Theme,
  { icon: React.ReactNode; label: string; next: Theme }
> = {
  light: {
    icon: <Sun className="h-4 w-4" />,
    label: "Light",
    next: "dark",
  },
  dark: {
    icon: <Moon className="h-4 w-4" />,
    label: "Dark",
    next: "system",
  },
  system: {
    icon: <Monitor className="h-4 w-4" />,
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

  // Apply theme to document
  useEffect(() => {
    const root = document.documentElement;
    const resolvedTheme =
      currentTheme === "system"
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light"
        : currentTheme;

    root.classList.remove("light", "dark");
    root.classList.add(resolvedTheme);
  }, [currentTheme]);

  const handleClick = useCallback(() => {
    const nextTheme = themeConfig[currentTheme].next;
    setTheme(nextTheme);
  }, [currentTheme, setTheme]);

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8"
      onClick={handleClick}
      title={`Theme: ${themeConfig[currentTheme].label} (click to switch)`}
      aria-label={`Current theme: ${themeConfig[currentTheme].label}, click to switch`}
    >
      {themeConfig[currentTheme].icon}
    </Button>
  );
}
