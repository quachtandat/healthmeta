import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { AppCard } from '../../../components/AppCard';
import { AppConfirmDialog, AppDialogRow } from '../../../components/AppConfirmDialog';
import { FamilyPermission } from './FamilyFlowUI';
import { colors } from '../../../theme';

function Permission({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <FamilyPermission label={label} value={value} onChange={onChange} variant="owner" />;
}

export function AccessControls({ scopes, en, recipient, onSave, onLeave, embedded = false, reduceScreen = false, onReduce, onCancel }: { scopes: string[]; en: boolean; recipient: boolean; onSave: (scopes: string[]) => void; onLeave: () => void; embedded?: boolean; reduceScreen?: boolean; onReduce?: () => void; onCancel?: () => void }) {
  const lower = scopes.map(x => x.toLocaleLowerCase());
  const [editing, setEditing] = useState(reduceScreen);
  const [review, setReview] = useState(false);
  const [confirmReduce, setConfirmReduce] = useState(false);
  const [schedule, setSchedule] = useState(lower.some(x => x.includes('medication schedules') || x === 'lịch thuốc'));
  const [medicine, setMedicine] = useState(lower.some(x => x.includes('medication records') || x === 'ghi nhận thuốc'));
  const [health, setHealth] = useState(lower.some(x => x.includes('health records') || x.includes('sức khỏe')));
  const [write, setWrite] = useState(lower.some(x => x.includes('on your behalf') || x.includes('nhập hộ')));
  const [edit, setEdit] = useState(lower.some(x => x.includes('amend') || x.includes('hiệu chỉnh')));
  const next = [schedule && (en ? 'Medication schedules' : 'Lịch thuốc'), medicine && (en ? 'Medication records' : 'Ghi nhận thuốc'), health && (en ? 'Health records' : 'Dữ liệu sức khỏe'), write && (en ? 'Can enter on your behalf' : 'Được phép nhập hộ'), edit && (en ? 'Can amend records' : 'Được phép hiệu chỉnh')].filter((x): x is string => Boolean(x));
  const wrap = (children: ReactNode) => embedded ? children : <AppCard variant="soft">{children}</AppCard>;

  // HM-SCR-17 / Flow 07: remove existing permissions, review the impact,
  // then explicitly apply the reduction.
  if (embedded) return wrap(recipient ? <>
    <Pressable accessibilityRole="button" style={styles.prototypeGhost}>
      <Text style={styles.prototypeGhostText}>{en ? 'Leave received access' : 'Rời quyền đang nhận'}</Text>
    </Pressable>
  </> : <>
    {!editing ? <>
      <Pressable accessibilityRole="button" onPress={onReduce} style={styles.prototypeSecondary}>
        <Text style={styles.prototypeSecondaryText}>{en ? 'Reduce permissions' : 'Điều chỉnh giảm quyền'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onLeave} style={styles.prototypeGhost}>
        <Text style={styles.prototypeGhostText}>{en ? 'Stop all sharing' : 'Ngừng toàn bộ chia sẻ'}</Text>
      </Pressable>
    </> : <>
      <AppCard variant="soft">
      <Text style={styles.cardTitle}>{en ? 'Keep which permissions?' : 'Giữ lại quyền nào?'}</Text>
      <Permission label={en ? 'Medication schedules' : 'Xem lịch thuốc'} value={schedule} onChange={value => { if (!value) setSchedule(false); }} />
      <Permission label={en ? 'Medication records' : 'Xem ghi nhận thuốc'} value={medicine} onChange={value => { if (!value) { setMedicine(false); if (!health) { setWrite(false); setEdit(false); } } }} />
      <Permission label={en ? 'Health records' : 'Xem sức khỏe'} value={health} onChange={value => { if (!value) { setHealth(false); if (!medicine) { setWrite(false); setEdit(false); } } }} />
      <Permission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={value => { if (!value) setWrite(false); }} />
      <Permission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={value => { if (!value) setEdit(false); }} />
      <Pressable style={styles.primary} onPress={() => {
        if (!schedule && !medicine && !health) { setWrite(false); setEdit(false); }
        setConfirmReduce(true);
      }}><Text style={styles.primaryText}>{en ? 'Review impact' : 'Xem lại tác động'}</Text></Pressable>
      </AppCard>
      <Text style={styles.muted}>{en ? 'You can only remove current permissionstyles. Adding access requires a new invitation and consent.' : 'Chỉ bỏ quyền đang có. Muốn thêm quyền cần lời mời/đồng ý mới.'}</Text>
    </>}
    <AppConfirmDialog
      visible={confirmReduce}
      eyebrow={en ? 'REVIEW BEFORE CONTINUING' : 'Xem lại trước khi tiếp tục'}
      title={en ? 'Confirm reduced access?' : 'Xác nhận giảm quyền?'}
      description={en ? 'Minh will lose the permissions you removed. The remaining permissions stay active.' : 'Minh sẽ mất các quyền được bỏ chọn; quyền còn lại tiếp tục có hiệu lực.'}
      confirmLabel={en ? 'Apply reduced access' : 'Áp dụng giảm quyền'}
      onConfirm={() => {
        onSave(next);
        setConfirmReduce(false);
        setEditing(false);
      }}
      cancelLabel={en ? 'Go back' : 'Quay lại'}
      onCancel={() => setConfirmReduce(false)}
      onRequestClose={() => setConfirmReduce(false)}
    >
      <AppDialogRow label={en ? 'Direction' : 'Chiều'} value={en ? 'Ngoc Mai → Minh' : 'Ngọc Mai → Minh'} />
      <AppDialogRow label={en ? 'Original data' : 'Dữ liệu gốc'} value={en ? 'Preserved' : 'Được giữ nguyên'} />
      <AppDialogRow label={en ? 'Offline devices' : 'Thiết bị offline'} value={en ? 'Update when reconnected' : 'Cập nhật khi kết nối lại'} />
    </AppConfirmDialog>
  </>);

  if (recipient) return wrap(<>
    <Text style={styles.cardTitle}>{en ? 'Connection access' : 'Quyền đang nhận'}</Text>
    <Text style={styles.muted}>{en ? 'You can leave this connection at any time.' : 'Bạn có thể rời kết nối này bất cứ lúc nào.'}</Text>
    <Pressable style={styles.secondary} onPress={onLeave}><Text style={styles.secondaryText}>{en ? 'Leave connection' : 'Rời kết nối'}</Text></Pressable>
  </>);
  if (!editing) return wrap(<>
    <Pressable style={styles.secondary} onPress={() => setEditing(true)}><Text style={styles.secondaryText}>{en ? 'Adjust permissions' : 'Điều chỉnh giảm quyền'}</Text></Pressable>
    <Pressable style={styles.danger} onPress={onLeave}><Text style={styles.dangerText}>{en ? 'Stop all sharing' : 'Ngừng toàn bộ chia sẻ'}</Text></Pressable>
  </>);
  return wrap(<>
    <Text style={styles.cardTitle}>{review ? (en ? 'Review reduced access' : 'Xem lại quyền đã giảm') : (en ? 'Choose reduced access' : 'Chọn giảm quyền')}</Text>
    {review ? <>{next.map(x => <Text key={x} style={styles.scope}>✓  {x}</Text>)}<Text style={styles.muted}>{en ? 'Removed permissions take effect after confirmation.' : 'Quyền bị bỏ chọn có hiệu lực sau khi xác nhận.'}</Text><Pressable style={styles.primary} onPress={() => { onSave(next); setEditing(false); setReview(false); }}><Text style={styles.primaryText}>{en ? 'Confirm changes' : 'Xác nhận thay đổi'}</Text></Pressable><Pressable style={styles.link} onPress={() => setReview(false)}><Text style={styles.linkText}>{en ? 'Back to permissions' : 'Quay lại chọn quyền'}</Text></Pressable></> : <>
      <Permission label={en ? 'Medication schedules' : 'Lịch thuốc'} value={schedule} onChange={value => !value && setSchedule(false)} />
      <Permission label={en ? 'Medication records' : 'Ghi nhận thuốc'} value={medicine} onChange={value => !value && setMedicine(false)} />
      <Permission label={en ? 'Health records' : 'Sức khỏe'} value={health} onChange={value => !value && setHealth(false)} />
      <Permission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={value => !value && setWrite(false)} />
      <Permission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={value => !value && setEdit(false)} />
      <Text style={styles.muted}>{en ? 'You can remove access here; adding new access requires a new invitation.' : 'Tại đây chỉ có thể giảm quyền; muốn cấp thêm cần tạo lời mời mới.'}</Text>
      <Pressable style={styles.primary} onPress={() => setReview(true)}><Text style={styles.primaryText}>{en ? 'Review changes' : 'Xem lại thay đổi'}</Text></Pressable>
      <Pressable style={styles.link} onPress={() => setEditing(false)}><Text style={styles.linkText}>{en ? 'Cancel' : 'Hủy'}</Text></Pressable>
    </>}
  </>);
}

const styles = StyleSheet.create({
  cardTitle: { fontSize: 17, lineHeight: 24, fontFamily: 'LatoBold', color: colors.textPrimary, marginBottom: 8 },
  muted: { fontSize: 13, lineHeight: 20, color: '#738781', fontFamily: 'LatoRegular', marginTop: 5 },
  primary: { minHeight: 46, backgroundColor: colors.brand, borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'LatoBold', textAlign: 'center' },
  secondary: { borderWidth: 1, borderColor: '#DCE9E2', backgroundColor: '#FFFFFF', borderRadius: 15, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 },
  secondaryText: { color: colors.brand, fontFamily: 'LatoBold', fontSize: 13 },
  danger: { borderWidth: 1, borderColor: '#E4CBC8', backgroundColor: '#FFFFFF', borderRadius: 15, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 },
  dangerText: { color: '#A63D3D', fontFamily: 'LatoBold', fontSize: 13 },
  scope: { fontSize: 12, color: colors.textMuted, lineHeight: 22 },
  link: { alignItems: 'center', padding: 10 },
  linkText: { color: '#20BFA5', fontFamily: 'LatoBold', fontSize: 13 },
  prototypeSecondary: { minHeight: 48, borderRadius: 15, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 10 },
  prototypeSecondaryText: { color: '#285E4C', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center' },
  prototypeGhost: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, marginTop: 4 },
  prototypeGhostText: { color: colors.brandDark, fontFamily: 'LatoBold', fontSize: 15, lineHeight: 22, textAlign: 'center' },
});
