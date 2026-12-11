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
  presentation?: 'floating' | 'edge' | 'review';
  footerNote?: string;
  backdropDismiss?: boolean;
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
  presentation = 'floating',
  footerNote,
  backdropDismiss = false,
}: AppConfirmDialogProps) {
  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onRequestClose ?? onCancel}>
      <View style={[styles.overlay, presentation === 'edge' && styles.edgeOverlay, presentation === 'review' && styles.reviewOverlay]}>
        {backdropDismiss ? <Pressable accessibilityRole="button" accessibilityLabel={cancelLabel} onPress={onCancel} style={StyleSheet.absoluteFill} /> : null}
        <View style={[styles.dialog, presentation === 'edge' && styles.edgeDialog, presentation === 'review' && styles.reviewDialog]}>
          <View style={[styles.handle, presentation === 'edge' && styles.edgeHandle]} />
          {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text style={[styles.title, presentation === 'edge' && styles.edgeTitle]}>{title}</Text>
          {description ? <Text style={[styles.description, presentation === 'edge' && styles.edgeDescription]}>{description}</Text> : null}
          {children}
          {footerNote ? <Text style={styles.footerNote}>{footerNote}</Text> : null}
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
  edgeOverlay: { paddingHorizontal: 0, paddingBottom: 0, backgroundColor: '#183C355C' },
  reviewOverlay: { backgroundColor: 'rgba(24,60,53,0.36)' },
  edgeDialog: { maxHeight: '82%', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 28 },
  reviewDialog: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 22, shadowColor: '#17382E', shadowOffset: { width: 0, height: -6 }, shadowOpacity: 0.1, shadowRadius: 24, elevation: 12 },
  handle: { width: 40, height: 5, borderRadius: 5, backgroundColor: '#DCE8E1', alignSelf: 'center', marginBottom: 20 },
  edgeHandle: { height: 4, borderRadius: 3, backgroundColor: '#DFE8E1', marginTop: -9, marginBottom: 18 },
  eyebrow: { color: '#496B58', fontSize: 12, letterSpacing: 1, fontFamily: 'LatoBold', marginBottom: 8, textTransform: 'uppercase' },
  title: { fontSize: 19, lineHeight: 27, color: '#334844', fontFamily: 'LatoBold', marginBottom: 12 },
  edgeTitle: { fontSize: 21, lineHeight: 29, marginBottom: 10 },
  description: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, marginBottom: 8 },
  footerNote: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 13, marginBottom: 5 },
  edgeDescription: { fontSize: 14, lineHeight: 22, marginTop: 13, marginBottom: 5 },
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
