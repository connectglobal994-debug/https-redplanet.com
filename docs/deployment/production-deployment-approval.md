# RED PLANET Production deployment approval

This is a dedicated release-control change for the Vercel Production branch `nextjs-portal-migration`. It does not merge application changes or deploy the website by itself.

## GitHub Production environment

The repository owner has saved the environment named `Production` with:

- Required reviewer: `connectglobal994-debug`.
- Prevent self-review: off, to support the current single-owner team.
- Wait timer: 15 minutes.
- Administrator bypass: off.
- Allowed deployment branch: `nextjs-portal-migration`.
- Environment secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`.
- Required environment or repository variable: `VERCEL_CLI_VERSION`, set to an explicitly reviewed exact stable CLI version (for example, `major.minor.patch`, not `latest`). Until configured, the protected job fails closed.

The approval is the release authorization point. The verification job deliberately has no Vercel secrets. Only after tests, lint, TypeScript and the build succeed does the deploy job enter the protected `Production` environment. GitHub waits for the configured reviewer and timer before the deploy job can start and read environment secrets.

## Production Git auto-deploy

PR #52 and PR #53 add matching `vercel.json` files. Git deployment is temporarily disabled for:

- `nextjs-portal-migration` — the Production branch, until the protected workflow is active.
- `main` — the legacy default branch, because it does not yet contain the root Next.js application package.
- `security/production-dispatch-default-branch` — the workflow-only branch, to avoid an unnecessary Vercel build.

Other application feature branches remain eligible for Preview deployments. Restore main-branch Preview deployments after the full platform migration PR #4 puts the Next.js application on `main` and that branch passes its checks.

## Workflow

`.github/workflows/production-deploy.yml` is manual-dispatch only and has a hard branch guard for `nextjs-portal-migration`.

It has two jobs:

1. `verify` checks out the immutable dispatch commit (`github.sha`) and runs `npm ci`, `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. It has no Vercel credentials.
2. `deploy` depends on verification and references the protected `Production` environment. Only after approval and the wait timer can it access the three Vercel environment secrets. It checks out the same immutable dispatch commit as `verify`, even if the branch has advanced. Checkout and setup-node actions are pinned to verified upstream commit SHAs; the Vercel CLI version must be explicitly reviewed and pinned. The Vercel token is scoped to the configuration check, authenticated pull and deployment steps, rather than the entire job. It links the runner using a temporary `.vercel/project.json` and runs `vercel pull --yes --environment=production` to validate the token and project access.

### Safe first-run mode

The workflow requires a release note and has a boolean `dry_run` input that defaults to `true`.

- **dry_run = true:** Runs the approval gate, validates that the environment secrets are present, and uses `vercel pull` to test the Vercel token and project/environment access. It skips the Vercel build and deployment commands.
- **dry_run = false:** After the same approval gate, it builds with `vercel build --prod` and deploys with `vercel deploy --prebuilt --prod`.

Use the default `true` value for the first end-to-end approval test. Do not choose `false` unless an actual Production release has been explicitly approved.

The release note and run mode are recorded in the GitHub Actions summary. Secret values are not printed or copied into source code.

## Two-branch activation sequence

- **PR #52** targets `nextjs-portal-migration` and adds the guarded workflow, Production auto-deploy hold and this guide to the actual Production branch.
- **PR #53** targets default branch `main` and adds the identical workflow, matching `vercel.json` and guide so GitHub can expose `workflow_dispatch`.
- Both PRs must be reviewed and merged.
- After both are merged and `VERCEL_CLI_VERSION` is configured, open GitHub Actions, select `RED PLANET Production Deployment Approval`, choose ref `nextjs-portal-migration`, enter a release reason and keep `dry_run` set to `true`.
- The verification job runs first without deployment secrets. The protected deploy job should then pause until the required reviewer and 15-minute wait have passed. Approving the dry run must validate Vercel access without creating a deployment.

Do not treat the gate as fully active until a successful dry run confirms the approval pause, secret access and Vercel project access. Only then consider a separate explicitly authorized run with `dry_run = false`.

## Limits of this gate

The protected GitHub environment prevents this workflow from using its Vercel deployment secrets without approval. The Vercel team currently has one member with the Owner role, and SSO protection is enabled for non-custom deployment URLs. This does not prevent the Owner from independently creating another Vercel token, using the Vercel dashboard/CLI, or using an existing deploy hook or other deployment credential. Keep Vercel team membership restricted to trusted people and audit/revoke unused tokens and deploy hooks.

Do not embed a shared passcode in source code; a source-code password is extractable and does not block platform-level deployments. No secrets, tokens or passcodes are committed.

No Production deployment is started by either PR.
