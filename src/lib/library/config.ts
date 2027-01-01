import "server-only";

export type LibraryConfig = {
  /** Base URL without trailing slash, e.g. https://library.webuddhist.com/api */
  url: string;
  apiKey: string;
  /** X-Application header: the application whose tags and categories the CMS manages. */
  application: string;
};

/** The application WeBuddhist's other apps use for tags and categories. */
const DEFAULT_APPLICATION = "webuddhist";

export function getLibraryConfig(): LibraryConfig {
  let url = process.env.LIBRARY_API_URL?.trim() ?? "";
  while (url.endsWith("/")) url = url.slice(0, -1);
  const apiKey = process.env.LIBRARY_API_KEY?.trim();
  if (!url || !apiKey) {
    throw new Error(
      "LIBRARY_API_URL and LIBRARY_API_KEY must be set (see .env.example)",
    );
  }
  const application = process.env.LIBRARY_APPLICATION?.trim() || DEFAULT_APPLICATION;
  return { url, apiKey, application };
}
