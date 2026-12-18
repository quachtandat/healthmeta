# HealMata – Component & Duplicate Logic Audit

**Audit date:** 2026-12-18  
**Branch:** `refactor/code-quality`  
**Scope:** 136 TypeScript / TSX source files under `src/`. This pass inspected screen/component boundaries, top-level helper declarations, repeated display formatting, and repeated static content. It is a source review, not a substitute for runtime UI or device testing.

## Changes completed in this pass

### UI extraction
- `src/app/(app)/medications.tsx`
  - Extracted `MedicationScheduleCard`.
  - Extracted `MedicationConflictDialog`.
  - Extracted `MedicationScheduleForm`, including its field/date/time input presentation.
  - The screen now composes feature components and retains navigation, controller callbacks, and existing feature-level shared primitives.
- `src/app/(app)/health-reports.tsx`
  - Extracted `ReportScoreCard`.
  - Extracted `ReportTrendChart`.
  - Removed the corresponding component-owned styles from the route screen.

### Duplicate logic consolidated
- Report date and number formatting previously existed independently in the report screen and HTML export service. Both now use `features/health-reports/utils/reportFormatting.ts`.
- 12-hour display formatting previously existed in medication schedule entry and medication amendment screens. Both now use `features/medication-log/utils/medicationTime.ts`.
- The two Help routes repeated the same three topic labels and descriptions. Their content now comes from `features/support/helpTopics.ts`; each route retains its own layout, navigation, and icon presentation.

## Existing shared components checked

- `AppCard`, `AppAction`, `AppInfoRow`, `AppConfirmDialog`, `AppScreenHeader`, `AppProfileStrip`, and `LineIcon` are the shared primitives to prefer.
- Medication-specific `MedicationAction` and `MedicationInfoRow` are thin feature adapters over `AppAction` and `AppInfoRow`; they are not duplicate implementations and should remain only where they improve feature-level readability.
- The Help routes have different shell/navigation layouts, so only their repeated content data was shared; their layout components were not forced into one component.

## Similar-looking logic intentionally kept separate

- Authentication error-message functions cover different backend error codes and user actions (login, registration, verification, profile/session). They should not be merged into a single generic mapper until their code coverage and translations are explicitly reconciled.
- Date formatting in health records and medication input has different locale/input contracts; the existing shared `utils/dateFormat.ts` is not interchangeable with the report-specific locale formatter.
- Medication time parsing differs between schedule entry and amendment input. Only the identical 12-hour display formatter was shared; parser behavior was kept local to avoid changing accepted input.
- Family permission UI and storage logic cannot be treated as duplicate frontend-only components because authorization must ultimately be enforced by the backend contract.

## Remaining architecture work

| Area | Finding | Next action |
|---|---|---|
| Health screen | `src/app/(app)/health.tsx` remains the largest route screen (about 54 KB). | Extract check-in form, measurement form, and entry/detail cards into feature components. |
| Family screen | `src/app/(app)/family.tsx` remains a large route with invite/permission branches. | Split by invite, connection, and permission panels while preserving route state. |
| Health reports | Route is smaller after extraction (about 40 KB) but still owns report preview/detail/source-table JSX. | Extract report sections and source snapshot table. |
| Medication log | Several screens share `MedicationScreenUI`; verify each screen uses those primitives consistently. | Audit detail/history/review sheet composition. |
| Authentication | Session restoration is delegated to `sessionService`, while profile resolution still partly exists in `authStore`. | Review profile-service boundary before moving logic. |
| Shared components | A few legacy or feature-level components may overlap in intent. | Confirm actual imports and visual contracts before deleting or replacing any component. |

## Validation still required

- GitHub Actions TypeScript check, Android bundle, and native config checks must pass on the latest branch head.
- No emulator/physical-device visual regression test was run during this source-only refactor.
- Test medication create/edit/stop, offline queue sync, conflict dialog actions, report preview/export, and both Help routes.
- PR #14 remains Draft and must not be merged as part of this work.
