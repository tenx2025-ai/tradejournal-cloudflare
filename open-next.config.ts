import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// Default OpenNext config — deploys the Next.js app as a Cloudflare Worker
// with static assets. To enable ISR/data-cache across instances, add an
// incremental cache backend here (e.g. R2/KV); this app currently has no
// ISR routes so the default in-worker behaviour is fine.
export default defineCloudflareConfig({});
