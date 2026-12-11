import { getAccess, isDevBypass } from "@/lib/session";

/** Shows the logged-in user with a logout link. Server component. */
export async function CurrentUser() {
  const access = await getAccess();
  if (access.status === "anonymous") return null;
  const { name, email } = access.user;

  return (
    <div className="flex items-center gap-3 text-sm text-zinc-600 dark:text-zinc-400">
      <span>{name ?? email}</span>
      {/* Plain <a>, not <Link>: auth routes must not be prefetched. */}
      {!isDevBypass() && (
        <a href="/auth/logout" className="font-medium text-zinc-900 underline dark:text-zinc-100">
          Log out
        </a>
      )}
    </div>
  );
}
