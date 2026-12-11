import { connection } from "next/server";

// Used by Render's health check. connection() keeps it a live request-time
// response instead of a file prerendered at build time.
export async function GET() {
  await connection();
  return Response.json({ status: "ok" });
}
