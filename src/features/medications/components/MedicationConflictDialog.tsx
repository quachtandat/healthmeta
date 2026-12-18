import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../../theme';
import type { MedicationSchedule } from '../medicationApi';

type Props = {
  schedule: MedicationSchedule | null;
  isStopping: boolean;
  draftName: string;
  onResolveStop: () => void;
  onContinueWithLatest: () => void;
  onReplaceWithLatest: () => void;
};

export function MedicationConflictDialog({ schedule, isStopping, draftName, onResolveStop, onContinueWithLatest, onReplaceWithLatest }: Props) {
  return (
    <Modal transparent visible={!!schedule} animationType="fade" onRequestClose={() => undefined}>
      <View style={styles.modalLayer}>
        <View style={styles.dialog}>
          <View style={styles.dialogGrip} />
          <Text style={styles.dialogTag}>HM-POP-11 · XUNG ĐỘT PHIÊN BẢN</Text>
          <Text style={styles.dialogTitle}>{isStopping ? 'Lịch đã thay đổi trước khi dừng' : 'Lịch đã được thay đổi'}</Text>
          <Text style={styles.dialogNote}>{isStopping ? 'Không có lệnh dừng nào được áp dụng. Hãy kiểm tra trạng thái mới nhất trước khi tiếp tục.' : 'Bản hiện tại trên hệ thống khác với bản bạn đang sửa. Không có thay đổi nào bị ghi đè.'}</Text>
          <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Phiên bản hiện tại</Text><Text style={styles.dialogValue}>v{schedule?.version ?? '—'}</Text></View>
          <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Trạng thái</Text><Text style={styles.dialogValue}>{schedule?.status === 'ACTIVE' ? 'Đang hiệu lực' : 'Đã dừng'}</Text></View>
          {isStopping || schedule?.status !== 'ACTIVE' ? (
            <Pressable onPress={onResolveStop} style={styles.dialogConfirm}><Text style={styles.dialogConfirmText}>Tải trạng thái hiện tại</Text></Pressable>
          ) : (
            <>
              <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Tên thuốc trên hệ thống</Text><Text style={styles.dialogValue}>{schedule?.medication_name ?? '—'}</Text></View>
              <View style={styles.dialogRow}><Text style={styles.dialogLabel}>Tên thuốc đang nhập</Text><Text style={styles.dialogValue}>{draftName || '—'}</Text></View>
              <Pressable onPress={onContinueWithLatest} style={styles.dialogConfirm}><Text style={styles.dialogConfirmText}>Giữ nội dung đang nhập và dùng phiên bản mới</Text></Pressable>
              <Pressable onPress={onReplaceWithLatest} style={styles.dialogCancel}><Text style={styles.dialogCancelText}>Tải bản hiện tại, bỏ nội dung đang nhập</Text></Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalLayer: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#183C355C' },
  dialog: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 28, maxHeight: '82%' },
  dialogGrip: { width: 40, height: 4, borderRadius: 3, backgroundColor: '#DFE8E1', alignSelf: 'center', marginTop: -9, marginBottom: 18 },
  dialogTag: { fontSize: 12, color: '#496B58', fontFamily: 'LatoBold', letterSpacing: 0.6, marginBottom: 8 },
  dialogTitle: { fontSize: 21, lineHeight: 29, color: colors.textPrimary, fontFamily: 'LatoBold', marginBottom: 10 },
  dialogRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  dialogLabel: { flex: 1, fontSize: 14, color: colors.textMuted, fontFamily: 'LatoRegular' },
  dialogValue: { flex: 1.3, textAlign: 'right', fontSize: 14, color: colors.textPrimary, fontFamily: 'LatoBold' },
  dialogNote: { fontSize: 14, lineHeight: 22, color: colors.textMuted, marginTop: 13, marginBottom: 5, fontFamily: 'LatoRegular' },
  dialogConfirm: { minHeight: 48, backgroundColor: '#B34232', borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14, paddingVertical: 12 },
  dialogConfirmText: { fontSize: 16, lineHeight: 23, color: '#FFFFFF', fontFamily: 'LatoBold', textAlign: 'center' },
  dialogCancel: { minHeight: 48, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: 'transparent', borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 8, paddingHorizontal: 14, paddingVertical: 12 },
  dialogCancelText: { fontSize: 16, lineHeight: 23, color: '#285E4C', fontFamily: 'LatoBold', textAlign: 'center' },
});
