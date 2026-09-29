import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Size = "md" | "lg" | "full";

const PANEL: Record<Size, string> = {
  md: "w-full max-w-2xl",
  lg: "w-full max-w-5xl",
  full: "flex h-[100dvh] w-full flex-col",
};

const FOCUSABLE =
  'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
const FIELDS =
  'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';

// Open modals, oldest first. Escape and backdrop clicks only ever act on the last one.
const stack: symbol[] = [];

// Page scroll lock shared by every open modal: the original values are saved by the first one
// to open and restored by the last one to close, whatever order they close in.
let locks = 0;
let saved = { overflow: "", gutter: "" };
function lockScroll() {
  const html = document.documentElement;
  if (locks++ === 0) {
    saved = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter };
    html.style.scrollbarGutter = "stable";
    html.style.overflow = "hidden";
  }
}
function unlockScroll() {
  if (--locks === 0) {
    const html = document.documentElement;
    html.style.overflow = saved.overflow;
    html.style.scrollbarGutter = saved.gutter;
  }
}

const visible = (el: HTMLElement) => el.getClientRects().length > 0;

/**
 * Frame for every admin popup that isn't one of the two page-level editors. Always a portal to
 * <body>: a `fixed` element inside anything with a transform, filter or backdrop-filter (the
 * editors' panels have all three at some point) measures against that box instead of the
 * screen, which is what put the image crop mid-form and the focal-point editor at -1200px.
 *
 * Opens pinned to the top of the visible screen and scrolls inside if the content is long.
 * Events are stopped at the frame: React bubbles portal events through the component tree, so
 * without that a click or Escape here would also reach the editor that rendered it.
 */
export function AdminModal({
  label,
  onClose,
  size = "md",
  children,
}: {
  /** Accessible name of the dialog. */
  label: string;
  onClose: () => void;
  size?: Size;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(Symbol("admin-modal"));

  useEffect(() => {
    const id = idRef.current;
    const opener = document.activeElement as HTMLElement | null;
    stack.push(id);
    lockScroll();

    const panel = panelRef.current;
    const first =
      [...(panel?.querySelectorAll<HTMLElement>(FIELDS) ?? [])].find(visible) ??
      [...(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].find(visible);
    (first ?? panel)?.focus();

    // Released on any unmount — closing, a parent closing, or navigating away.
    return () => {
      const i = stack.indexOf(id);
      if (i !== -1) stack.splice(i, 1);
      unlockScroll();
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  if (typeof document === "undefined") return null;

  const isTop = () => stack[stack.length - 1] === idRef.current;

  const onKeyDown = (e: KeyboardEvent) => {
    e.stopPropagation();
    if (!isTop()) return;
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "Tab") {
      const nodes = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter(
        visible,
      );
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  const full = size === "full";

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/85 [backdrop-filter:blur(4px)] ${
        full ? "" : "p-4 md:pt-6"
      }`}
      onKeyDown={onKeyDown}
      onKeyUp={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && isTop()) onClose();
      }}
      onWheel={(e) => e.stopPropagation()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        // Slide only, never a fade: if the browser doesn't run the animation (a hidden or
        // occluded window) a fade would leave the whole dialog stuck at opacity 0.
        className={`${PANEL[size]} focus:outline-none motion-safe:animate-in motion-safe:slide-in-from-top-2 motion-safe:duration-300 motion-safe:[animation-timing-function:cubic-bezier(0.4,0,0.2,1)]`}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
