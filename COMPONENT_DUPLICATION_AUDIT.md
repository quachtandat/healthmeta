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
  - Extracted `ReportScoreCard` and `ReportTrendChart`.
  - Extracted `ReportSourceSnapshot`, including the source summary and horizontally scrollable daily aggregation table.
  - The route now passes report data, language, expansion state, and navigation callbacks into the source component.
- `src/app/(app)/health.tsx`
  - Extracted `HealthEntryHistory` for the recent-record list, empty state, and show-more interaction.
  - Extracted `HealthCheckInQuestionCard` for question progress, answer options, and question navigation controls.
  - Extracted `HealthEntryDetailCard` for AI check-in and measurement detail presentation, with callbacks for history, amendment, and chart navigation.
- `src/app/(app)/family.tsx`
  - Extracted `AccessControls` (permission reduction/review and confirmation flow) into `features/family/components/AccessControls.tsx`.
  - Reused the existing `FamilyPermission`, `AppCard`, and `AppConfirmDialog` components; route retains navigation and persistence callbacks.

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
| Health screen | The route is now about 46.9 KB; history, AI question card, and entry detail card are extracted. | Measurement form/time-picker and edit/review panels remain in the route; extract only if it can be done without passing a large style object or moving workflow state into presentation code. |
| Family screen | The route is reduced from about 33.6 KB to about 24.4 KB after extracting access controls; invite/connection branches remain. | Split invite, connection, and permission panels while preserving route state. |
| Health reports | Route is now about 37.4 KB; score, trend, and source snapshot/table are separate components. | Preview/detail narrative sections remain composed in the route; review for a clean data/props boundary before further extraction. |
| Medication log | Several screens share `MedicationScreenUI`; verify each screen uses those primitives consistently. | Audit detail/history/review sheet composition. |
| Authentication | Session restoration is delegated to `sessionService`, while profile resolution still partly exists in `authStore`. | Review profile-service boundary before moving logic. |
| Shared components | A few legacy or feature-level components may overlap in intent. | Confirm actual imports and visual contracts before deleting or replacing any component. |

## Validation ownership and remaining work

- Source refactor pass completed for the scoped UI and duplicate-logic items above; the remaining extraction candidates are listed in the table and are not safe mechanical duplicates.
- The user will perform application testing. No emulator/physical-device visual regression testing is claimed in this pass.
- Please test medication create/edit/stop, offline queue sync, conflict dialog actions, report preview/export, health measurement/detail/edit flows, family invite/connection flows, and both Help routes.
- Backend Family Sharing API contract remains a blocker for secure server-backed family permissions; do not treat local Secure Storage permissions as authorization.
- PR #14 remains Draft and must not be merged as part of this work.
