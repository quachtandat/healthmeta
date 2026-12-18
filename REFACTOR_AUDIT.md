# HealMata – Shared Code Refactor Audit

Updated: 2026-12-18

## Refactoring principle

Extract UI or logic only when behavior and presentation are genuinely shared. Keep flow-specific copy, validation, permission rules, data transformations, and exceptional modal actions in their owning feature. Shared components may expose variants so reuse does not flatten prototype differences.

## Reuse already present before this pass

- `AppBottomNavigation` is mounted once by `src/app/(app)/_layout.tsx`.
- `AppProfileStrip` is reused by the main app screens.
- `LineIcon` centralizes icon assets and tinting.
- `AuthFlowLayout`, `FlowHeader`, `LanguagePicker`, `AuthField`, and `AuthPrimaryButton` centralize authentication UI.
- `FamilyFlowUI` and `MedicationScreenUI` already provide feature-level UI primitives.
- `src/theme` already contains color, typography, spacing, radius, size, and shadow tokens.

## Changes applied in this pass

### Shared confirmation dialog

Added `src/components/AppConfirmDialog.tsx` with reusable:
- Modal/backdrop and sheet container.
- Eyebrow and title.
- Optional description and footer note.
- Detail rows via `AppDialogRow`.
- Primary/danger confirmation and cancel actions.
- Disabled action state and layout variants (`floating`, `edge`, `review`).

Migrated:
- Family: stop sharing, accept invitation, reduce-permission confirmation.
- Medication schedules: stop-schedule confirmation.
- Medication log: `MedicationReviewSheet` now delegates to the shared dialog.

The medication version-conflict dialog remains separate because it has conditional multi-choice actions, not the standard confirm/cancel contract.

### Shared card

Added `src/components/AppCard.tsx` and extended it with `default`, `auth`, `elevated`, `flat`, and `soft` presentation variants.

Existing feature-level wrappers delegate to it:
- `FamilyCard` in `FamilyFlowUI.tsx`.
- `MedicationCard` in `MedicationScreenUI.tsx`.
- `AuthCard` in `AuthFlowLayout.tsx` (using the auth elevation variant).

Migrated route-level static cards in:
- `src/app/(app)/family.tsx` (3 cards).
- `src/app/(app)/health.tsx` (15 cards).
- `src/app/(app)/medications.tsx` (5 cards; interactive schedule rows retain their `Pressable` surface style).
- `src/app/(app)/personal.tsx` (2 flat cards).
- `src/app/(app)/help.tsx` (1 elevated card).

The variants preserve the different elevation, shadow-offset, and spacing behavior. `soft` keeps the original zero-height shadow offset used by the Family, Health, and Medication route cards. Interactive `Pressable` cards remain interactive and are not replaced with a non-interactive wrapper.

### Shared action and information rows

Added `src/components/AppAction.tsx` with explicit `family` and `medication` style variants, plus `primary`, `secondary`, `ghost`, and `danger` action variants. Existing `FamilyAction` and `MedicationAction` wrappers now delegate to it. The medication schedule screen delegates its non-gradient actions to the same component; its gradient action remains local because it uses a screen-specific image asset.

Added `src/components/AppInfoRow.tsx` with `family` and `medication` presentation variants. `FamilyInfoRow`, `MedicationInfoRow`, and the medication schedule screen's local `Info` wrapper now delegate to it. The different typography, alignment, and value widths are retained.

### Shared date formatting

Added `src/utils/dateFormat.ts` with `formatDateDisplay` for the identical ISO-date-to-display formatting previously duplicated in the Health and Medication Log screens. Date parsing, time formatting, prototype clocks, and platform-specific pickers remain local where their behavior differs. Medication schedule input uses a distinct `MM/DD/YYYY` and `AM/PM` contract, so it is not forced into the `DD/MM/YYYY` display helper.

### Shared main-app headers

