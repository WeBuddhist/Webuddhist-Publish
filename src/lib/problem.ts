/** An error response in the format of the library API. */
export function problem(status: number, title: string) {
  return Response.json({ title, status }, { status, headers: { "content-type": "application/problem+json" } });
}
