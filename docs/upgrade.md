# Upgrade the shared core safely

The canonical reusable code is the set of paths and SHA-256 digests in `CORE_RELEASE.json`: browser models/renderer, shared schemas, the ledger shell, and exactly two additional generic assets: `public/pulse.svg` and `public/dashboard-requests.js`. This does not include the rest of `public/` or authentication/storage adapters. The request helper remains disabled by its existing private runtime configuration. The surrounding adapters, private `profile/`, hosting identity, database, policy, snapshots, workspace and schedules are outside that update boundary.

For an existing private deployment, download and review a new pristine release in a different directory. Run its tests and `npm run check:release`. Then run the updater from the pristine release:

```sh
node scripts/sync-core.mjs --target /absolute/path/to/private-deployment
```

The default is a dry run. It verifies every source digest, rejects symlinks/path traversal and checks the target against its previous release manifest. If no previous manifest exists, adoption is allowed only when every current core file is already identical. A locally modified core file blocks the update; merge it deliberately and revalidate instead of forcing replacement. Newly shared assets that already exist in a deployment may be adopted only if their bytes exactly match the reviewed release; different local bytes block the update. No force flag is provided.

After reviewing the dry run and backing up the private deployment, apply the exact same release:

```sh
node scripts/sync-core.mjs --target /absolute/path/to/private-deployment --apply
```

Only canonical core files and the release manifest are written. No database operation, import, policy write, dependency installation or publication is performed. Test the private profile and adapters against the updated core, compare saved revisions and financial reconciliation, inspect desktop/mobile views, and privately publish using the supported Sites flow. Changes outside the core, schema migrations and dependencies need their own review; do not copy the entire new template over a personalized deployment.

A failed update may leave some core files replaced; the prior files are copied to a private local backup directory reported by the updater before any replacement. Restore from that backup before retrying. Never upload that backup to the public repository. A scheduled data refresh must not apply code updates automatically.

## Wire an existing private build to upstream

This is **versioned vendoring**, not a runtime download or `main` dependency. The private build serves only the reviewed files recorded in the release manifest. There is no automatic updater. Maintaining a pin and a build-time check makes those files an explicit upstream dependency rather than an independently edited copy.

After reviewing a specific published Git commit and its full file manifest:

1. Obtain that exact commit in a clean source directory; verify the remote and `git rev-parse HEAD`. Do not execute code from an unreviewed commit. Compute the SHA-256 of `CORE_RELEASE.json` and compare it with the review receipt.
2. Run `sync-core.mjs --target PRIVATE_DIRECTORY --expected-manifest-sha REVIEWED_SHA256` for a dry run, then the same command with `--apply`. Existing matching files can adopt the manifest without a behavior change.
3. Copy the reviewed generic `scripts/core-release.mjs` and `scripts/verify-core-pin.mjs` into the private build. Add a **private** `CORE_UPSTREAM.json` with `schemaVersion: 1`, `repository` (reviewed GitHub URL without credentials), `commit` (full 40-character reviewed commit), `version` and `manifestSha256`. This record contains no financial data and must not be generated from a floating branch.
4. Chain `node scripts/verify-core-pin.mjs` before the private build command. It verifies the pinned manifest, every core file and the exact core path set. A changed or extra core file fails the build; configuration in `profile/` remains independent.
5. Run that private instance's compatibility, classification, window, receipt/override and reconciliation tests. Compare effective metrics with the currently deployed version. With no intended behavior change, source/policy/workspace revisions, digests and derived output must match. Privately publish through the supported Sites source helper only after those checks, and verify the existing URL and anonymous denial.

Updates repeat this explicit procedure with a newly reviewed commit. Never fetch or execute latest code inside a request handler or a scheduled refresh. A private instance may keep application-specific adapters and preferences while sharing exactly the same versioned canonical core.

The shell dependency test requires every loaded script, stylesheet, icon and other resource to appear in the shared manifest or the explicit private adapter allowlist. `/finance-profile.js` is the sole intentional private shell adapter. Data APIs remain outside the shared asset boundary.

## Core 0.2.0 wire change

This release uses native schema 1.1, optional generic recurring costs, explicit manual balance inclusion and configured unclassified categories. It removes required household and provider-specific fields. Review [data-contract.md](data-contract.md) before adoption. Existing instances must keep their stored wire contract through private validation and presentation adapters, or perform a separately authorized migration with full roundtrip and model parity checks. The updater changes code only; it cannot infer private asset selections or rewrite a weekly writer contract.

## Core 0.3.0 setup inventory and tax defaults

This release adds optional inventory/tax evidence to native schema 1.1. The new template writer requires a reconciled source inventory and exposes read-only `verify_finance_setup`; legacy private writers/contracts remain outside the core update and are not silently migrated. New empty profiles opt into configurable income-tax exclusion; the core applies it only when that profile opts in. Do not copy the template profile over an existing private profile. Verify exact source, policy, workspace and derived-output parity for an upgrade that only adopts the new core.

## Core 0.4.0 presentation and evidence repair

This release adds the `documented` manual status, taxonomy-derived families for empty mappings, independent metric availability, explicit proposal comparison scopes and a pure setup verifier. Native wire version remains 1.1. Existing private profiles, approved decisions and legacy writer contracts remain outside the updater.