Added `src/components/AppScreenHeader.tsx` with explicit `standard`, `compact`, `home`, and `medicationLog` variants. Migrated the main-app route headers in Home, Health, Family, Medications, Medication Log, Personal, and Help. Each route keeps its original child controls, title, back action, help action, and language picker; only the common header shell and its dimensions/padding are centralized. The authentication `FlowHeader` remains separate because its logo/welcome-line layout and auth-specific language picker placement are a different pattern.

### Semantic theme tokens

Expanded `src/theme/colors.ts` with semantic aliases for the existing prototype palette (brand shades, heading/body/navigation text, card and field borders, icon colors, mint/success surfaces, dialog overlays, action colors, and shadow color). Adopted these tokens across the seven main-app routes, bottom navigation, profile strip, auth controls/screens, Family feature screens, Medication Log feature screens, and shared UI primitives (`AppAction`, `AppInfoRow`, `AppCard`, `AppConfirmDialog`). Values are aliases to the existing hex colors; this pass does not intentionally recolor the UI. Existing typography, spacing, radius, size, and shadow tokens remain available for gradual adoption where exact values match.

### Shared Family permission row

Extended `FamilyPermission` with an `owner` variant matching the trailing-checkbox layout used by the owner-side permission editor in `family.tsx`. The route now delegates the checkbox interaction and presentation to the feature component while preserving its trailing checkbox, dimensions, border, and text spacing.

## Remaining audit candidates

- `medications.tsx` still owns its date/time `MedicationField` and clock/calendar glyphs. The field has its own US-style date and AM/PM editing contract; keep it separate unless another feature adopts the exact same contract.
- `FamilyPermission` now covers both the recipient-side and owner-side checkbox rows. Other feature-specific status pills, timeline markers, and confirmation flows remain local where their state/interaction contract differs.
- `health.tsx` date/time pickers are platform-specific and have different interaction states. Keep the UI local; extract only pure logic when exact behavior is shared.
- `PrimaryButton` and `AuthPrimaryButton`/`AuthFlowControls` have different visual contracts (global component vs. auth gradient/field controls); do not merge them without a prototype comparison.
- Several one-off status pills, timeline markers, and feature-specific permission rows remain local because their states and layout differ. Continue extracting only when a second real use appears.
- Keep flow-specific business rules in feature services/hooks; do not merge similar-looking handlers if their permission or persistence behavior differs.

## Validation status

- GitHub source files were re-fetched after changes; AppCard and AppScreenHeader opening/closing tag counts, theme-token references, and imports were checked. The interactive Health choice-card style and medication schedule-row Pressable styles remain local and intact.
- Added `npm run typecheck` (`tsc --noEmit`) and `.github/workflows/quality.yml` to run the TypeScript check for pull requests targeting `main`.
- GitHub Actions checks passed on commit `aa4cb96`: `npm run typecheck` and `npx expo export --platform android`. The checks also surfaced and allowed correction of existing type issues: the missing `caregiver2` role in `AuthUser`, the incorrect `SafeAreaView` import in Help, and the unsupported `StyleSheet.absoluteFillObject` reference in Medication.
- No APK/EAS build, emulator, or physical-device test was run.


## Additional reuse refactor – 2026-12-18

### Shared health demo records and date arithmetic

Added `src/features/health/utils/healthDemoData.ts`.

- Health and AI-report screens now use the same 180-day sample-row generator.
- Both screens use the same UTC calendar-day offset helper.
- The two screens retain their own anchor dates (`2026-10-27` and `2026-10-28`) and map the shared records into their existing screen types.
- Existing sample IDs, answer values, time, source label, actor label, and record version behavior are retained.

**Prototype alignment completed:** Health and AI reports both read/write the `HEALMATA_HEALTH_<profile>` storage key. The initial app code used different sample anchors (`2026-10-27` and `2026-10-28`), which made the first screen to seed the shared records determine the date range seen by the other screen. The prototype sets the shared `H.demoDate` to `2026-10-28`; the Health screen anchor was aligned to that date so both flows now seed the same timeline.

