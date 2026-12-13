import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = {
  src: string;
  alt: string;
  /** Reading direction is right-to-left (Japanese manga): swap arrows */
  rtl?: boolean;
  onClose: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  /** Optional bottom-center slot (e.g. "load more pages" button) */
  footer?: ReactNode;
};

const MIN_SCALE = 1;
const MAX_SCALE = 5;

/**
 * Fullscreen image viewer with wheel zoom, drag pan and double-click reset.
 * Keyboard: Esc closes, arrows navigate when handlers are provided.
 */
export function Lightbox({ src, alt, rtl, onClose, onNext, onPrev, footer }: Props) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; baseX: number; baseY: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const reset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  // State resets between pages because callers remount via `key`; no
  // effect-based reset is needed here.

  useEffect(() => {
    const forwardKey = rtl ? "ArrowLeft" : "ArrowRight";
    const backKey = rtl ? "ArrowRight" : "ArrowLeft";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === forwardKey && onNext) {
        e.preventDefault();
        onNext();
      } else if (e.key === backKey && onPrev) {
        e.preventDefault();
        onPrev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNext, onPrev, rtl]);

  const clampOffset = useCallback(
    (x: number, y: number, s: number) => {
      const maxX = Math.max(0, ((s - 1) * window.innerWidth) / 2);
      const maxY = Math.max(0, ((s - 1) * window.innerHeight) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, x)),
        y: Math.min(maxY, Math.max(-maxY, y)),
      };
    },
    [],
  );

  const onWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    setScale((prev) => {
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev - e.deltaY * 0.002));
      if (next === 1) {
        setOffset({ x: 0, y: 0 });
      } else {
        setOffset((o) => clampOffset(o.x, o.y, next));
      }
      return next;
    });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseX: offset.x,
      baseY: offset.y,
    };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    setOffset(
      clampOffset(
        drag.baseX + (e.clientX - drag.startX),
        drag.baseY + (e.clientY - drag.startY),
        scale,
      ),
    );
  };

  const endDrag = () => {
    dragRef.current = null;
    setDragging(false);
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/90 flex items-center justify-center"
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={reset}
    >
      <button
        className="absolute top-4 right-4 z-10 text-white/80 hover:text-white bg-white/10 rounded-full p-2"
        onClick={onClose}
        aria-label="Close viewer"
      >
        <X className="h-5 w-5" />
      </button>
      {scale > 1 && (
        <span className="absolute top-4 left-4 text-white/60 text-xs tabular-nums">
          {Math.round(scale * 100)}%
        </span>
      )}
      {footer && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10">{footer}</div>
      )}
      <img
        src={src}
        alt={alt}
        draggable={false}
        className={`max-w-full max-h-full object-contain select-none ${dragging ? "cursor-grabbing" : scale > 1 ? "cursor-grab" : "cursor-zoom-in"}`}
        style={{
          transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
          transition: dragging ? "none" : "transform 150ms ease-out",
        }}
      />
    </div>
  );
}

export default Lightbox;
