# Operations

## Environments

| Part | Where | Deployed by |
| --- | --- | --- |
| Web | Vercel, root directory `web` | Vercel Git integration on push |
| API | Cloud Run service `qrshift-api`, `europe-west3` | `deploy-api` job on push to `main` |
| Database | Neon project `qrshift`, `aws-eu-central-1` | Migrations in `deploy-api` before the deploy |

## One-time setup

Region for both: Frankfurt (`europe-west3` on GCP, `aws-eu-central-1` on Neon). The Firebase project is the GCP project; billing must be enabled.

1. **Neon:** create project `qrshift` in `aws-eu-central-1`. Copy the **direct** (non-pooled) connection string and change `sslmode=require` to `sslmode=verify-full`. Both verify the server certificate today, but `pg` warns that `require` will mean less in its next major version.
2. **Migrate once by hand** to prove the URL works:
   ```bash
   DATABASE_URL='<neon url>' npm run db:migrate -w api
   ```
3. **GCP:**
   ```bash
   PROJECT_ID=<firebase project id>
   REGION=europe-west3
   gcloud config set project $PROJECT_ID
   PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')
   gcloud services enable run.googleapis.com artifactregistry.googleapis.com iamcredentials.googleapis.com secretmanager.googleapis.com
   gcloud artifacts repositories create qrshift --repository-format=docker --location=$REGION
   # Keep the 3 newest images so storage stays inside the 0.5 GB free tier.
   printf '%s' '[{"name":"keep-3","action":{"type":"Keep"},"mostRecentVersions":{"keepCount":3}},{"name":"delete-rest","action":{"type":"Delete"},"condition":{"tagState":"ANY"}}]' > /tmp/ar-cleanup.json
   gcloud artifacts repositories set-cleanup-policies qrshift --location=$REGION --policy=/tmp/ar-cleanup.json --no-dry-run
   printf '%s' '<neon url>' | gcloud secrets create database-url --data-file=-
   gcloud secrets add-iam-policy-binding database-url \
     --member="serviceAccount:$PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
     --role=roles/secretmanager.secretAccessor
   gcloud iam service-accounts create github-deployer
   SA=github-deployer@$PROJECT_ID.iam.gserviceaccount.com
   for role in roles/run.admin roles/artifactregistry.writer roles/iam.serviceAccountUser; do
     gcloud projects add-iam-policy-binding $PROJECT_ID --member="serviceAccount:$SA" --role=$role
   done
   gcloud iam workload-identity-pools create github --location=global
   gcloud iam workload-identity-pools providers create-oidc github-repo \
     --location=global --workload-identity-pool=github \
     --issuer-uri=https://token.actions.githubusercontent.com \
     --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
     --attribute-condition="assertion.repository=='alexh0810/qr-shift' && assertion.ref=='refs/heads/main'"
   gcloud iam service-accounts add-iam-policy-binding $SA --role=roles/iam.workloadIdentityUser \
     --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/alexh0810/qr-shift"
   ```
4. **Budget alert:** Cloud Console → Billing → Budgets & alerts → $1, alerts at 50/90/100%.
5. **GitHub settings** (as `alexh0810`):
   ```bash
   gh variable set GCP_PROJECT_ID --body "$PROJECT_ID"
   gh variable set GCP_REGION --body "$REGION"
   gh variable set GCP_SERVICE_ACCOUNT --body "$SA"
   gh variable set GCP_WIF_PROVIDER --body "projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/providers/github-repo"
   gh secret set DATABASE_URL   # paste the Neon URL
   ```

## Local development

```bash
npm install
gcloud auth application-default login   # once: credentials for the Firebase Admin SDK
APP_ORIGIN=http://localhost:3000 FIREBASE_PROJECT_ID=qr-shift-f2063 DATABASE_URL=<url> npm run dev -w api   # api on :8080
npm run dev               # web on :3000, forwards /api/* to :8080
```
Tests need no database: they run migrations on in-memory PGlite.

## Migrations

1. Change `api/src/db/schema.ts`.
2. `npm run db:generate -w api -- --name <short_name>` and commit `api/drizzle/`.
3. Merged to `main` → `deploy-api` runs `db:migrate` against Neon, then deploys.

Migration `0001_qr_modes` is additive (new `qr_mode` column defaults to `printed`, two nullable columns), so the previous revision keeps working if a deploy step fails.

At most one migration per PR. If two branches both add one, rebase the second and regenerate.

**Migrations must be backward compatible with the revision that is still serving.** They run before the new code deploys, and if any later step fails (image build, deploy, smoke test), the old revision keeps running against the new schema. So expand, then contract:

