# RED PLANET production deployment approval

## What this changes

The production branch for the linked Vercel project is `nextjs-portal-migration`. Vercel's Git setting in `vercel.json` is configured to skip automatic deployment for that branch. Preview deployments from other branches remain enabled.

Production deployment is moved to the GitHub Actions workflow:

`.github/workflows/production-deploy.yml`

The workflow can be manually started only against `nextjs-portal-migration`. It references the GitHub Actions environment named `production`. GitHub will apply that environment's protection rules before the job starts and before it can read the environment secrets.

The workflow runs automated tests, lint, TypeScript checks and a build before invoking Vercel CLI to create the Production deployment.

## Required one-time GitHub setup

A repository owner must configure the environment because the connected GitHub integration does not expose repository environment or ruleset write operations.

1. Open the repository on GitHub: `Settings → Environments`.
2. Create an environment named exactly `production`.
3. Add the repository owner as a **Required reviewer**. In the current single-owner setup, leave **Prevent self-review** disabled so the owner can approve a workflow they initiated. If a second trusted reviewer is added later, consider enabling it.
4. Under deployment branches, restrict the environment to the production branch `nextjs-portal-migration`.
5. Save and verify the environment protection rules before adding any credentials.
6. Add these environment secrets to the `production` environment only:
   - `VERCEL_TOKEN`
   - `VERCEL_ORG_ID`
   - `VERCEL_PROJECT_ID`

Do not put these deployment credentials in general repository secrets. GitHub makes environment secrets available to this job only after the environment protection rules are approved.

## Required one-time GitHub branch protection

Open `Settings → Rules → Rulesets → New branch ruleset` and target `nextjs-portal-migration`:

- Require a pull request before merging.
- Require the `Red Planet CI` status checks.
- Block force pushes and branch deletion.
- Restrict who can update the production branch to the repository owner.
- Require an approving review as well when a second trusted reviewer is available. A sole owner cannot approve their own pull request; the protected `production` environment remains the explicit owner-approval point in a single-owner setup.
- Do not permit routine bypass by other contributors.

The current repository inspection found no repository rulesets and all listed branches reported `protected: false`. Do not treat this gate as fully enforced until the owner creates and verifies the branch ruleset and `production` environment. The workflow file must also be present on the repository's default branch before it can be manually dispatched.

## Important distinction about the supplied passcode

A password embedded in source code or a client-side deployment form is not a secure deployment control. It can be extracted from source, logs or built assets, and it cannot stop a Vercel owner or API token from deploying directly.

Vercel Password Protection controls who can view a deployed site; it does not control who can create a deployment. RED PLANET has not enabled Vercel Password Protection with the supplied passcode, because that could lock visitors out without preventing deployments.

The supported approval control is the protected GitHub environment plus restricted Vercel deployment access. The supplied passcode is intentionally not committed to this repository, a workflow, an environment file, or logs.

## Verification before relying on this gate

- Confirm `git.deploymentEnabled.nextjs-portal-migration=false` is active for this project's Vercel Git integration after the commit reaches the production branch.
- Confirm a manual workflow run pauses at the `production` environment approval step.
- Confirm the three Vercel credentials are available only as environment secrets.
- Approve one deliberate test deployment and verify the deployment ID, Production domain and runtime.
- Confirm a non-approved workflow run cannot access the Vercel credentials.

Until the GitHub environment and branch ruleset are configured, this is a prepared deployment-approval workflow, not a fully enforced owner-only deployment lock.
