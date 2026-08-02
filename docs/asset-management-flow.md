# Managed Asset Flow

The application uses one deployment-level Volcengine Asset Group. The group is
created manually and configured through server-only environment variables.

## Required Configuration

```env
VOLCENGINE_ACCESS_KEY_ID=
VOLCENGINE_SECRET_ACCESS_KEY=
VOLCENGINE_ASSET_GROUP_ID=
VOLCENGINE_PROJECT_NAME=default
VOLCENGINE_ASSET_HOST=ark.cn-beijing.volcengineapi.com
VOLCENGINE_ASSET_REGION=cn-beijing
```

`VOLCENGINE_PROJECT_NAME` must match the configured Asset Group and the project
used by the Seedance generation API key.

## Upload Flow

1. The user uploads an authorized image, video, or audio file from `/assets`.
2. The browser obtains a short-lived, user-scoped upload token from
   `POST /api/assets/upload` and sends the file directly to public Vercel Blob.
   The file does not pass through a Vercel Function, so uploads can use the
   documented 15–50 MB media limits without hitting the 4.5 MB function-body
   limit.
3. `POST /api/assets` verifies the stored Blob metadata, creates a local
   `Processing` asset record, and starts `registerManagedAssetWorkflow`.
4. The Workflow calls Volcengine `CreateAsset`, stores the remote asset ID, and
   polls `GetAsset` until the asset is `Active` or `Failed`. Connection failures
   that prove `CreateAsset` was not sent, and explicit rate limits, retry up to
   eight times with exponential backoff. The read-only `GetAsset` polling step
   also safely retries response timeouts and server errors.
5. The asset page also polls while visible, and the optional reconciliation
   endpoint remains available as a fallback for long-running remote processing.

The Volcengine HTTP client uses a 30-second connection timeout, 60-second
response timeouts, and a 120-second total request timeout. Asset API routes use
`maxDuration = 300`; Workflow step functions are generated with
`maxDuration: "max"`, which Vercel caps according to the project plan.

The blob is intentionally retained for previews and creation-history snapshots.

## Generation Flow

The generation studio can mix direct URLs with managed assets. The browser
submits a local managed-asset ID. The server verifies ownership and `Active`
status, then resolves the value to the Volcengine URI format:

```text
asset://<remote-asset-id>
```

Remote asset IDs are not exposed to the browser.

## Portable Background Reconciliation

The Workflow performs the primary reconciliation. The application also remains
recoverable if a remote asset takes longer than the Workflow polling window:
visible asset pages refresh processing records, and deployments can invoke:

```text
POST /api/internal/assets/reconcile
Authorization: Bearer <ASSET_RECONCILE_SECRET>
```

Any scheduler can call this endpoint, including Linux cron, Kubernetes CronJob,
GitHub Actions, cloud schedulers, or Vercel Cron.
