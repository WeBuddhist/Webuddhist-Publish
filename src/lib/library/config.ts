import "server-only";

/** How to reach the library. The README describes the environment variables. */
export function getLibraryConfig() {
  const url = process.env.LIBRARY_API_URL?.trim().replace(/\/+$/, "");
  const apiKey = process.env.LIBRARY_API_KEY?.trim();
  if (!url || !apiKey) {
    throw new Error("LIBRARY_API_URL and LIBRARY_API_KEY must be set (see .env.example)");
  }
  const application = process.env.LIBRARY_APPLICATION?.trim() || "webuddhist";
  return { url, apiKey, application };
}
