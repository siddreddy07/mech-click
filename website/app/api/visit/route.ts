import { countOnce, readCounts, sameSite } from "@/lib/stats"

// Adds this browser to the visitors, once however often it returns, and answers with the counts.
export async function POST(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 })
  const headers = await countOnce(request, "visitor")
  return Response.json(await readCounts(), { headers })
}
