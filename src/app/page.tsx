import { Suspense } from "react";
import { CurrentUser } from "@/components/current-user";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">WeBuddhist Publish</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">
        Editor for the WeBuddhist library. The CMS is under construction.
      </p>
      <Suspense fallback={null}>
        <CurrentUser />
      </Suspense>
    </main>
  );
}