### Shared family invitation permission resolver

Added `src/features/family/services/familyPermissions.ts`.

- Centralizes active-invitation validation and scope matching.
- Exposes separate permissions for health records, medication records, and medication schedules.
- Keeps read, write-on-behalf, and amend permissions distinct.
- Missing or malformed invite data returns no permissions.

Migrated permission checks in:
- `src/app/(app)/health.tsx`
- `src/app/(app)/health-reports.tsx`
- `src/app/(app)/medications.tsx`
- `src/app/(app)/medication-log.tsx`

The helper preserves the existing Vietnamese and English scope terms. It does not change the family invitation storage key or the invite creation flow.

### Validation for this refactor branch

- GitHub Actions TypeScript checks completed successfully after the shared health fixture and family permission changes.
- Latest observed successful check: commit `085c4b7` on `refactor/code-quality`.
- This validates TypeScript compilation only; UI behavior still requires the listed prototype regression checks.


### Shared stored-invitation reader

Updated `src/features/family/services/familyInviteStorage.ts` to expose `getStoredFamilyInvite()`, which returns only an invitation that exists in local storage. `getFamilyInvite()` retains the prototype default invitation for the family screen, while permission resolution uses the strict stored reader and therefore cannot accidentally grant access from the fallback sample. A stored invitation with a missing status is treated as pending (no access).

### Extended CI validation

The quality workflow retains all three checks from the earlier project pipeline:
- `npm run typecheck`
- `npx expo export --platform android`
- `npx expo prebuild --platform android --no-install`

The complete pipeline passed on `ae80e8e` after the shared-answer-generator cleanup and prototype-date alignment. The documentation-only follow-up is also covered by the same workflow.


- The strict stored-invitation reader also returns an empty scope list when a non-migration stored invitation has missing or malformed scopes. The one-time Flow 05 sample migration retains its explicit default sample scopes. This prevents a malformed stored invitation from inheriting broad prototype permissions.


### Shared health-entry storage key

Added `src/features/health/storageKeys.ts` and replaced the repeated `HEALMATA_HEALTH_<profile>` key construction in Health, AI Reports, and Family shared-profile preview. These screens now use the same key contract instead of maintaining separate string literals.


- The complete three-step pipeline passed on `55ff727`, which includes the shared storage-key cleanup. The current branch head adds documentation only.

## Flow 12 – AI health reports extraction (2026-12-18)

The first separation pass is in progress. The screen UI, labels, layout, navigation, report formulas, saved snapshot structure, and export content are intended to remain unchanged.

Added under `src/features/health-reports/`:
- `types/reportTypes.ts`: shared domain types for health entries, daily aggregates, saved report snapshots, and screen modes.
- `services/reportAnalytics.ts`: pure helpers for averages, daily grouping, and report aggregation. Existing prototype scoring and co-occurrence formulas were moved without intentional formula changes.
- `services/reportFactory.ts`: creates the saved report snapshot and its previous-period comparison while preserving the existing ID, timestamp, snapshot-copy, timezone, and medication-demo fields.
- `services/reportExport.ts`: HTML report template generation. The screen continues to own file creation, PDF printing, and sharing actions.
- `services/reportStorage.ts`: report storage keys and shared JSON read/write helpers. Malformed JSON still propagates to the screen's existing error handler; empty/missing values retain the previous empty-array fallback.

Migrated `src/app/(app)/health-reports.tsx` to these modules. This is not the final Flow 12 extraction: report validation/save orchestration, demo seeding, report status polling, and export file/share orchestration still remain in the route and are candidates for a later pass after CI and prototype regression review.

Validation for this incremental pass is pending the latest GitHub Actions run. No device/emulator regression is claimed.

### Flow 12 – report workflow extraction (second pass)

Added `services/reportWorkflow.ts`:
- Centralizes the supported report periods and the inclusive date-range validation used by the configuration screen.
- Extracts the existing simulated status transition from `processing` to `ready`; all other statuses and report fields remain unchanged.

