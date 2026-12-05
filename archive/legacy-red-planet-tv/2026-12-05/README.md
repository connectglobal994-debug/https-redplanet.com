# Legacy RED PLANET TV backup

Backup date: 2026-12-05
Source repository: connectglobal994-debug/https-redplanet.com
Source branch: nextjs-portal-migration
Backup branch: feat/red-planet-main-platform-consolidation

## Preserved files

| Original path | Backup path | Purpose |
|---|---|---|
| `tv.html` | `root-tv.html` | Older root-level TV page source |
| `public/tv.html` | `public-tv.html` | Legacy public TV page currently addressable as `/tv.html` |
| `public/admin-tv.html` | `public-admin-tv.html` | Legacy TV editorial desk currently addressable as `/admin-tv.html` |

These are copies, not deletions. The original files remain in place on this branch for now. Shared dependencies such as `public/style.css` and `public/supabase-config.js` are deliberately not moved because other legacy workspaces use them.

## Retirement rule

Do not remove the original public files until the replacement TV public experience and authenticated newsroom/admin workflow have passed end-to-end tests. Then remove only the obsolete public copies, add explicit redirects where appropriate, and retain this archive permanently for reference.

## Important distinction

The upgraded Next.js TV route is `app/tv/page.tsx`, backed by `app/api/tv/route.ts`. The old HTML files are not the upgraded TV application. The archive is a source-code backup only; it does not back up Supabase Storage objects, database rows, video files, provider configuration or secrets. Those require separate verified backup procedures.
