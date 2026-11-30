import { Redis } from "@upstash/redis"

export type Counts = { downloads: number; visitors: number }
export type Source = "windows" | "mac-arm" | "mac-intel" | "mac-command"

// Vercel names the variables either way. Without them nothing is counted or shown.
const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL
const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN
const redis = url && token ? new Redis({ url, token, retry: false, signal: () => AbortSignal.timeout(2000) }) : null

// Only the live site adds to the real counts; local runs and previews keep their own.
const space = process.env.VERCEL_ENV === "production" ? "mc:live" : "mc:test"
const DOWNLOADS = `${space}:downloads` // hash: one number for each source
const VISITORS = `${space}:visitors` // HyperLogLog: unique browsers, about 1% error

const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python|monitor/i

export function isBot(request: Request) {
  const agent = request.headers.get("user-agent")
  return !agent || BOTS.test(agent)
}

// Turns away posts sent from other websites.
export function sameSite(request: Request) {
  const origin = request.headers.get("origin")
  return !!origin && URL.parse(origin)?.host === request.headers.get("host")
}

// Counting never gets in a visitor's way: a failure is logged and passed over.
export async function countDownload(source: Source) {
  try {
    await redis?.hincrby(DOWNLOADS, source, 1)
  } catch (error) {
    console.warn("Could not count the download:", error)
  }
}

export async function countVisitor(id: string | null): Promise<Counts | null> {
  if (!redis) return null
  try {
    if (id) await redis.pfadd(VISITORS, id)
    const [visitors, bySource] = await Promise.all([
      redis.pfcount(VISITORS),
      redis.hgetall<Record<Source, number>>(DOWNLOADS),
    ])
    const downloads = Object.values(bySource ?? {}).reduce((sum, n) => sum + Number(n), 0)
    return { downloads, visitors }
  } catch (error) {
    console.warn("Could not read the counts:", error)
    return null
  }
}
