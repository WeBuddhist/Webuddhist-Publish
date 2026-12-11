import { Auth0Client, filterDefaultIdTokenClaims } from "@auth0/nextjs-auth0/server";
import { ROLES_CLAIM } from "./roles";

// Reads AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET, AUTH0_SECRET and
// APP_BASE_URL from the environment.
export const auth0 = new Auth0Client({
  // By default the SDK keeps only standard ID token claims in the session.
  // Keep the roles claim too, so the CMS can check the editor role.
  async beforeSessionSaved(session) {
    const roles = session.user[ROLES_CLAIM];
    return {
      ...session,
      user: {
        ...filterDefaultIdTokenClaims(session.user),
        ...(Array.isArray(roles) ? { [ROLES_CLAIM]: roles } : {}),
      },
    };
  },
});
