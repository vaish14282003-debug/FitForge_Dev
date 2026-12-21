"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { CardTopper } from "@/components/festive/festive-touches";
import { cn } from "@/lib/utils";

type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /**
   * "panel" (default): for forms and details. Slides in at the right edge, so the page it belongs to
   * stays in view. "compact": a small centred box for one quick question. On phones both are a sheet
   * that rises from the bottom and can be swiped away.
   *
   * Never open one from inside another: move to the next step within the same panel instead.
   */
  variant?: "panel" | "compact";
  className?: string;
  children: React.ReactNode;
};

// How far down the sheet must be dragged to close it.
const CLOSE_AFTER_PX = 110;

// Native <dialog> gives focus trapping, Escape to close and a top-layer backdrop for free.
export function Dialog({ open, onClose, title, description, variant = "panel", className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const dragFrom = useRef<number | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // The page stops scrolling behind the panel; keep its scrollbar's space only if it had one.
      const page = document.documentElement;
      page.toggleAttribute("data-scrolls", page.scrollHeight > page.clientHeight);
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Swipe down on the header closes the sheet (touch, phone layout only).
  const dragged = (e: React.PointerEvent) => (dragFrom.current === null ? 0 : Math.max(0, e.clientY - dragFrom.current));
  const settle = () => {
    dragFrom.current = null;
    if (ref.current) ref.current.style.translate = "";
  };

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cn(
        "overflow-hidden border border-ink/10 bg-surface p-0 text-foreground shadow-2xl transition-[translate] duration-200 backdrop:bg-paper/60 backdrop:backdrop-blur-[2px]",
        // Phones: a sheet along the bottom.
        "mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-lg rounded-t-3xl rounded-b-none max-sm:max-w-none max-sm:border-b-0",
        variant === "panel"
          ? "dialog-panel sm:my-3 sm:mr-3 sm:ml-auto sm:h-[calc(100dvh-1.5rem)] sm:max-h-none sm:w-[calc(100%-1.5rem)] sm:rounded-3xl"
          : "dialog-compact sm:m-auto sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-3xl",
        className,
      )}
    >
      {open && (
        <div className={cn("flex max-h-[92dvh] flex-col", variant === "panel" && "sm:h-full sm:max-h-none")}>
          <div
            className="relative flex shrink-0 touch-none items-start justify-between gap-4 border-b border-ink/10 px-6 pt-7 pb-4 sm:touch-auto sm:py-5"
            onPointerDown={(e) => {
              if (e.pointerType !== "touch" || window.innerWidth >= 640 || (e.target as Element).closest("button")) return;
              dragFrom.current = e.clientY;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (dragFrom.current !== null && ref.current) ref.current.style.translate = `0 ${dragged(e)}px`;
            }}
            onPointerUp={(e) => {
              const close = dragged(e) > CLOSE_AFTER_PX;
              settle();
              if (close) onClose();
            }}
            onPointerCancel={settle}
          >
            <CardTopper />
            <span aria-hidden className="absolute top-2.5 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-ink/20 sm:hidden" />
            <div className="min-w-0">
              <h2 className="font-display text-2xl font-semibold">{title}</h2>
              {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition hover:bg-ink/10 hover:text-foreground"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <div className="dialog-body min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pt-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}
