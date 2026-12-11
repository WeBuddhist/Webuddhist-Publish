import type { User } from "@auth0/nextjs-auth0/types";

/**
 * ID token claim that holds the user's Auth0 roles. An Auth0 Action (post-login)
 * must add it; see the README.
 */
export const ROLES_CLAIM =
  process.env.AUTH0_ROLES_CLAIM?.trim() || "https://webuddhist.com/roles";

/** Auth0 role a user needs to use the CMS. */
export const EDITOR_ROLE = process.env.AUTH0_EDITOR_ROLE?.trim() || "editor";

export function getRoles(user: User | undefined | null): string[] {
  const roles = user?.[ROLES_CLAIM];
  return Array.isArray(roles) ? roles.filter((r): r is string => typeof r === "string") : [];
}

export function isEditor(user: User | undefined | null): boolean {
  return getRoles(user).includes(EDITOR_ROLE);
}
