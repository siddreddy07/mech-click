# Mech Click website

The site for [Mech Click](../README.md): try the switch sounds in the browser, then download the app.

```bash
npm install
npm run dev
```

Next.js, Tailwind, shadcn and GSAP.

Download and visitor counts are kept in Upstash Redis. Set `UPSTASH_REDIS_REST_URL` and
`UPSTASH_REDIS_REST_TOKEN` in `.env.local` (and on the host). Without them the counts are hidden.
