"use client";

import {
  ArrowRightToLine,
  ArrowLeftToLine,
  ArrowLeftRight,
  ArrowUpDown,
  BookOpen,
} from "@/lib/icons";
import { Button } from "@animal-island/react";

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
  const cycleLayout = () => {
    onLayoutChange(layoutMode === "vertical" ? "horizontal" : "vertical");
  };

  const cycleDirection = () => {
    onDirectionChange(directionMode === "ltr" ? "rtl" : "ltr");
  };

  return (
    <div className="flex items-center gap-1">
      {layoutMode === "horizontal" && (
        <Button
          type="text"
          size="small"
          onClick={cycleDirection}
          title={
            directionMode === "ltr"
              ? "Left to Right (American comics)"
              : "Right to Left (Japanese manga)"
          }
          icon={
            directionMode === "ltr" ? (
              <ArrowLeftToLine />
            ) : (
              <ArrowRightToLine />
            )
          }
        />
      )}
      <Button
        type={doublePage && layoutMode === "vertical" ? "primary" : "text"}
        size="small"
        onClick={() => onDoublePageChange(!doublePage)}
        className={layoutMode !== "vertical" ? "hidden" : undefined}
        title="Double page (vertical reading)"
        icon={<BookOpen />}
      />
      <Button
        type="text"
        size="small"
        onClick={cycleLayout}
        title={
          layoutMode === "vertical"
            ? "Vertical (webtoon)"
            : "Horizontal (comics)"
        }
        icon={layoutMode === "vertical" ? <ArrowUpDown /> : <ArrowLeftRight />}
      />
    </div>
  );
}
