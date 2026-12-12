# RED PLANET Production deployment approval

This is a dedicated release-control change for the Vercel Production branch `nextjs-portal-migration`. It does not merge application changes or deploy the website.

## GitHub Production environment

The repository owner has saved the environment named `Production` with:

- Required reviewer: `connectglobal994-debug`.
- Prevent self-review: off, to support the current single-owner team.
- Wait timer: 15 minutes.
- Administrator bypass: off.
- Allowed deployment branch: `nextjs-portal-migration`.
- Environment secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`.

The approval is the release authorization point. The verification job deliberately has no Vercel secrets. Only after tests, lint, TypeScript and the build succeed does the deploy job enter the protected `Production` environment. GitHub waits for the configured reviewer and timer before the deploy job can start and read environment secrets.

## Production Git auto-deploy

PR #52 adds `git.deploymentEnabled.nextjs-portal-migration = false` to `vercel.json`. This tells Vercel to skip automatic Git deployments for pushes to the Production branch. Preview branch deployments remain available.

## Workflow

`.github/workflows/production-deploy.yml` is manual-dispatch only and has a hard branch guard for `nextjs-portal-migration`.

The workflow has two separate jobs:

1. `verify` checks out the Production branch and runs `npm ci`, `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. It has no Vercel credentials.
2. `deploy` depends on verification, references the `Production` environment, and only then receives the three Vercel environment secrets. It links the runner to the Vercel project using a temporary `.vercel/project.json`, pulls Production settings, builds and deploys the prebuilt output.

The manual input `release_note` is included in the GitHub Actions run summary.

## Two-branch activation sequence

- **PR #52** targets `nextjs-portal-migration`. It adds the Vercel automatic-deployment skip setting, the guarded workflow and this guide to the actual Production branch.
- **PR #53** targets the GitHub default branch `main`. It adds the same workflow and guide so GitHub can expose `workflow_dispatch`. The `main` Git deployment is temporarily disabled until the full-platform migration PR #4 replaces the legacy root with the Next.js application; restore main-branch Preview deployments after that migration is verified.
- Both PRs must be reviewed and merged. Then open GitHub Actions, select `RED PLANET Production Deployment Approval`, choose ref `nextjs-portal-migration`, enter a release reason and run the workflow.
- The GitHub `Production` environment should pause the deploy job until the required reviewer and 15-minute wait have passed. The verification job runs first without deployment secrets.

Do not treat the workflow as active until both PRs are merged and a non-deploying approval-gate test confirms that the deploy job pauses as expected. Never select or promote an unverified deployment.

## Limits of this gate

The protected GitHub environment prevents this workflow from using its Vercel deployment secrets without approval. The Vercel team currently has one member with the Owner role, and SSO protection is enabled for non-custom deployment URLs. This does not prevent the Owner from independently creating another Vercel token, using the Vercel dashboard/CLI, or using an existing deploy hook or other deployment credential. Keep Vercel team membership restricted to trusted people and audit/revoke unused tokens and deploy hooks.

Do not embed a shared passcode in source code; a source-code password is extractable and does not block platform-level deployments. No secrets, tokens or passcodes are committed.

No Production deployment is started by either PR.
