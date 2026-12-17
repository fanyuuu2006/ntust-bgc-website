"use client";

import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { usePathname } from "next/navigation";

import { adminNavigation, memberMenuNavigation, type NavigationItem } from "@/libs/navigation";
import type { User } from "@/types/database";
import { cn } from "@/utils/className";
import { LogoutButton } from "../LogoutButton";
import { UserAvatar } from "../UserAvatar";

type MenuLinksProps = {
  items: readonly NavigationItem[];
  onNavigate: () => void;
};

function MenuLinks({ items, onNavigate }: MenuLinksProps) {
  return (
    <div className="grid gap-0.5">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className="flex min-h-10 items-center rounded-lg px-3 text-sm text-(--text-primary) transition-colors hover:bg-(--surface-subtle)"
        >
          {item.label}
        </Link>
      ))}
    </div>
  );
}

type UserMenuProps = React.HTMLAttributes<HTMLDetailsElement> & {
  user: User;
  isAdmin: boolean;
};

export function UserMenu({
  user,
  isAdmin,
  className,
  ...props
}: UserMenuProps) {
  const pathname = usePathname();
  const previousPathname = useRef(pathname);
  const panelId = useId();
  const triggerRef = useRef<HTMLElement>(null);
  const disclosureRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (previousPathname.current !== pathname) {
      const disclosure = disclosureRef.current;
      if (disclosure) disclosure.open = false;
      previousPathname.current = pathname;
    }
  }, [pathname]);

  useEffect(() => {
    const disclosure = disclosureRef.current;
    if (!disclosure) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented || !disclosure?.open) return;
      disclosure.open = false;
      triggerRef.current?.focus({ preventScroll: true });
    }

    function handlePointerDown(event: PointerEvent) {
      if (disclosure?.open && event.target instanceof Node && !disclosure.contains(event.target)) {
        disclosure.open = false;
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  const closeMenu = () => {
    if (disclosureRef.current) disclosureRef.current.open = false;
  };

  return (
    <details
      ref={disclosureRef}
      className={cn("relative", className)}
      // 初始腳本載入前，瀏覽器可能已因使用者操作加入 open 屬性。
      suppressHydrationWarning
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) closeMenu();
      }}
      {...props}
    >
      <summary
        ref={triggerRef}
        aria-controls={panelId}
        aria-label={`帳號選單，${user.name}`}
        className="btn ghost inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-full p-0.5 [&::-webkit-details-marker]:hidden"
      >
        <UserAvatar
          user={user}
          className="size-9 rounded-full border border-(--border-default)"
        />
      </summary>

      <div
          id={panelId}
          aria-label="帳號選單"
          className="card absolute right-0 top-[calc(100%+0.5rem)] z-50 flex max-h-[min(70dvh,32rem)] w-72 max-w-[calc(100vw-2rem)] flex-col gap-1 overflow-y-auto rounded-2xl p-1.5 shadow-(--shadow-card)"
        >
          <Link
            href="/profile"
            onClick={closeMenu}
            className="flex min-h-12 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-(--surface-subtle)"
          >
            <UserAvatar user={user} className="size-8 shrink-0 rounded-full" />
            <span className="min-w-0">
              <span className="block truncate font-medium text-(--text-primary)">
                {user.name}
              </span>
              <span className="block truncate text-xs text-(--text-muted)">
                {user.email}
              </span>
            </span>
          </Link>

          <hr className="my-0.5 border-(--border-muted)" />
          <MenuLinks items={memberMenuNavigation} onNavigate={closeMenu} />

          {isAdmin ? (
            <>
              <hr className="my-0.5 border-(--border-muted)" />
              <MenuLinks items={adminNavigation} onNavigate={closeMenu} />
            </>
          ) : null}

          <hr className="my-0.5 border-(--border-muted)" />
          <LogoutButton
            variant="danger"
            className="w-full px-3"
            onClick={closeMenu}
          >
            登出
          </LogoutButton>
        </div>
      </details>
  );
}
