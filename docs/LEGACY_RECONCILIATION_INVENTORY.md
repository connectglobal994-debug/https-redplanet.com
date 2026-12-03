# RED PLANET Legacy Reconciliation Inventory

**Working branch:** `integration/red-planet-legacy-unification`  
**Base:** `integration/red-planet-platform-reconciled`  
**Legacy source:** `red-planet-upgrade`  
**Status:** Inventory started; no legacy application files merged or overwritten yet.

## Purpose

Continue the original Red Planet website as one unified platform. Preserve the legacy branch and the upgraded application branch. Reuse legacy content, design, assets and working behaviour where appropriate, while keeping the upgraded Next.js application as the application foundation.

## Branch protection and starting point

A dedicated integration branch was created from `integration/red-planet-platform-reconciled`. The original `red-planet-upgrade`, `main`, and the upgraded source branches were not modified by this operation.

## Git comparison

A GitHub compare of `integration/red-planet-platform-reconciled...red-planet-upgrade` reports:
- Status: diverged
- Legacy branch: 12 commits ahead of the comparison base
- Legacy branch: 242 commits behind the comparison base
- Seven changed paths reported in this comparison

This is a branch-level comparison, not proof that every old feature is missing. File content and application behaviour must be inspected before migration decisions.

## Legacy paths requiring review

| Legacy path | Comparison status | Planned treatment |
|---|---|---|
| `CRYPTO-BOT-REVIEW.md` | Added on legacy branch | Preserve as a reference; keep bot execution separate from website |
| `PLATFORM-ROADMAP.md` | Added on legacy branch | Reconcile with the current master roadmap; retain historical decisions |
| `home.html` | Modified | Compare content, links and form behaviour with current routes |
| `index.html` | Modified | Extract useful content, identity and sections into the Next.js homepage; avoid competing root routes |
| `recovered-style-css-script.js` | Added | Inspect recovered behaviour and selectively port safe, still-used functionality |
| `script.js` | Modified | Compare event handlers, navigation and forms; port only behaviour that remains needed |
| `style.css` | Modified | Map design tokens/components and preserve distinctive legacy styling without conflicting global CSS |

## Known preservation rules

1. Keep the original legacy branch unchanged as a recoverable source.
2. Keep the upgraded application as the foundation for shared routing, authentication, APIs and data.
3. Do not blindly copy old HTML, CSS or JavaScript over Next.js routes or shared application files.
4. Do not move secrets, credentials, obsolete endpoints or insecure client-side admin logic.
5. Preserve original media/assets and content where licensing and provenance are clear.
6. Connect forms and workflows to real authenticated APIs; do not leave success messages on placeholder handlers.
7. Keep trading and broker execution isolated from the public website.
8. No production deployment or database migration is part of this reconciliation branch setup.

## Next inspection sequence

1. Read the full legacy versions of the seven changed paths and their current equivalents.
2. Inventory all legacy-only files and media assets, not just changed files.
3. Map each legacy feature to a current Next.js route, API route, database table or missing implementation.
4. Classify each item as preserve unchanged, port, adapt, replace, archive, or reject for security/obsolescence.
5. Implement one feature group at a time on this branch and run lint, typecheck, build and relevant tests.
6. Review a pull request before any production promotion.

## Current completion state

- [x] Dedicated integration branch created from the reconciled upgraded application.
- [x] Git comparison recorded.
- [ ] Full legacy file and asset inventory.
- [ ] Feature-to-route/API/database mapping.
- [ ] Selective migration and tests.
- [ ] Review and approval before deployment.
