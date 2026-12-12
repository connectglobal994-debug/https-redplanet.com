# RED PLANET Production deployment approval

This is a dedicated release-control change for the Vercel Production branch `nextjs-portal-migration`. It does not merge application changes or deploy the website.

## GitHub Production environment

The repository owner has configured the environment named `Production` with:

- Required reviewer: `connectglobal994-debug`.
- Prevent self-review: off, to support the current single-owner team.
- Wait timer: 15 minutes.
- Administrator bypass: off.
- Allowed deployment branch: `nextjs-portal-migration`.
- Environment secrets: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID`.

The environment approval is the release authorization point. The verification job deliberately has no Vercel secrets. Only after its tests, lint, TypeScript and build checks succeed does the deploy job enter the protected `Production` environment. GitHub waits for the configured reviewer and timer before the deploy job can start and read the environment secrets.

## Production Git auto-deploy

The `vercel.json` change sets:

```json
{
  "git": {
    "deploymentEnabled": {
      "nextjs-portal-migration": false
    }
  }
}
```

This tells Vercel not to create automatic Git deployments for pushes to the Production branch. Preview branch deployments remain available.

## Workflow

`.github/workflows/production-deploy.yml` is manual-dispatch only and has a hard branch guard for `nextjs-portal-migration`.

The workflow has two separate jobs:

1. `verify` checks out the production branch and runs `npm ci`, `npm test`, `npm run lint`, `npm run typecheck` and `npm run build`. It has no Vercel credentials.
2. `deploy` depends on verification, references the `Production` environment, and only then receives the three Vercel environment secrets. It links the runner to the project using a temporary `.vercel/project.json`, pulls Production settings, builds and deploys the prebuilt output.

The manual input `release_note` is written to the GitHub Actions run summary.

## Activation dependency

GitHub's manual `workflow_dispatch` requires the workflow to exist on the repository's default branch. The protected branch also needs the workflow file so a run selected on `nextjs-portal-migration` uses the same guarded workflow. The existing full-platform migration PR #4 currently carries `nextjs-portal-migration` into default branch `main`, but PR #4 is still a draft. Do not treat manual dispatch as available until the workflow is present on both branches and the GitHub Actions UI exposes it.

This dedicated PR targets `nextjs-portal-migration` only. Do not merge it directly to Production until its CI passes and the owner has reviewed the diff. The PR is not itself a deployment.

## Limits of this gate

The protected GitHub environment prevents this workflow from using its Vercel deployment secrets without approval. The Vercel project currently has one Vercel team member (Owner), and Vercel SSO protection is enabled for non-custom deployment URLs. This does not prevent the Owner from independently creating another Vercel token, using the Vercel dashboard/CLI, or using an existing deploy hook or other deployment credential. Keep Vercel team membership restricted to trusted people and audit/revoke unused tokens and deploy hooks. Do not embed a shared passcode in source code; a source-code password is extractable and does not block platform-level deployments.

No production deployment is started by this pull request.
