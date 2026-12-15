---
"pikku": patch
---

Pikku now uses Cloudflare's Agents SDK 0.36, which keeps track of unfinished heartbeats and background jobs in its task tables. The SDK moves those records over when an existing world first wakes after the update.