- Add tables, add nullable columns, or add columns with defaults in one PR.
- Remove or rename a column only in a later PR, after no deployed code reads it.
- Never change a column's type in place; add a new column, backfill, switch the code, then drop the old one.

## Deploy pipeline

`verify` (lint, typecheck, unit tests, build, Playwright end-to-end tests) → `deploy-api`:

1. Migrate Neon (`db:migrate`).
2. Authenticate to GCP with Workload Identity Federation (no stored keys).
3. Build `api/Dockerfile` and push to Artifact Registry `qrshift`.
4. Deploy a **candidate revision with no traffic**, tagged `candidate` (`--max-instances 3`, `DATABASE_URL` from Secret Manager; `FIREBASE_PROJECT_ID` and `APP_ORIGIN` as env vars).
5. Smoke-test the candidate's tagged URL: `GET /api/health`, plus the origin check (a clock request with a forged `Origin` must get 403; one with `APP_ORIGIN` must pass the check and reach the route, which answers 400 for the unknown store). The job fails at the start if the `APP_ORIGIN` variable is empty.
6. Only if it passes: move 100% of traffic to it (`update-traffic --to-latest`).

Order matters for any PR that changes a response shape: the web app must deploy before the API. Vercel finishes about 2 minutes after merge and `deploy-api` about 8, so the order holds; tabs opened before the merge keep the old client until reloaded.

A failed smoke test fails the job and leaves the previous revision serving. On the very first deploy the service does not exist yet, so the revision is created with traffic (Cloud Run rejects `--no-traffic` for a new service); the smoke test then checks the live URL.

## Secrets and configuration

| Name | Kind | Used by |
| --- | --- | --- |
| `DATABASE_URL` | GitHub secret | `db:migrate` in CI |
| `database-url` | Secret Manager | Cloud Run runtime env `DATABASE_URL` |
| `APP_ORIGIN` | GitHub variable, passed to Cloud Run env | Site origin for the CSRF check; set with `gh variable set APP_ORIGIN --body "https://<domain>"`. The deploy fails if it is empty and the API refuses to start without it |
| `FIREBASE_PROJECT_ID` | Cloud Run env (set in `deploy-api`) | Firebase Admin SDK project; the runtime service account needs `roles/firebaseauth.admin` and `identitytoolkit.googleapis.com` enabled |
| `API_ORIGIN` | Vercel env var | `web/next.config.mjs` rewrite of `/api/*` to Cloud Run; required in production and previews, defaults to `http://127.0.0.1:8080` locally |
| `GCP_PROJECT_ID`, `GCP_REGION`, `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT` | GitHub variables | `deploy-api` |

Rotate the database password: update it in Neon, then `printf '%s' '<url>' | gcloud secrets versions add database-url --data-file=-`, `gh secret set DATABASE_URL`, and redeploy.

## Firebase Authentication setup

1. **Console:** Firebase console → Authentication → Sign-in method → enable Email/Password and Google. Under Settings → Authorized domains, add the Vercel production domain.
2. **Enable the API and grant the runtime service account access** (once):
   ```bash
   gcloud services enable identitytoolkit.googleapis.com
   gcloud projects add-iam-policy-binding $PROJECT_ID \
     --member="serviceAccount:$PROJECT_NUMBER-compute@developer.gserviceaccount.com" \
     --role=roles/firebaseauth.admin
   ```
3. **Vercel:** set `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID` and `NEXT_PUBLIC_FIREBASE_APP_ID` from the Firebase web app config (public values), then redeploy.

The API reads `FIREBASE_PROJECT_ID` (set by `deploy-api`) and authenticates to Firebase with the Cloud Run service account; there are no key files.

## Assign owner

Makes one email owner of every store; safe to re-run, and upgrades an existing manager row to owner. Run it after the `store_members` migration is deployed.

```bash
cd api
export OWNER_EMAIL='<email>'
read -rs DATABASE_URL && export DATABASE_URL
npm run assign-owner
```

It prints how many stores the email now owns. Stores created later are not covered; re-run it.

## Seed demo stores

Turns the owner's stores still named "Demo Payroll Store" (oldest first, up to four) into Kallio Coffee Bar, Harbor Bakery, Northside Grocery and Ruoholahti Bistro. Each gets its own staff, two weeks of rotating shifts in `STORE_TIMEZONE` (default `Europe/Helsinki`) and people on shift now. The store id, QR token, QR settings and members stay; its employees, clock events, corrections and closed pay periods are replaced. Without `--apply` it only prints the plan. Shifts started this morning stay open, so run it shortly before a demo.

