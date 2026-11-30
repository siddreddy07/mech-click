import { Closing } from "@/components/site/closing"
import { Faq } from "@/components/site/faq"
import { Hero } from "@/components/site/hero"
import { Install } from "@/components/site/install"
import { CleanAddress, Jump } from "@/components/site/jump"
import { News } from "@/components/site/news"
import { Quiet } from "@/components/site/quiet"
import { SoundProvider } from "@/components/site/sound"
import { StarLink } from "@/components/site/stars"
import { Switches } from "@/components/site/switches"
import { Tune } from "@/components/site/tune"
import { getReleases, getStars } from "@/lib/releases"

export default async function Page() {
  const [{ downloads: files, releases }, stars] = await Promise.all([getReleases(), getStars()])
  // The buttons go through this site, so each download is counted.
  const downloads = { version: files.version, windows: "/download/windows", macArm: "/download/mac-arm", macIntel: "/download/mac-intel" }
  return (
    <SoundProvider>
      <CleanAddress />
      <Jump className="skip" to="main">Skip to content</Jump>
      <header className="nav">
        <div className="wrap">
          <Jump className="brand" to="try">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={44} height={44} />
            Mech Click
          </Jump>
          <nav aria-label="Main">
            <Jump to="switches">Switches</Jump>
            <Jump to="tune">Sound</Jump>
            <Jump to="quiet">Auto-quiet</Jump>
            <Jump to="install">Install</Jump>
            <Jump to="faq">Questions</Jump>
            <Jump to="contact">Contact</Jump>
          </nav>
          <StarLink stars={stars} label="GitHub" className="btn-plain" />
        </div>
      </header>
      <main id="main">
        <Hero downloads={downloads} />
        <Switches />
        <Tune />
        <Quiet />
        <Install downloads={downloads} />
        <News releases={releases} />
        <Faq />
      </main>
      <Closing downloads={downloads} stars={stars} />
    </SoundProvider>
  )
}
