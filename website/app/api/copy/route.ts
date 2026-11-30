import { countDownload, isBot, sameSite } from "@/lib/stats"

// The Mac install command downloads straight from GitHub, so copying it is what gets counted.
export async function POST(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 })
  if (!isBot(request)) await countDownload("mac-command")
  return new Response(null, { status: 204 })
}
