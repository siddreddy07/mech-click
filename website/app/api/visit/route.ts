import { countVisitor, isBot, sameSite } from "@/lib/stats"

const ID = /^[0-9a-f]{32}$/

// Adds this browser to the visitors, once however often it returns, and answers with the counts.
export async function POST(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 })
  const body = (await request.json().catch(() => null)) as { id?: unknown } | null
  const id = typeof body?.id === "string" && ID.test(body.id) && !isBot(request) ? body.id : null
  return Response.json(await countVisitor(id), { headers: { "Cache-Control": "no-store" } })
}
