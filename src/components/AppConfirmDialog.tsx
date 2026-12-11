import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

type AppConfirmDialogProps = {
  visible: boolean;
  eyebrow?: string;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  cancelLabel: string;
  onCancel: () => void;
  tone?: 'primary' | 'danger';
  onRequestClose?: () => void;
  confirmDisabled?: boolean;
  cancelDisabled?: boolean;
};

export function AppConfirmDialog({
  visible,
  eyebrow,
  title,
  description,
  children,
  confirmLabel,
  onConfirm,
  cancelLabel,
  onCancel,
  tone = 'primary',
  onRequestClose,
  confirmDisabled = false,
  cancelDisabled = false,
}: AppConfirmDialogProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onRequestClose ?? onCancel}>
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <View style={styles.handle} />
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={styles.title}>{title}</Text>
          {description ? <Text style={styles.description}>{description}</Text> : null}
          {children}
          <Pressable accessibilityRole="button" disabled={confirmDisabled} onPress={onConfirm} style={[styles.confirm, tone === 'danger' && styles.danger, confirmDisabled && styles.disabled]}>
            <Text style={styles.confirmText}>{confirmLabel}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={cancelDisabled} onPress={onCancel} style={[styles.cancel, cancelDisabled && styles.disabled]}>
            <Text style={styles.cancelText}>{cancelLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

export function AppDialogRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26, backgroundColor: '#183C3575' },
  dialog: { maxHeight: '88%', backgroundColor: '#FFFFFF', borderRadius: 26, padding: 20, borderWidth: 1, borderColor: '#EDF1ED' },
  handle: { width: 40, height: 5, borderRadius: 5, backgroundColor: '#DCE8E1', alignSelf: 'center', marginBottom: 20 },
  eyebrow: { color: '#496B58', fontSize: 12, letterSpacing: 1, fontFamily: 'LatoBold', marginBottom: 8, textTransform: 'uppercase' },
  title: { fontSize: 19, lineHeight: 27, color: '#334844', fontFamily: 'LatoBold', marginBottom: 12 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginBottom: 8 },
  row: { minHeight: 40, borderBottomWidth: 1, borderBottomColor: '#EFF3EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  rowLabel: { color: '#738781', fontSize: 12, fontFamily: 'LatoRegular', flex: 1 },
  rowValue: { color: '#334844', fontSize: 12, fontFamily: 'LatoBold', flex: 1.5, textAlign: 'right' },
  confirm: { minHeight: 48, backgroundColor: '#087B68', borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 14, paddingVertical: 12 },
  danger: { backgroundColor: '#B34232' },
  disabled: { opacity: 0.48 },
  confirmText: { fontSize: 16, lineHeight: 23, color: '#FFFFFF', fontFamily: 'LatoBold', textAlign: 'center' },
  cancel: { minHeight: 48, backgroundColor: '#EDF5EF', borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 8, paddingHorizontal: 14, paddingVertical: 12 },
  cancelText: { fontSize: 16, lineHeight: 23, color: '#285E4C', fontFamily: 'LatoBold', textAlign: 'center' },
});
