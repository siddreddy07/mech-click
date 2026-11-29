import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // The app's own lockfile sits one folder up, so name this folder as the root.
  turbopack: { root: __dirname },
  // Lets a phone on the same Wi-Fi use `npm run dev`. Development only.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
}

export default nextConfig
