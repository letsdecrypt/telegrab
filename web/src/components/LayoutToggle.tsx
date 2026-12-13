"use client";

import {
  ArrowRightToLine,
  ArrowLeftToLine,
  ArrowLeftRight,
  ArrowUpDown,
} from "lucide-react";
import { Button } from "@/components/ui/button";

type LayoutMode = "vertical" | "horizontal";
type DirectionMode = "ltr" | "rtl";

export type LayoutConfig = {
  layoutMode: LayoutMode;
  directionMode: DirectionMode;
};

interface LayoutToggleProps {
  layoutMode: LayoutMode;
  directionMode: DirectionMode;
  onLayoutChange: (mode: LayoutMode) => void;
  onDirectionChange: (mode: DirectionMode) => void;
}

export function LayoutToggle({
  layoutMode,
  directionMode,
  onLayoutChange,
  onDirectionChange,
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
          title={directionMode === "ltr" ? "Left to Right" : "Right to Left"}
        >
          {getDirectionIcon()}
        </Button>
      )}
      <Button
        variant="ghost"
        onClick={cycleLayout}
        className="h-8 w-8 rounded-md hover:bg-muted flex items-center justify-center"
        title={layoutMode === "vertical" ? "Vertical" : "Horizontal"}
      >
        {getLayoutIcon()}
      </Button>
    </div>
  );
}
