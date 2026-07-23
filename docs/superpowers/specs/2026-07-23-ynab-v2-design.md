# n8n-nodes-ynab 1.0.0 — YNAB node v2 design

Date: 2026-07-23
Status: Approved

## Goal

Ship a breaking-change release (npm 0.1.6 → 1.0.0) that brings the YNAB node in
line with current n8n community-node best practices. The headline change: list
operations return **one output item per record** instead of a single item with a
nested array. Existing workflows keep working by pinning to node version 1 via
n8n's `VersionedNodeType` mechanism; new workflows get version 2.

## Background / verified references

- n8n docs moved to `https://docs.n8n.io/connect/create-nodes/` (append `.md`
  for raw markdown). Old `integrations/creating-nodes` URLs 404.
- Canonical programmatic execute() pattern: per-item try/catch, build fresh
  `returnData`, `this.helpers.returnJsonArray(...)` wrapped in
  `this.helpers.constructExecutionMetaData(..., { itemData: { item: i } })` so
  every item carries `pairedItem` (now lint-enforced by
  `@n8n/eslint-plugin-community-nodes`).
- Full versioning pattern (used by Mattermost, and by n8n-nodes-shortio):
  thin entry class extending `VersionedNodeType`, base description with
  `defaultVersion: 2`, `v1/` and `v2/` directories with version classes that
  merge the base description. Icon must live ONLY in the base description.
- Official tooling is now `@n8n/node-cli` (`n8n-node build/dev/lint/release`),
  ESLint 9 flat config re-exported from `@n8n/node-cli/eslint`, provenance
  publishing via GitHub Actions (mandatory for verification since 2026-05-01).
- Verified-node constraints: zero runtime `dependencies`, peerDependencies
  exactly `{"n8n-workflow": "*"}`, credential test required, no lifecycle
  scripts.

## Bugs found in the current code (all fixed in v2; first one also in v1)

1. **Issue #1 (valid): milliunit float error.** `amount * 1000` produces
   non-integers for values like `-128.14` (`-128140.00000000001`); YNAB rejects
   with 400 "amount is not an integer". Fix: `Math.round(amount * 1000)` in a
   shared `toMilliunits()` helper. Applies to: create/update transaction,
   create/update scheduled transaction, subtransactions, batch create JSON,
   create account balance.
2. Nested output on 9+ operations (accounts list, categories list, payees list,
   payee locations list + by-payee, months list, transactions list/by-category/
   by-payee/by-month, scheduled transactions list). Some return the raw array,
   others the whole `data` wrapper.
3. `Delete Scheduled Transaction` appears in the UI but has no handler (silent
   no-op). The scheduledTransactions block instead contains unreachable
   copy-pasted `updateTransaction`/`deleteTransaction` handlers.
4. Unreachable duplicated `getLocationByPayee` handlers inside the months and
   transactions resource blocks.
5. `continueOnFail` pushes error items onto the array being iterated →
   runaway loop on failure.
6. `if (amount)` guards drop `amount === 0` on create/update.
7. Leftover starter-template code: resource default `'project'` (not a real
   option), Project ID / List Projects fields with `routing` blocks in
   TransactionsDescription.
8. Input items are mutated (`item.json = response...`) and returned via
   deprecated `prepareOutputData`.
9. Import casing mismatches (`AccountsDescription` vs `accountsDescription.ts`
   on disk) — builds on macOS, breaks on case-sensitive filesystems.
10. `getNodeParameter('resource'/'operation', 0)` uses index 0 instead of the
    item index (minor; resource/operation are not per-item expressions here).

## 1. Versioning structure

```
nodes/Ynab/
├── Ynab.node.ts            <- thin wrapper: extends VersionedNodeType,
│                              base description, defaultVersion: 2,
│                              versions {1: YnabV1, 2: YnabV2}
├── Ynab.node.json          <- unchanged codex metadata
├── ynabLogo.svg            <- referenced only from base description
├── oldVersionNotice.ts     <- `type: 'notice'` banner shown only in v1
├── GenericFunctions.ts     <- shared: apiRequest, toMilliunits, getBudgetId,
│                              loadOptions loaders (accounts/categories/payees)
├── v1/
│   ├── YnabV1.node.ts      <- frozen current implementation + notice
│   └── Descriptions/       <- current description files, moved verbatim
└── v2/
    ├── YnabV2.node.ts      <- new implementation
    └── Descriptions/       <- new description files
```

