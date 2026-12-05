# RED PLANET legacy website source backup

Backup date: 2026-12-05
Source repository: connectglobal994-debug/https-redplanet.com
Source branch: nextjs-portal-migration
Backup branch: feat/red-planet-main-platform-consolidation

## What is preserved

This archive contains byte-for-byte Git blob copies of the legacy public website directory and root-level HTML pages as they existed on the source branch.

- `public/` is copied to `archive/legacy-red-planet-site/2026-12-05/public/`.
- Root-level `.html` pages are copied to `archive/legacy-red-planet-site/2026-12-05/root/`.
- Media files in `public/audio/` and `public/covers/` are included as Git blob copies.
- The separate TV-specific source archive remains in `archive/legacy-red-planet-tv/2026-12-05/`.

## Safety

These are copies. No source files, routes, media objects, database rows, Storage buckets, environment variables, or provider settings are deleted or changed by this backup.

This is a source-code and tracked-asset backup only. Supabase database and Storage backups must be handled separately and verified before any production cutover.

## Migration rule

Do not remove an original route or public asset until all links and dependencies have been mapped, the replacement route has passed build and functional tests, and a rollback path is available. Shared CSS, JavaScript and Supabase configuration files remain in the active source while other legacy workspaces still depend on them.
