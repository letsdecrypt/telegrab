import { useLocalStorageState } from "ahooks";
import { useState } from "react";
import { Button, Card, Input, Title } from "@animal-island/react";
import { parentClz } from "@/constants";
import { THEME_STORAGE_KEY, themeSerDes, type Theme } from "@/constants";
import type { LayoutConfig } from "./LayoutToggle";
import {
  ADMIN_TOKEN_STORAGE_KEY,
  setAdminToken,
} from "@/stores/adminTokenStore";
import { cn } from "@/lib/utils";
import { Sun, Moon, Monitor } from "@/lib/icons";

const THEME_OPTIONS: ReadonlyArray<{
  value: Theme;
  label: string;
  icon: React.ReactNode;
}> = [
  { value: "light", label: "Light", icon: <Sun className="h-4 w-4" /> },
  { value: "dark", label: "Dark", icon: <Moon className="h-4 w-4" /> },
  { value: "system", label: "System", icon: <Monitor className="h-4 w-4" /> },
];

const LAYOUT_OPTIONS: ReadonlyArray<{
  layoutMode: "vertical" | "horizontal";
  directionMode: "ltr" | "rtl";
  label: string;
}> = [
  {
    layoutMode: "vertical",
    directionMode: "ltr",
    label: "Webtoon (vertical)",
  },
  { layoutMode: "horizontal", directionMode: "ltr", label: "American (LTR)" },
  { layoutMode: "horizontal", directionMode: "rtl", label: "Japanese (RTL)" },
];

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="p-4">
      <Title size="small" variant="ribbon">
        {title}
      </Title>
      <div className="mt-3">{children}</div>
    </Card>
  );
}

function SettingsPage() {
  const [theme, setTheme] = useLocalStorageState<Theme>(THEME_STORAGE_KEY, {
    defaultValue: "system",
    listenStorageChange: true,
    ...themeSerDes,
  });
  const currentTheme = theme || "system";

  const [layoutConfig, setLayoutConfig] = useLocalStorageState<LayoutConfig>(
    "layoutConfig",
    {
      defaultValue: {
        layoutMode: "vertical",
        directionMode: "ltr",
      },
      listenStorageChange: true,
    },
  );
  const config = layoutConfig ?? {
    layoutMode: "vertical" as const,
    directionMode: "ltr" as const,
  };

  const [tokenDraft, setTokenDraft] = useState(
    () => localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) ?? "",
  );
  const [tokenSaved, setTokenSaved] = useState(false);

  return (
    <main
      className={cn(parentClz, "overflow-visible max-w-2xl")}
      style={{ minHeight: "calc(100vh - 48px)" }}
    >
      <div className="pt-4">
        <Title size="middle" variant="ribbon">Settings</Title>
      </div>
      <p className="text-xs text-muted-foreground mt-1 mb-4">
        Stored locally in this browser only
      </p>

      <div className="space-y-4">
        <Section title="Theme">
          <div className="flex gap-2">
            {THEME_OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                type={currentTheme === opt.value ? "primary" : "default"}
                size="small"
                icon={opt.icon}
                onClick={() => setTheme(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </Section>

        <Section title="Default reading direction">
          <div className="space-y-2">
            {LAYOUT_OPTIONS.map((opt) => {
              const active =
                config.layoutMode === opt.layoutMode &&
                (opt.layoutMode === "vertical" ||
                  config.directionMode === opt.directionMode);
              return (
                <Button
                  key={opt.label}
                  type={active ? "primary" : "text"}
                  size="small"
                  block
                  className="w-full justify-start"
                  onClick={() =>
                    setLayoutConfig({
                      layoutMode: opt.layoutMode,
                      directionMode: opt.directionMode,
                      doublePage: config.doublePage,
                    })
                  }
                >
                  {opt.label}
                </Button>
              );
            })}
            <p className="text-xs text-muted-foreground">
              Applies to albums opened afterwards; per-album changes made in
              the reader persist per album here as well.
            </p>
          </div>
        </Section>

        <Section title="Admin token">
          <div className="space-y-2">
            <label htmlFor="admin-token" className="text-xs font-medium">
              X-Admin-Token sent with every GraphQL request (server must have
              auth.admin_token configured)
            </label>
            <div className="flex gap-2">
              <Input
                id="admin-token"
                type="password"
                placeholder="empty when the server auth is disabled"
                value={tokenDraft}
                onChange={(e) => {
                  setTokenDraft(e.target.value);
                  setTokenSaved(false);
                }}
              />
              <Button
                type="primary"
                size="small"
                onClick={() => {
                  setAdminToken(tokenDraft);
                  setTokenSaved(true);
                }}
              >
                Save
              </Button>
            </div>
            {tokenSaved && (
              <p className="text-xs text-muted-foreground">
                Saved. New requests will carry this token immediately.
              </p>
            )}
          </div>
        </Section>
      </div>
    </main>
  );
}

export default SettingsPage;
