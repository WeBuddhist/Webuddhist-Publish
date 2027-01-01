import type { components } from "./library/schema";

type Problem = components["schemas"]["Problem"];

/** Error from the library API (or the proxy), with a readable message. */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** The error of a failed response. Each invalid part of the request is named, such as `title/en`. */
export async function apiError(response: Response): Promise<ApiError> {
  // A server in front of the library can answer with something else than a Problem.
  const problem: Partial<Problem> | null = await response.json().catch(() => null);
  const invalid = problem?.errors?.map(({ pointer, detail }) => {
    const field = pointer.replace(/^#\/(body|query)\/?/, "");
    return field ? `${field}: ${detail}` : detail;
  });
  const message = invalid?.join("; ") || problem?.detail || problem?.title || `Request failed (${response.status})`;
  return new ApiError(message, response.status);
}

/** The data of a request: `const text = await unwrap(library.GET("/v2/texts/{text_id}", …))`. */
export async function unwrap<T>(request: Promise<{ data?: T }>): Promise<T> {
  return (await request).data as T;
}

/** Reads all pages of a list. `read` gets the page that starts at `offset`. */
export async function readAll<T>(
  limit: number,
  read: (page: { limit: number; offset: number }) => Promise<{ items: T[]; has_more: boolean }>,
): Promise<T[]> {
  const items: T[] = [];
  for (let offset = 0; ; offset += limit) {
    const page = await read({ limit, offset });
    items.push(...page.items);
    if (!page.has_more) return items;
  }
}

export function errorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return JSON.stringify(err);
}
