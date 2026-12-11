# WeBuddhist Publish

CMS editor for the [WeBuddhist library API](https://library-prod.webuddhist.com/docs).

One Next.js app holds both parts:

- **Frontend:** the editor UI.
- **Backend:** Next.js route handlers that proxy requests to the library API. The library API key stays on the server and never reaches the browser.

## Local development

Requires Node.js 22 or later.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000. The health check is at http://localhost:3000/api/health.

## What the CMS covers

| Area | Pages |
|------|-------|
| Texts | List with filters, create/edit (titles, contributors, relations, category, license), tags, delete |
| Editions | Create (critical, diplomatic, excerpt) with segmentation and pagination, edit content, delete |
| Edition tabs | Segments, annotations (pagination, table of contents, bibliographic, durchen, footnotes, yigchung), alignments with other editions, recordings |
| Segments | Text, tags, related segments in other editions |
| Audio | Audios of a text, recording upload (up to 500 MB), playback, the edition a recording follows, cues |
| Search | Exact or similar-meaning search across content, optionally within one text or edition |
| Reference data | Persons, categories, tags, languages |
| Admin | Create and delete applications (needs an API key not bound to an application) |

The library API has no endpoints to edit an edition's metadata or a tag, so the CMS can't either.

## Environment variables

| Name | Description |
|------|-------------|
| `LIBRARY_API_URL` | Base URL of the library API, e.g. `https://library-prod.webuddhist.com` |
| `LIBRARY_API_KEY` | API key sent to the library as `X-API-Key` (server only) |
| `LIBRARY_APPLICATION` | Optional. `X-Application` header for tags and categories (default `webuddhist`, as in WeBuddhist's other apps). |
| `AUTH0_DOMAIN` | Auth0 tenant domain, without `https://` |
| `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET` | From the Auth0 Regular Web Application |
| `AUTH0_SECRET` | Encrypts the session cookie. Generate with `openssl rand -hex 32` |
| `APP_BASE_URL` | This app's URL, e.g. `http://localhost:3000` |
| `AUTH0_ROLES_CLAIM` | Optional. ID token claim with the user's roles (default `https://webuddhist.com/roles`) |
| `AUTH0_EDITOR_ROLE` | Optional. Role needed to use the CMS (default `editor`) |

## Authentication (Auth0)

Every page and API route needs a logged-in user with the `editor` role. The only exceptions are `/auth/*` (login, logout, callback) and `/api/health`.

- Not logged in: pages redirect to `/auth/login`, and API routes return `401`.
- Logged in without the role: pages redirect to `/forbidden`, and API routes return `403`.

Setup in the Auth0 dashboard:

1. **Applications → Create Application → Regular Web Application.**
   - Allowed Callback URLs: `http://localhost:3000/auth/callback` (plus the deployed URL)
   - Allowed Logout URLs: `http://localhost:3000` (plus the deployed URL)
2. **User Management → Roles:** create an `editor` role and assign it to editors.
3. **Actions → Library → Create Action** (trigger: Login / Post Login), then deploy it and add it to the **Login** flow. Auth0 doesn't put roles in the ID token by default; this Action adds them:

   ```js
   exports.onExecutePostLogin = async (event, api) => {
     api.idToken.setCustomClaim(
       "https://webuddhist.com/roles",
       event.authorization?.roles ?? [],
     );
   };
   ```

After a user's roles change, they must log out and log in again.

**Local development without Auth0:** set `AUTH_DEV_BYPASS=true` in `.env` to skip the login. It only works with `npm run dev`; production builds (`npm start`, Render) ignore it.

## Library API proxy

`/api/library/v2/...` forwards to `<LIBRARY_API_URL>/v2/...` with the API key added on the server. It passes through the `Accept`, `Content-Type` and `X-Application` headers.

Request bodies can be up to 500 MB (`proxyClientMaxBodySize` in `next.config.ts`), for recording uploads. Above that, Next.js would cut the body short without an error.

Typed clients, generated from the library's OpenAPI spec:

- `src/lib/library/client.ts`: `library`, for the browser. Its requests go through the proxy.
- `src/lib/library/server.ts`: `libraryServer()`, for server code. It calls the library directly.

When the library API changes, regenerate the types:

```bash
npm run gen:api
```

## Deployment (Render)

`render.yaml` defines a Node web service:

- Build: `npm ci && npm run build`
- Start: `npm start`
- Health check: `/api/health`

Set the secret values (marked `sync: false`) in the service's **Environment** tab on Render.
