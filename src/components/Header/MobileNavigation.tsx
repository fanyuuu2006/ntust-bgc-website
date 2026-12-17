"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

import {
  isNavigationItemActive,
  type NavigationItem,
} from "@/libs/navigation";
import { cn } from "@/utils/className";

type MobileNavigationProps = React.HTMLAttributes<HTMLDetailsElement> & {
  items: readonly NavigationItem[];
};

export function MobileNavigation({
  items,
  className,
  ...props
}: MobileNavigationProps) {
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const panelId = useId();
  const triggerRef = useRef<HTMLElement>(null);
  const disclosureRef = useRef<HTMLDetailsElement>(null);

  const closeNavigation = () => {
    if (disclosureRef.current) disclosureRef.current.open = false;
  };

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      closeNavigation();
      previousPathname.current = pathname;
    }
  }, [pathname]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || !disclosureRef.current?.open) return;
      closeNavigation();
      triggerRef.current?.focus({ preventScroll: true });
    }

    function handlePointerDown(event: PointerEvent) {
      const disclosure = disclosureRef.current;
      if (disclosure?.open && event.target instanceof Node && !disclosure.contains(event.target)) closeNavigation();
    }

    const desktopQuery = window.matchMedia("(min-width: 768px)");
    const closeAtDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) closeNavigation();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    desktopQuery.addEventListener("change", closeAtDesktop);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      desktopQuery.removeEventListener("change", closeAtDesktop);
    };
  }, []);

  return (
    <details
      ref={disclosureRef}
      className={cn("group/mobile-nav relative md:hidden", className)}
      suppressHydrationWarning
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeNavigation();
      }}
      {...props}
    >
      <summary
        ref={triggerRef}
        aria-label="導覽選單"
        aria-controls={panelId}
        className="btn ghost inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-xl p-0 [&::-webkit-details-marker]:hidden"
      >
        <Menu aria-hidden="true" className="size-5 group-open/mobile-nav:hidden" />
        <X aria-hidden="true" className="hidden size-5 group-open/mobile-nav:block" />
      </summary>

      <div
        id={panelId}
        className="card absolute left-0 top-[calc(100%+0.5rem)] z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-2 shadow-(--shadow-card)"
      >
        <nav aria-label="主要導覽" className="grid gap-1">
          {items.map((item) => {
            const isActive = isNavigationItemActive(pathname, item);

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                onClick={closeNavigation}
                className={cn(
                  "flex min-h-11 items-center rounded-xl px-3 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-(--surface-subtle) text-(--action)"
                    : "text-(--text-primary) hover:bg-(--surface-subtle)",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </details>
  );
}
