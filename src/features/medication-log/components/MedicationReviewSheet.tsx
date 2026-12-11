import { AppConfirmDialog, AppDialogRow } from '../../../components/AppConfirmDialog';

export function MedicationReviewSheet({ visible, eyebrow = 'XEM LẠI TRƯỚC KHI TIẾP TỤC', title, rows, note, confirmLabel, backLabel, busy, onConfirm, onBack }: {
  visible: boolean; eyebrow?: string; title: string; rows: { label: string; value: string }[]; note: string;
  confirmLabel: string; backLabel: string; busy?: boolean; onConfirm: () => void; onBack: () => void;
}) {
  return (
    <AppConfirmDialog
      visible={visible}
      presentation="review"
      backdropDismiss
      eyebrow={eyebrow}
      title={title}
      footerNote={note}
      confirmLabel={confirmLabel}
      confirmDisabled={busy}
      onConfirm={onConfirm}
      cancelLabel={backLabel}
      onCancel={onBack}
    >
      {rows.map((row) => <AppDialogRow key={row.label} label={row.label} value={row.value} />)}
    </AppConfirmDialog>
  );
}