Extended `services/reportFactory.ts`:
- Moves first-visit sample report creation (including the two existing sample IDs, fixed creation timestamp, period, timezone, source rows, and aggregate calculations) out of the route.

Updated `health-reports.tsx` to call these helpers. This pass does not alter the UI, copy, report schema, validation messages, report formulas, storage keys, or navigation. Device/emulator regression remains outstanding.

### Flow 12 – file creation and sharing extraction (third pass)

Added `services/reportFileService.ts` to own HTML/PDF file creation and native sharing. The route retains the loading state and localized success/error alerts. File names, document-directory handling, UTF-8 HTML writing, PDF generation/copy behavior, MIME types, and share-sheet titles are preserved. The route no longer imports the file-system, print, or sharing modules directly.

The complete Quality Check workflow passed on code commit `971d9eb` (TypeScript, Android bundle export, and Android native config). The following audit-only documentation commit does not change application code. No device-level file/share test is claimed.

### Flow 12 – report loading and first-visit initialization (fourth pass)

Added `services/reportLoadService.ts` and moved the route's asynchronous loading sequence into `loadHealthReportsData()`:

- Resolves shared-profile read permission before loading report or health data.
- Reads the existing health-entry collection, saved reports, and per-profile demo-seed marker.
- Retains the fixed `2026-10-28` sample anchor and the existing `AI-DEMO-MAI-*` health-entry identifiers.
- Preserves the one-time demo-seed marker and the existing initial report IDs `RPT-AI-2` and `RPT-AI-DEMO-30`.
- Preserves the existing behavior for shared profiles and does not introduce a fallback write when JSON parsing or storage access fails.
- Keeps React state updates, loading state, and localized error alerts in `health-reports.tsx`.

The route now delegates permission resolution, first-visit sample initialization, and persisted report loading to the service. GitHub Actions validation for this pass is pending. No emulator, physical-device, prototype screenshot, or file/share runtime regression is claimed.

## Cross-screen storage and business-logic pass – 2026-12-18

### Changes applied

- Added `features/health/services/healthEntryStorage.ts` to own health-entry and AI check-in draft persistence, normalization, prototype sample restoration, and shared-profile reads.
- Updated `health.tsx` to delegate health-entry loading and persistence. The route still owns permission state, React state updates, validation alerts, and navigation.
- Added `features/health/services/healthAnalytics.ts` for blood-pressure chart preparation and health check-in summary calculations. The route retains chart presentation and localized labels.
- Added `features/medication-log/services/medicationReceiptStorage.ts` for dose receipt reads/writes. Both Medication Log and Home now reuse this storage contract.
- Added `features/home/services/homeDashboardService.ts` to own schedule pagination, Vietnam-local date calculation, due-schedule filtering, and today's dose-status derivation. Home retains loading/error state and presentation.
- Added `features/settings/services/textScaleStorage.ts`; Personal no longer accesses SecureStore directly for text-scale preferences.
- Added `hasFamilyScope()` to the family permission service and reused it in the Family route, so localized scope matching has one implementation.
- Removed the unused SecureStore import from `medications.tsx`.

### Direct-storage audit

The following main-app routes no longer import or call SecureStore directly, and no longer parse/serialize persisted JSON in the route:
- `health.tsx`
- `family.tsx`
- `home.tsx`
- `medication-log.tsx`
- `medications.tsx`
- `personal.tsx`

Storage remains in feature services, where it belongs. Auth token storage, family invitation storage, and medication API idempotency storage remain in their existing service modules.

### Validation

- The Quality Check workflow passed on commit `8e312c24c022bfe1c8a9fbddc622fcf9161e7cee`, covering the cross-screen storage extraction and family scope reuse completed up to that commit.
- The complete Quality Check workflow passed on code commit `0c63a9f6b1209a26523bb058853f181c50c0b0d9`, covering TypeScript, Android bundle export, and Android native-config checks after the health analytics, Home dashboard, check-in question, shared storage, and Vietnam date/time extractions. The later audit update changes documentation only.
- No emulator, physical-device, or visual prototype regression test is claimed.

