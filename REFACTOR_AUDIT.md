# HealMata – Shared Code Refactor Audit

Updated: 2026-12-11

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

Added `src/utils/dateFormat.ts` with `formatDateDisplay` for the identical ISO-date-to-display formatting previously duplicated in the Health and Medication Log screens. Date parsing, time formatting, prototype clocks, and platform-specific pickers remain local where their behavior differs.

## Remaining audit candidates

- `medications.tsx` still owns its date/time `MedicationField` and clock/calendar glyphs. These controls include screen-specific parsing and formatting behavior; consolidate only if another screen needs the same contract.
- `health.tsx` date/time pickers are platform-specific and have different interaction states. Keep the UI local; extract only pure logic when exact behavior is shared.
- Theme tokens exist, but several route screens still use literal colors and dimensions. Migrate semantic tokens incrementally so prototype-specific colors are not accidentally changed.
- Review the shared header patterns across main-app routes; keep their different header heights, safe-area offsets, and language-picker placements as explicit variants if consolidated.
- Keep flow-specific business rules in feature services/hooks; do not merge similar-looking handlers if their permission or persistence behavior differs.

## Validation status

- GitHub source files were re-fetched after changes; shared component imports, AppCard opening/closing tag counts, and remaining card-style references were checked. The interactive Health choice-card style was retained separately from static `AppCard` surfaces.
- Added `npm run typecheck` (`tsc --noEmit`) and `.github/workflows/quality.yml` to run the TypeScript check for pull requests targeting `main`.
- GitHub Actions checks passed on commit `aa4cb96`: `npm run typecheck` and `npx expo export --platform android`. The checks also surfaced and allowed correction of existing type issues: the missing `caregiver2` role in `AuthUser`, the incorrect `SafeAreaView` import in Help, and the unsupported `StyleSheet.absoluteFillObject` reference in Medication.
- No APK/EAS build, emulator, or physical-device test was run.
