"use client";

import {
  ArrowRightToLine,
  ArrowLeftToLine,
  ArrowLeftRight,
  ArrowUpDown,
  BookOpen,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LayoutMode = "vertical" | "horizontal";
type DirectionMode = "ltr" | "rtl";

export type LayoutConfig = {
  layoutMode: LayoutMode;
  directionMode: DirectionMode;
  /** Two pages per row (vertical reading only) */
  doublePage?: boolean;
};

interface LayoutToggleProps {
  layoutMode: LayoutMode;
  directionMode: DirectionMode;
  doublePage: boolean;
  onLayoutChange: (mode: LayoutMode) => void;
  onDirectionChange: (mode: DirectionMode) => void;
  onDoublePageChange: (enabled: boolean) => void;
}

export function LayoutToggle({
  layoutMode,
  directionMode,
  doublePage,
  onLayoutChange,
  onDirectionChange,
  onDoublePageChange,
}: LayoutToggleProps) {
  // Cycle through layouts: vertical -> horizontal
  const cycleLayout = () => {
    const next = layoutMode === "vertical" ? "horizontal" : "vertical";
    onLayoutChange(next);
  };

  // Cycle through directions: ltr -> rtl
  const cycleDirection = () => {
    const next = directionMode === "ltr" ? "rtl" : "ltr";
    onDirectionChange(next);
  };

  // Get icon based on layout and direction
  const getLayoutIcon = () => {
    if (layoutMode === "vertical") {
      return <ArrowUpDown className="h-4 w-4" />;
    }
    return <ArrowLeftRight className="h-4 w-4" />;
  };

  const getDirectionIcon = () => {
    if (directionMode === "ltr") {
      return <ArrowLeftToLine className="h-4 w-4" />;
    }
    return <ArrowRightToLine className="h-4 w-4" />;
  };

  return (
    <div className="flex items-center gap-1">
      {layoutMode === "horizontal" && (
        <Button
          variant="ghost"
          onClick={cycleDirection}
          className="h-8 w-8 rounded-md hover:bg-muted flex items-center justify-center"
          title={
            directionMode === "ltr"
              ? "Left to Right (American comics)"
              : "Right to Left (Japanese manga)"
          }
        >
          {getDirectionIcon()}
        </Button>
      )}
      <Button
        variant={doublePage && layoutMode === "vertical" ? "secondary" : "ghost"}
        onClick={() => onDoublePageChange(!doublePage)}
        className={cn(
          "h-8 w-8 rounded-md hover:bg-muted flex items-center justify-center",
          layoutMode !== "vertical" && "hidden",
        )}
        title="Double page (vertical reading)"
      >
        <BookOpen className="h-4 w-4" />
      </Button>
      <Button
        variant="ghost"
        onClick={cycleLayout}
        className="h-8 w-8 rounded-md hover:bg-muted flex items-center justify-center"
        title={
          layoutMode === "vertical"
            ? "Vertical (webtoon)"
            : "Horizontal (comics)"
        }
      >
        {getLayoutIcon()}
      </Button>
    </div>
  );
}
