/** Error from the library API (or the proxy), with a readable message. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type ValidationItem = { loc?: (string | number)[]; msg?: string };

/** Turns FastAPI / problem+json error bodies into one readable line. */
export function describeError(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const b = body as { detail?: unknown; title?: unknown; error?: unknown };
    if (typeof b.error === "string" && b.error) return b.error;
    if (Array.isArray(b.detail)) {
      return (b.detail as ValidationItem[])
        .map((d) => {
          const where = (d.loc ?? []).filter((p) => p !== "body").join(".");
          return where ? `${where}: ${d.msg}` : (d.msg ?? "");
        })
        .join("; ");
    }
    if (typeof b.detail === "string" && b.detail) return b.detail;
    if (typeof b.title === "string" && b.title) return b.title;
  }
  if (typeof body === "string" && body) return body;
  return `Request failed (${status})`;
}

type FetchResult<T> = { data?: T; error?: unknown; response: Response };

/**
 * Unwraps an openapi-fetch result: returns the data, or throws ApiError.
 *
 *   const texts = await unwrap(library.GET("/v2/texts"));
 */
export async function unwrap<T>(request: Promise<FetchResult<T>>): Promise<T> {
  const { data, error, response } = await request;
  if (!response.ok) {
    throw new ApiError(describeError(error, response.status), response.status, error);
  }
  return data as T;
}

export function errorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "string") return err;
  return JSON.stringify(err);
}
