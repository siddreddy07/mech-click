import { getReleases } from "@/lib/releases"
import { LINKS } from "@/lib/site"
import { countOnce } from "@/lib/stats"

const FILES = { windows: "windows", "mac-arm": "macArm", "mac-intel": "macIntel" } as const

// Counts the browser once, then hands over the newest file from GitHub.
export async function GET(request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  if (!Object.hasOwn(FILES, file)) return new Response("Not found", { status: 404 })
  const { downloads } = await getReleases()
  const target = downloads[FILES[file as keyof typeof FILES]]
  // The releases page stands in when there is no file, and that is not a download.
  const real = request.method === "GET" && target !== LINKS.latest
  const headers = real ? await countOnce(request, "download") : new Headers({ "Cache-Control": "no-store" })
  headers.set("Location", target)
  return new Response(null, { status: 302, headers })
}
