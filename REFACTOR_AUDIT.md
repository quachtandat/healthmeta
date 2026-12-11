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

Added `src/components/AppCard.tsx` and extended it with `default`, `auth`, `elevated`, and `flat` presentation variants.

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

The variants preserve the different elevation and spacing behavior. Interactive `Pressable` cards remain interactive and are not replaced with a non-interactive wrapper.

## Remaining audit candidates

- `medications.tsx` still owns local `Action`, `Info`, and field controls. Compare their API and exact styles with `MedicationScreenUI` before consolidating; gradient and danger actions need explicit variants.
- `family.tsx` and `medications.tsx` have similar action/info-row behavior, but their spacing, typography, and button variants differ. A shared primitive can be introduced with explicit variants in a separate pass.
- `health.tsx` date/time controls are platform-specific and have different interaction states; share parsing/formatting logic only after checking behavior on Android and iOS.
- Theme tokens exist, but several route screens still use literal colors and dimensions. Migrate semantic tokens incrementally so prototype-specific colors are not accidentally changed.
- Keep flow-specific business rules in feature services/hooks; do not merge similar-looking handlers if their permission or persistence behavior differs.

## Validation status

- GitHub source files were re-fetched after changes; AppCard opening/closing tag counts, imports, and remaining card-style references were checked.
- Static source checks only; no local TypeScript build, Expo bundling, emulator, or device test was run in this pass.
- The repository had no test, lint, or typecheck script and no GitHub Actions workflow at the time of the initial audit.
