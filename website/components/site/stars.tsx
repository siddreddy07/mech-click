import { Star } from "lucide-react"

import { LINKS } from "@/lib/site"

// A link to the repository with its star count. Without a count it is a plain link.
export function StarLink({ stars, label, className }: { stars: number | null; label: string; className: string }) {
  return (
    <a className={`btn star ${className}`} href={LINKS.repo}>
      <Star aria-hidden="true" />
      <span className="star-label">{label}</span>
      {stars !== null && (
        <b>
          {stars.toLocaleString("en-GB")}
          <span className="sr-only">{stars === 1 ? " star" : " stars"}</span>
        </b>
      )}
    </a>
  )
}
