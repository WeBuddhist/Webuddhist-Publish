import Link from "next/link";
import { Suspense } from "react";
import { CurrentUser } from "@/components/current-user";
import { Sidebar, SidebarLinks } from "@/components/sidebar";
import { Loading } from "@/components/ui";

export default function CmsLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 overflow-y-auto border-r border-zinc-200 bg-zinc-100/70 md:block">
        <Link href="/" className="block border-b border-zinc-200 px-5 py-4">
          <span className="block text-sm font-semibold text-zinc-900">WeBuddhist Publish</span>
          <span className="block text-xs text-zinc-500">Library CMS</span>
        </Link>
        <Suspense fallback={<SidebarLinks pathname="" />}>
          <Sidebar />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-end border-b border-zinc-200 bg-white px-6">
          <Suspense fallback={null}>
            <CurrentUser />
          </Suspense>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-6">
          <Suspense fallback={<Loading />}>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
