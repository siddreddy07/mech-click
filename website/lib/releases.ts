import { LINKS, REPO } from "./site"

export type Release = { version: string; date: string; notes: string[] }
export type Downloads = { version: string; windows: string; macArm: string; macIntel: string }

type Api = {
  tag_name: string
  body: string | null
  published_at: string
  draft: boolean
  prerelease: boolean
  assets: { name: string; browser_download_url: string }[]
}

// The repository's stars, refreshed every ten minutes. Null when GitHub cannot say.
export async function getStars(): Promise<number | null> {
  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 600 },
    })
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
    const { stargazers_count: stars } = (await response.json()) as { stargazers_count?: unknown }
    return typeof stars === "number" ? stars : null
  } catch (error) {
    console.warn("Could not read the stars:", error)
    return null
  }
}

// Read from GitHub, refreshed hourly. Without it the links go to the release page.
export async function getReleases(): Promise<{ downloads: Downloads; releases: Release[] }> {
  const downloads = { version: "", windows: LINKS.latest, macArm: LINKS.latest, macIntel: LINKS.latest }
  try {
    const response = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=6`, {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    })
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`)
    const list = ((await response.json()) as Api[]).filter((r) => !r.draft && !r.prerelease)
    const latest = list[0]
    if (latest) {
      const find = (end: string) => latest.assets.find((a) => a.name.endsWith(end))?.browser_download_url
      downloads.version = latest.tag_name.replace(/^v/, "")
      downloads.windows = find(".exe") ?? LINKS.latest
      downloads.macArm = find("-arm64.dmg") ?? LINKS.latest
      downloads.macIntel = find("-x64.dmg") ?? LINKS.latest
    }
    const releases = list.map((r) => ({
      version: r.tag_name.replace(/^v/, ""),
      date: r.published_at,
      notes: (r.body ?? "")
        .split(/\r?\n/)
        .filter((line) => line.startsWith("- "))
        .map((line) => line.slice(2).trim()),
    }))
    return { downloads, releases: releases.filter((r) => r.notes.length) }
  } catch (error) {
    console.warn("Could not read the releases:", error)
    return { downloads, releases: [] }
  }
}