### Shared SecureStore adapter

Added `src/utils/secureStorage.ts` as the common adapter for string and JSON values:
- `readStoredValue`, `writeStoredValue`, and `deleteStoredValue` centralize the device storage API.
- `readStoredJson` preserves the missing/empty fallback contract and continues to throw on malformed JSON.
- `writeStoredJson` centralizes JSON serialization.

Health entries/drafts, medication receipts, family invitations, text-scale preferences, and AI-report JSON helpers now reuse this adapter. Feature services continue to own their domain-specific keys, types, migration rules, and fallback behavior.

### Health check-in question configuration

Added `features/health/services/healthCheckIn.ts` to keep the bilingual question definitions and answer-value mapping outside the Health route. The route continues to own answer state, draft persistence, navigation, and localized interaction alerts.

### Shared Vietnam date/time helpers

Added `src/utils/vietnamDateTime.ts` for the product timezone's current date and 24-hour time. Home dashboard and Medication Log now use the same date/time implementation instead of maintaining duplicate `Intl.DateTimeFormat` logic.

## Follow-up domain workflow extraction – 2026-12-18

### Health entry actions

- Added `features/health/services/healthEntryActions.ts` for measurement validation, measurement entry construction, AI check-in entry construction, and amendment history construction.
- `health.tsx` now maps validation error codes to localized alerts and retains screen state, navigation, and persistence orchestration.
- Kept the existing prototype date/time, localized labels, validation order, answer handling, and entry version/history semantics unchanged.

### Medication receipt workflow

- Added `features/medication-log/services/medicationReceiptService.ts` for creating receipt events and appending them to the correct schedule/day history.
- Medication Log now delegates both confirmation and amendment history updates to the same implementation.

### Health report persistence

- Added `features/health-reports/services/reportPersistenceService.ts` to create-and-save report snapshots and resolve/persist locally simulated processing reports.
- Health Reports retains form validation, localized alerts, busy state, selection state, and navigation; report creation/persistence is no longer duplicated in the route.

### Validation status

- These latest workflow extractions are committed to `refactor/code-quality`.
- GitHub Quality Check workflows have been triggered for the latest commits; final status must be confirmed before considering this pass validated.
- Device/emulator regression and visual prototype comparison remain outstanding.

## Shared storage and permission matcher follow-up – 2026-12-18

### Secure storage adapter adoption

Updated the medication API idempotency-key storage, pending medication-operation queue, and authentication token storage to use `src/utils/secureStorage.ts`.

- Existing storage keys and serialized values are unchanged.
- The pending-operation queue retains its tolerant malformed-JSON fallback.
- Authentication token storage retains its existing safe-error mapping and cleanup behavior.
- Medication idempotency keys retain the existing success/definitive-client-error deletion rules.

### Family permission scope matching

Removed the Family route's local alias dictionary and delegated bilingual scope matching directly to `hasFamilyScope()`. The same Vietnamese/English scope terms are checked; permission semantics and invitation data are unchanged.

### Validation

- The preceding complete Quality Check passed on `46df90c` (TypeScript, Android bundle export, Android native config).
- The current storage-adapter and Family matcher follow-up is committed to `refactor/code-quality`; the new Quality Check run is pending/in progress and must pass before this follow-up is considered validated.
- Device/emulator regression and visual prototype comparison remain outstanding.

## Full source review – 2026-12-18

### Review inventory and scope

The branch contains **131 TypeScript/TSX source files**:
- App routes/layouts: 25
- Feature modules: 81
- Shared components: 11
- i18n: 1
- Shared services: 2
- Theme: 8
- Utilities: 3

Reviewed the source tree and the main runtime paths across routing, Auth, API client, token/session storage, Health, AI Reports, Home, Medication Schedules, Medication Log, Family, Settings, shared components, i18n, theme, app configuration, package scripts, README, and CI workflow. This is a static source review; it is not a substitute for device testing or a line-by-line review of every asset/prototype document.

