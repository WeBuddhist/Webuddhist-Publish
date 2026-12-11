import { Suspense } from "react";
import { CurrentUser } from "@/components/current-user";

export default function Forbidden() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">No access</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">
        Your account doesn&apos;t have the editor role for WeBuddhist Publish. Ask an
        administrator to give you access, then log in again.
      </p>
      <Suspense fallback={null}>
        <CurrentUser />
      </Suspense>
    </main>
  );
}