For an instance bootstrapped from template 0.3.0, review the generic adapter diff as a separate change: `lib/finance-effective-summary.ts`, `lib/finance-setup-verification.ts`, `lib/finance-refresh-contract.ts`, and the `verify_finance_setup` description/handler in `app/mcp/route.ts`. These enable the expanded verification and template contract 4; they are not copied by `sync-core`. Preserve custom authentication/storage adapters, hosting identity and private contracts. Review data evidence separately: changing an undated documented balance's status or adding proposal comparison scope requires an explicit evidence-based source/policy update with optimistic concurrency and readback. Never infer that a core update changed stored data.

## Template 0.4.1 same-collection corrections

The core native schema adds optional correction provenance; its wire version remains 1.1. This release does not change dashboard arithmetic or rendering. The explicit correction option belongs to the generic writer adapters, outside `sync-core`: review/adopt `lib/finance-snapshot-schema.ts`, `lib/finance-snapshot-corrections.ts` (new), `lib/finance-snapshots.ts`, `lib/finance-refresh-contract.ts`, and the `write_finance_snapshot` description/input schema in `app/mcp/route.ts`. Template contract becomes 5. Preserve existing private authentication/storage adaptations. No database migration or persistent credential is needed. Older private writer contracts are not automatically changed. Run `scripts/test-corrections-local.mjs --allow-local-synthetic-writes` only against a fresh, empty localhost database. The script checks exact dates, provenance/digests, stale conflicts, idempotency, immutable history, restoration, and policy/workspace preservation.

## Core/template 0.5.0 broad portfolio hierarchy

The core now aggregates recognized subclasses into genuine broad families and validates hierarchy quality, amounts, percentages and targets. Optional policy taxonomy `familyId` and justified `families` definitions support extra groups. Empty profiles no longer duplicate each subclass in the outer ring. Explicit profile mappings and all stored decisions remain unchanged. Unknown generic targets display as —. Adopt the normal pinned core update; separately review `lib/finance-refresh-contract.ts` for template contract 6 and the revised setup/tax guidance. No data migration or automatic reclassification is performed. Generic composition now includes all evidenced positive assets, including selected manual residences. Preserve an existing deliberate investment-only scope explicitly in its private profile (`compositionScope` and `compositionTargetScope` set to `investments_and_cash`) before adoption. New policy target provenance declares its real compositionScope; incompatible or absent target scope hides comparisons without rewriting weights. Test two equity and two credit subclasses, legitimate singletons, unknowns, included home versus explicit exclusion and target-scope reconciliation; inspect both rings on desktop/mobile. Preserve private writer contracts and adapters.

## Core/template 0.5.1 signed credit balances

Fixes all-assets composition omitting positive credit/loan balances. These evidenced overpayments/receivables now enter once as clearly labeled receivable assets; negative debts stay separate. No source/policy migration, target reweighting, contract or wire-version change. Explicit investment-only scope is unchanged. The verifier now honors explicit custom/legacy family assignments while detecting a child placed under the wrong resolved parent; sibling coalescing applies only to inferred defaults.

## Core/template 0.5.2 independent target comparison and tax-question deduplication

A saved explicit target scope now drives its own Actual vs. Target projection, even when Composition uses another scope. Composition retains all assets and hides incompatible target columns; the separate comparison uses its own denominator for rows, percentages, dollar amounts and tooltips. No stored weight, residence target, source or policy value changes. Missing/invalid scope remains unresolved. Saved tax-purpose questions covering the same source key suppress generated duplicates; unrelated questions and tax uncertainty remain. Adopt core normally and review the refresh-contract wording/template version separately; contract 6 and wire 1.1 are unchanged.

## Core/template 0.5.3 conservative tax-purpose matching

Tightens only clarification deduplication: canonical tax-type IDs retain their intent, while legacy free text must directly ask tax type/purpose or offer tax-purpose alternatives. Merely mentioning a tax alongside “or”, “type” or “kind” is insufficient. Unrelated date, duplicate, receipt and refund-destination questions preserve the generated unresolved tax-purpose question, whether open or resolved. No schema, data, policy, target or portfolio comparison changes. Apply the normal pinned core update; contract 6 and wire 1.1 remain unchanged.

## Core/template 0.5.4 conditional clarification navigation

The To clarify tab is shown only when the unfiltered effective ledger contains open clarification rows. A filtered empty result retains the tab; a stale or newly resolved clarification route returns to Spending without adding a history entry. No policy, stored record, arithmetic, wire or contract change. Apply the normal pinned core update.

## Core/template 0.5.5 guarded available cash and budget integrity

Adds an optional generic, owner-evidenced account cash-field reconciliation rule. Disabled unless explicitly configured with independently verified account identity and cash semantics; never count buying power or margin. It derives account/holding presentation only when complete, equally dated source balances reconcile, retains raw source and flags ambiguous evidence instead of guessing. The linked account display, net worth and portfolio composition use one derived model; holding-specific classifications require matching source names rather than blindly reusing an ID. No migration or automatic personal cash/classification rules. Template contract 7 adds stable taxonomy and detailed budget integrity review before and after source refresh; diagnostics do not block a valid data-only refresh or require category-only plans to be split. Adopt the pinned core normally and separately review the generic contract adapter; preserve owner policies and raw source.
