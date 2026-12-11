"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "./ui";

export type NavItem = { href: string; label: string };
export type NavGroup = { title?: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { items: [{ href: "/", label: "Dashboard" }] },
  {
    title: "Library",
    items: [
      { href: "/texts", label: "Texts" },
      { href: "/persons", label: "Persons" },
      { href: "/search", label: "Search content" },
    ],
  },
  {
    title: "Reference data",
    items: [
      { href: "/categories", label: "Categories" },
      { href: "/tags", label: "Tags" },
      { href: "/languages", label: "Languages" },
    ],
  },
  {
    title: "Admin",
    items: [{ href: "/applications", label: "Applications" }],
  },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Highlights the current page. Reads the URL, so render it inside <Suspense>. */
export function Sidebar() {
  return <SidebarLinks pathname={usePathname()} />;
}

/** The links on their own; with an empty pathname nothing is highlighted. */
export function SidebarLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="flex flex-col gap-5 px-3 py-4">
      {NAV.map((group, i) => (
        <div key={group.title ?? i} className="flex flex-col gap-0.5">
          {group.title && (
            <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-zinc-400">{group.title}</p>
          )}
          {group.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cx(
                "rounded-md px-2 py-1.5 text-sm",
                isActive(pathname, item.href)
                  ? "bg-zinc-900 font-medium text-white"
                  : "text-zinc-700 hover:bg-zinc-200/60",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}