```bash
cd api
export OWNER_EMAIL='<email>'
read -rs DATABASE_URL && export DATABASE_URL
npm run seed-demo-stores
npm run seed-demo-stores -- --apply
```

## QR modes

Owners manage this in `/admin`: open a store (Manage roster), choose Display QR, copy the display link to the tablet, and press Use my current location while standing in the store (the radius is editable). Reset display link cuts the old tablet link; Reissue QR (display mode only) invalidates every outstanding display QR and clock ticket immediately; printed QR codes are not affected. Both ask for confirmation. The printed-mode QR is the existing scan QR preview/download in the same console. Underneath, display mode is enabled per store through the owner QR settings endpoints (`/api/admin/stores/:storeId/qr-mode`, `qr/reissue`, `display-key/reset`). The SQL below is the break-glass path if those are unavailable; run it on Neon (replace `<store id>`). Secrets are 256-bit random values. The API generates them as base64url (43 characters); the SQL below uses 32 bytes from `gen_random_bytes` (pgcrypto), hex-encoded to 64 characters. The server treats both as opaque strings, so mixing them is fine.

```sql
create extension if not exists pgcrypto;

update stores
set qr_mode = 'display',
    qr_secret = coalesce(qr_secret, encode(gen_random_bytes(32), 'hex')),
    display_key = coalesce(display_key, encode(gen_random_bytes(32), 'hex'))
where id = '<store id>'
returning id, display_key;
```

Open `https://qr-shift-six.vercel.app/display/<store id>#<display_key>` on the store tablet. Treat that link like a password.

- Back to printed mode: `update stores set qr_mode = 'printed', display_key = null where id = '<store id>';` (the printed `/scan/<qr_token>` QR works again immediately).
- Reissue the QR (invalidates every outstanding display QR and ticket; printed codes are unaffected): `update stores set qr_secret = encode(gen_random_bytes(32), 'hex') where id = '<store id>';`
- Reset the display link: the same statement for `display_key`, then open the new link.

Tablet setup: set the screen to never sleep and keep the display tab in the foreground (a background tab or locked screen stops refreshing; the page reloads the QR as soon as the tab is visible again). It re-fetches the QR at every 30 s window and keeps retrying if the connection drops.

## Rollback

```bash
gcloud run revisions list --service qrshift-api --region europe-west3
gcloud run services update-traffic qrshift-api --region europe-west3 --to-revisions <previous-revision>=100
```
Migrations are forward-only; a rollback that needs schema changes is a new migration.

## Firestore import

Removed in phase 3. The import script and the Firestore code last exist at tag `phase-2` (`git checkout phase-2`); the data in Firestore is untouched but unused.

## Health check

`curl https://<service-url>/api/health` → `{"status":"ok"}` means the API is up and can query Neon.

## Dependency audit

Checked 2026-12-06 with `npm audit --omit=dev`. Non-breaking fixes are applied (21 advisories before, 13 after). Remaining advisories:

| Package | Severity | Why it stays |
| --- | --- | --- |
| `next` | critical | Fix needs Next.js 16 (a major upgrade); 14.2.35 is the latest 14.x. Not reachable: no `middleware.ts`, no `next/image`, no `next/script`, no Server Actions, no `app/api` route handlers, no Pages Router, no CSP nonces. Hosted on Vercel, not self-hosted. Still in use and not assessed individually: App Router React Server Components (the advisories about RSC denial of service and cache poisoning) and the `/api/*` rewrite in `web/next.config.mjs`, whose destination host comes from the `API_ORIGIN` env var and only the path is request-controlled. |
| `postcss` (nested in `next`) | high | Fix needs the same Next.js 16 upgrade. Build-time only: it processes the repo's own CSS, and no untrusted CSS or source maps reach it. |
| `firebase`, `@firebase/firestore`, `@firebase/firestore-compat`, `@grpc/grpc-js` (web) | high | `npm audit` offers only a downgrade to `firebase@9.14.0`, so the fix needs a major `firebase` release that moves off `@grpc/grpc-js` 1.9.x. Not reachable: the web app imports only `firebase/app` and `firebase/auth`; Firestore and gRPC are never imported. |
| `firebase-admin`, `@google-cloud/firestore`, `@google-cloud/storage`, `google-gax`, `retry-request`, `teeny-request`, `uuid` (api) | moderate | Fix needs `firebase-admin` 14 (a major upgrade). Not reachable: the API imports only `firebase-admin/app` and `firebase-admin/auth` to verify ID tokens and manage session cookies; Firestore and Storage are never imported. |

Re-run before any release; a major upgrade of Next.js is the main open item.
