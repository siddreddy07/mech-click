import { after } from "next/server"

import { getReleases } from "@/lib/releases"
import { LINKS } from "@/lib/site"
import { countDownload, isBot } from "@/lib/stats"

const FILES = { windows: "windows", "mac-arm": "macArm", "mac-intel": "macIntel" } as const

// Counts the click, then hands over the newest file from GitHub.
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!Object.hasOwn(FILES, file)) return new Response("Not found", { status: 404 })
  const source = file as keyof typeof FILES
  const { downloads } = await getReleases()
  const target = downloads[FILES[source]]
  // The releases page stands in when there is no file, and that is not a download.
  if (request.method === "GET" && target !== LINKS.latest && !isBot(request)) after(() => countDownload(source))
  return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "no-store" } })
}
