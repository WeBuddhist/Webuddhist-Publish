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

## Environment variables

| Name | Description |
|------|-------------|
| `LIBRARY_API_URL` | Base URL of the library API, e.g. `https://library-prod.webuddhist.com` |
| `LIBRARY_API_KEY` | API key sent to the library as `X-API-Key` (server only) |
| `LIBRARY_APPLICATION` | Optional. Default `X-Application` header, used when a request doesn't send one. Required if the key is bound to an application. |

## Library API proxy

`/api/library/v2/...` forwards to `<LIBRARY_API_URL>/v2/...` with the API key added on the server. It passes through the `Accept`, `Content-Type` and `X-Application` headers.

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
