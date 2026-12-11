# WeBuddhist Publish

CMS editor for the [WeBuddhist library API](https://library.webuddhist.com/docs).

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
| `LIBRARY_API_URL` | Base URL of the library API, e.g. `https://library.webuddhist.com` |
| `LIBRARY_API_KEY` | API key sent to the library as `X-API-Key` (server only) |

## Deployment (Render)

`render.yaml` defines a Node web service:

- Build: `npm ci && npm run build`
- Start: `npm start`
- Health check: `/api/health`

Set the secret values (marked `sync: false`) in the service's **Environment** tab on Render.