- v1 is byte-for-byte today's behavior EXCEPT the `Math.round` milliunit fix
  (issue #1), which is a safe bug fix pinned workflows should get.
- v1 keeps its exact parameter/operation values so saved workflows load
  unchanged.
- package.json continues to register only `dist/nodes/Ynab/Ynab.node.js` plus
  the trigger.
- Trigger node stays version 1, no wrapper.

## 2. The v2 node

**Output shape.** Every operation builds a fresh `returnData:
INodeExecutionData[]`; list responses pass the record array to
`returnJsonArray` so each record becomes its own item; single-record
operations return one item. All items get `pairedItem` via
`constructExecutionMetaData`. No input mutation; return `[returnData]`.

**Resources/operations (v2 naming per UX guidelines).** Resources singular:
Budget, Account, Category, Payee, Payee Location, Month, Transaction,
Scheduled Transaction. List ops become "Get Many" (value `getMany`); operation
`action` in sentence case. Existing capabilities carry over 1:1, plus
`Delete Scheduled Transaction` actually implemented. Delete operations return
the deleted record returned by the YNAB API.

**Return All / Limit.** All Get Many ops get the canonical `returnAll`
(boolean, default false) + `limit` (number, default 100, `minValue: 1`,
hidden when returnAll) pair. YNAB doesn't paginate, so Limit slices
client-side after fetch.

**ID pickers.** Account/Category/Payee ID inputs become "Name or ID"
`options` fields with `loadOptionsMethod` loaders (shared with the trigger via
GenericFunctions), keeping expression support per the standard tooltip.
Plain-string ID fields remain for records with no list endpoint worth loading
(transaction ID, scheduled transaction ID, location ID).

**Fixes.** All bugs listed above; `amount` uses explicit undefined/null checks
so 0 is sent; canonical continueOnFail pattern; catch blocks wrap errors in
`NodeApiError` (HTTP) / `NodeOperationError` (validation) with `itemIndex`;
resource default becomes `budget`.

**Modernization.** `usableAsTool: true`; `NodeConnectionTypes` enum; luxon
removed (date handling = validate + slice ISO strings; YNAB wants
`yyyy-MM-dd` / first-of-month); subtitle kept.

**Credential.** Add `ICredentialTestRequest` (GET
`https://api.ynab.com/v1/budgets/{budgetId}` or `/user`) to
YnabApi.credentials.ts. Budget ID stays in the credential (out of scope to
move; orthogonal to this release).

## 3. Trigger hardening (no version bump)

Review-and-fix pass on YnabTrigger without changing output shape:
- First-poll flood: with empty static data every historical transaction fires
  as "added". Seed state on first poll (emit nothing in non-manual mode, or
  follow n8n poll-trigger convention for manual testing).
- Ring-buffer trim (1000 → last 500) can make old transactions look "new"
  again → duplicate "added" events.
- `transactionUpdated` fires for any not-new record in the delta, including
  the poll that first sees an old record after buffer trim.
- Verify `last_knowledge_of_server` is not shared/clobbered across event types
  and that account/category balance snapshots behave on first run.
- Error handling: keep manual-throw / production-log behavior.

## 4. Tooling migration (own commit)

- `@n8n/node-cli` devDependency; scripts → `n8n-node build/dev/lint/release`,
  `prepublishOnly: n8n-node prerelease`; drop gulp + gulpfile.
- ESLint 9 flat config: `eslint.config.mjs` re-exporting
  `@n8n/node-cli/eslint`; remove `.eslintrc.js`, `.eslintrc.prepublish.js`,
  `eslint-plugin-n8n-nodes-base`.
- package.json: `dependencies` emptied (luxon removed), peerDependencies
  exactly `{"n8n-workflow": "*"}`, `n8n.strict: true`.
- Add `.github/workflows/publish.yml` from the current n8n-nodes-starter
  (npm provenance; requires npm Trusted Publisher setup by the maintainer).
- Fix file naming/casing to convention and matching imports.
- README: new docs links, v1→v2 breaking-change migration section, updated
  typos section stays accurate.

## 5. Verification plan

- `npm run build` (tsc) and lint clean after every phase.
- Extensive review before finishing: pr-review-toolkit code-reviewer,
  silent-failure-hunter, and comment-analyzer over the full diff; fix findings.
- Manual smoke instructions documented in README (n8n-node dev) — actual live
  YNAB API testing is left to the maintainer before publish; publishing is NOT
  automated in this work.

## Out of scope

- Moving Budget ID from credential to node parameter / multi-budget support.
- Webhook-style triggering (YNAB has no webhooks).
- npm publish / GitHub release (maintainer does this).
