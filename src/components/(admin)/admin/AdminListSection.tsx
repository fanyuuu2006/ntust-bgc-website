"use client";

import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { cn } from "@/utils/className";

export function AdminListSection({
  className,
  children,
  scrollLabel,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { scrollLabel: string }) {
  const scrollArea = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState(false);

  useEffect(() => {
    const element = scrollArea.current;
    if (!element) return;
    const measure = () => setCanScroll(element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1);
    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, [children]);

  return (
    <div className={cn("min-w-0 max-w-full", className)}>
      {canScroll ? <p className="mb-2 text-xs text-(--text-muted)">可左右捲動查看其他欄位</p> : null}
      <Card
        ref={scrollArea}
        role={canScroll ? "region" : undefined}
        aria-label={canScroll ? scrollLabel : undefined}
        tabIndex={canScroll ? 0 : undefined}
        className="max-w-full overflow-x-auto overscroll-x-contain focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)"
        {...props}
      >
        {children}
      </Card>
    </div>
  );
}