### Additional fixes made during the review

- Centralized the remaining direct SecureStore access in report demo seeding, the medication mock repository, and language preference persistence through `src/utils/secureStorage.ts`.
- Medication schedule date defaults now use the product's Vietnam timezone helper rather than the device's local timezone.
- Family invitation review and connection-permission screens now reuse `hasFamilyScope()` instead of maintaining separate scope matchers.
- Session-expiry and explicit auth cleanup now reset in-memory auth state even if local cleanup fails.
- Pending medication operations are discarded by account ID when clearing an account, instead of deleting every account's queue on the device.
- Health analytics now excludes `null` and missing answers before calculating averages; unanswered values are not treated as zero.
- Signup and password reset now share one password validator that measures UTF-8 bytes consistently with the backend's 8–72-byte rule.
- Removed a stale Medication Dose Detail date prop, an unused report-export import, an unused Medication Log mock-mode import, and an obsolete no-op idempotency cleanup call.

### Findings still requiring product/engineering decisions

**High priority**

1. **Offline medication queue is not connected to write operations.** `pendingOperations.ts` defines enqueue/sync behavior and Personal displays a pending queue, but no medication create/update/stop path calls `enqueuePendingOperation()`. The `PENDING_SYNC` catch in the schedule screen and `PendingOperationQueuedError` therefore do not currently form a working offline-write flow. Either wire the complete queue/idempotency/retry/conflict path and test it, or remove the unsupported UI/scaffolding and documentation claim.
2. **Google sign-in UI is inactive.** The Login screen's Google Pressable has no active `onPress`; its earlier implementation is commented out. A Google sign-in service and Auth Store social-login action exist, but the screen does not call them. Do not treat Google sign-in as implemented until the UI is wired and tested in a native development build.
3. **Family permissions are currently device-side prototype state.** Invitation scopes and receipt history are stored locally. These checks are suitable for prototype presentation only; a production backend must independently authorize every shared-profile read/write and must not trust client-side permission flags.

**Medium priority**

4. Auth session restoration exists in both `authStore.checkSession()` and `sessionService.restoreSession()`; the latter appears to be a legacy duplicate. Keep one authoritative restoration flow or document why both are required.
5. `authErrorMapper.ts` remains only a placeholder type. Error-to-message mapping is still implemented separately in several screens; consolidate only after agreeing on localized message ownership.
6. Health, AI Reports, Family, and Medication Schedules remain relatively large route components. Their main domain logic has been extracted, but UI state transitions and rendering are still co-located. Further extraction should be incremental and backed by visual regression checks.
7. The language provider supports Vietnamese and English, but several Auth and prototype screens still hard-code Vietnamese text. The language picker therefore does not translate every screen consistently.
8. The mock medication repository is not connected to the live API path (the mock-mode flag is false). Decide whether it remains an intentional development fixture or should be removed.

**Quality and release readiness**

9. `package.json` has no test or lint script. CI currently checks TypeScript, Android bundle export, and Android native config only; it does not run unit tests, lint, dependency review, or UI regression.
10. `npm ci` reported 11 dependency audit findings (6 moderate, 4 high, 1 critical). Run `npm audit` to inspect the affected dependency paths and apply reviewed, non-breaking upgrades; do not blindly use `npm audit fix --force`.
11. README font documentation names Be Vietnam Pro and Inter, while the app root currently loads local Lato font files. Update the documentation or the implementation so they agree.
12. No emulator/physical-device test or screenshot comparison against the approved prototype has been completed.

### Validation

- Code commit `b99f824d` passed TypeScript, Android bundle export, and Android native-config checks.
- Follow-up code commit `3be4235b` also passed all three Quality Check stages after removing obsolete no-op/import code.
- This audit-documentation update is on commit `60adc7c3`; its documentation-only CI run is still pending.
- PR #14 remains Draft and has not been merged.

