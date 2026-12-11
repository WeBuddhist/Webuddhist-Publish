import "server-only";

export type LibraryConfig = {
  /** Base URL without trailing slash, e.g. https://library-prod.webuddhist.com */
  url: string;
  apiKey: string;
  /** Default X-Application header, used when a request does not send one. */
  application?: string;
};

export function getLibraryConfig(): LibraryConfig {
  const url = process.env.LIBRARY_API_URL?.trim().replace(/\/+$/, "");
  const apiKey = process.env.LIBRARY_API_KEY?.trim();
  if (!url || !apiKey) {
    throw new Error(
      "LIBRARY_API_URL and LIBRARY_API_KEY must be set (see .env.example)",
    );
  }
  const application = process.env.LIBRARY_APPLICATION?.trim() || undefined;
  return { url, apiKey, application };
}
