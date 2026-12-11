import type { NextRequest } from "next/server";
import type { User } from "@auth0/nextjs-auth0/types";
import { getAuth0 } from "./auth0";
import { isEditor } from "./roles";

export type Access =
  | { status: "anonymous" }
  | { status: "forbidden"; user: User }
  | { status: "editor"; user: User };

const DEV_USER: User = { sub: "dev|local", name: "Local developer (login bypassed)" };

/**
 * Local development only: AUTH_DEV_BYPASS=true skips Auth0 so the CMS can be
 * used before Auth0 is set up. Ignored unless NODE_ENV is "development"
 * (npm run dev), so it never applies to a production build.
 */
export function isDevBypass(): boolean {
  return process.env.NODE_ENV === "development" && process.env.AUTH_DEV_BYPASS === "true";
}

/** Who is making this request. Pass the request in proxy.ts; omit it elsewhere. */
export async function getAccess(request?: NextRequest): Promise<Access> {
  if (isDevBypass()) return { status: "editor", user: DEV_USER };

  const auth0 = getAuth0();
  const session = request ? await auth0.getSession(request) : await auth0.getSession();
  if (!session) return { status: "anonymous" };
  return isEditor(session.user)
    ? { status: "editor", user: session.user }
    : { status: "forbidden", user: session.user };
}
