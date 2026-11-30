import { Redis } from "@upstash/redis"

export type Counts = { downloads: number; visitors: number }

// Vercel names the variables either way. Without them nothing is counted or shown.
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
const redis = url && token ? new Redis({ url, token, retry: false, signal: () => AbortSignal.timeout(2000) }) : null

// Only the live site adds to the real counts; local runs and previews keep their own.
// "mc" is short for Mech Click. Each key holds one plain number.
const space = process.env.VERCEL_ENV === "production" ? "mc:live" : "mc:test"
const KEYS = { visitor: `${space}:visitors`, download: `${space}:downloaders` }

const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python|monitor/i

// Turns away posts sent from other websites.
export function sameSite(request: Request) {
  const origin = request.headers.get("origin")
  return !!origin && URL.parse(origin)?.host === request.headers.get("host")
}

// Adds 1 unless this browser has been counted or is a bot. The returned headers
// leave a cookie that only says "counted", so the browser is not added again.
// Counting never gets in a visitor's way: a failure is logged and passed over.
export async function countOnce(request: Request, kind: keyof typeof KEYS) {
  const headers = new Headers({ "Cache-Control": "no-store" })
  const cookie = `mc-${kind}=1`
  const agent = request.headers.get("user-agent")
  const counted = request.headers.get("cookie")?.split("; ").includes(cookie)
  if (!redis || counted || !agent || BOTS.test(agent)) return headers
  try {
    await redis.incr(KEYS[kind])
    headers.set("Set-Cookie", `${cookie}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`)
  } catch (error) {
    console.warn(`Could not count the ${kind}:`, error)
  }
  return headers
}

export async function readCounts(): Promise<Counts | null> {
  if (!redis) return null
  try {
    const [visitors, downloads] = await redis.mget<(number | null)[]>(KEYS.visitor, KEYS.download)
    return { visitors: Number(visitors ?? 0), downloads: Number(downloads ?? 0) }
  } catch (error) {
    console.warn("Could not read the counts:", error)
    return null
  }
}
