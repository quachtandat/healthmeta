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

Added `src/components/AppCard.tsx`.

Existing feature-level wrappers now delegate to it:
- `FamilyCard` in `FamilyFlowUI.tsx`.
- `MedicationCard` in `MedicationScreenUI.tsx`.
- `AuthCard` in `AuthFlowLayout.tsx` (using the auth elevation variant).

This centralizes the shared card surface while preserving feature-level APIs.

## Remaining audit candidates

These are candidates for a later controlled pass; they have not been bulk-replaced because their current variants need visual/behavior comparison first.

- Route-level card styles and action helpers remain in `family.tsx`, `medications.tsx`, `health.tsx`, `personal.tsx`, and `help.tsx`. Some share the same surface, while others have different spacing, elevation, or interaction behavior.
- `medications.tsx` still owns a local `Action`, `Info`, and field controls. Compare with `MedicationScreenUI` before consolidating.
- Health date/time controls are platform-specific and have different interaction states; share the parsing/formatting logic only after checking behavior on Android and iOS.
- Theme tokens exist, but several route screens still use literal colors and dimensions. Migrate semantic tokens incrementally so prototype-specific colors are not accidentally changed.
- Keep flow-specific business rules in feature services/hooks; do not merge similar-looking handlers if their permission or persistence behavior differs.

## Validation status

- GitHub source files were re-fetched after changes and component references/import paths were reviewed.
- No test, lint, or typecheck script and no GitHub Actions workflow were present in the repository at audit time.
- No local TypeScript build, Expo bundling, emulator, or device test was run in this pass.
