import type { Metadata, Viewport } from "next"
import { Fredoka, Nunito } from "next/font/google"

import "./globals.css"

const body = Nunito({ subsets: ["latin"], variable: "--font-body" })
const display = Fredoka({ subsets: ["latin"], variable: "--font-display" })

const title = "Mech Click: mechanical keyboard sounds for Windows and Mac"
const description = "Hear 13 recorded mechanical switches as you type, in any app. Try them in your browser. Free and open source."
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL

export const metadata: Metadata = {
  metadataBase: new URL(host ? `https://${host}` : "http://localhost:3000"),
  title,
  description,
  openGraph: { title, description, type: "website", images: ["/share.png"] },
  twitter: { card: "summary_large_image", title, description, images: ["/share.png"] },
}

export const viewport: Viewport = { themeColor: "#fff4f7" }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>{children}</body>
    </html>
  )
}
