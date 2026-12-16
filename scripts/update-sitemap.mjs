#!/usr/bin/env node
process.argv.push('--public');
await import('../frontend/sitemap.mjs');
