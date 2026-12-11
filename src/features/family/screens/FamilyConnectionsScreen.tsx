import { Image, ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { LineIcon } from '../../../components/LineIcon';
import type { FamilyInvite } from '../types/familyTypes';
import { FamilyCard, FamilyCardTitle } from '../components/FamilyFlowUI';

export function FamilyConnectionsScreen({ invite, isCaregiver, en, onInvite, onOpenSent, onOpenReceived, onOpenActive }: {
  invite: FamilyInvite | null; isCaregiver: boolean; isInvitedRecipient: boolean; en: boolean;
  onInvite: () => void; onOpenSent: () => void; onOpenReceived: () => void; onOpenActive: () => void;
}) {
  const active = invite?.status === 'active';
  const waiting = invite?.status === 'pending' || invite?.status === 'accepted';
  const statusStyle = active ? styles.statusActive : waiting ? styles.statusPending : invite?.status ? styles.statusEnded : styles.statusIdle;
  const status = active ? (en ? 'Active access' : 'Quyền đang hiệu lực')
    : invite?.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận')
    : invite?.status === 'pending' ? (en ? 'Invitation pending' : 'Lời mời đang chờ')
    : invite?.status === 'declined' ? (en ? 'Declined' : 'Đã từ chối')
    : invite?.status === 'canceled' || invite?.status === 'revoked' || invite?.status === 'left' ? (en ? 'Ended' : 'Đã kết thúc')
    : (en ? 'Not shared' : 'Chưa chia sẻ');

  const connectionRow = isCaregiver
    ? !invite
      ? <Text style={styles.empty}>{en ? 'No connection yet.' : 'Chưa có kết nối.'}</Text>
      : active || waiting
        ? <View style={styles.listRow}>
            <View style={styles.iconBox}><LineIcon name="family" size={21} color="#46AA93" /></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Ngọc Mai · {en ? 'Mother' : 'Mẹ'}</Text>
              <Text style={styles.rowSubtitle}>{active ? (en ? 'Access is active; management belongs to Flow 6' : 'Quyền đang hiệu lực · Quản lý tại Flow 6') : (en ? 'Invitation awaiting your response' : 'Lời mời đang chờ bạn phản hồi')}</Text>
            </View>
          </View>
        : <View style={styles.listRow}>
            <View style={styles.iconBox}><LineIcon name="family" size={21} color="#46AA93" /></View>
            <View style={styles.rowCopy}>
              <Text style={styles.rowTitle}>Ngọc Mai · {en ? 'Mother' : 'Mẹ'}</Text>
              <Text style={styles.rowSubtitle}>{invite.status === 'declined' ? (en ? 'Invitation declined' : 'Bạn đã từ chối lời mời') : (en ? 'Connection has ended' : 'Kết nối đã kết thúc')}</Text>
            </View>
          </View>
    : <View style={styles.listRow}>
        <View style={styles.iconBox}><LineIcon name="family" size={21} color="#46AA93" /></View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>
            {invite?.email
              ? `${invite.name} · ${invite.email}`
              : `${invite?.name || 'Minh'} · ${en ? 'Son' : 'Con trai'}`}
          </Text>
          <Text style={styles.rowSubtitle}>{active ? (en ? 'Access is active; management belongs to Flow 6' : 'Quyền đang hiệu lực · Quản lý tại Flow 6') : (en ? 'No health data access yet' : 'Chưa có quyền truy cập sức khỏe')}</Text>
        </View>
      </View>;

  const hasReceivedInvite = Boolean(isCaregiver && isInvitedRecipient && invite && ['pending', 'accepted'].includes(invite.status));
  const receivedRowContent = <>
    <View style={styles.iconBox}><Text style={styles.mailIcon}>✉</Text></View>
    <View style={styles.rowCopy}>
      <Text style={styles.rowTitle}>{en ? 'Ngoc Mai shared with you' : 'Ngọc Mai chia sẻ cho bạn'}</Text>
      <Text style={styles.rowSubtitle}>
        {hasReceivedInvite
          ? invite?.status === 'accepted'
            ? (en ? 'Waiting for owner confirmation' : 'Đang chờ chủ hồ sơ xác nhận')
            : (en ? 'Respond using the recipient account' : 'Phản hồi bằng đúng tài khoản người nhận')
          : invite?.status === 'active'
            ? (en ? 'Invitation confirmed; active access belongs to Flow 6' : 'Lời mời đã xác nhận · Quyền đang hiệu lực thuộc Flow 6')
            : invite && isCaregiver && !isInvitedRecipient
              ? (en ? `Sent to ${invite.email}; sign in with that account to respond` : `Đã gửi tới ${invite.email}; hãy đăng nhập đúng tài khoản để phản hồi`)
              : (en ? 'No new invitation' : 'Chưa có lời mời mới')}
      </Text>
    </View>
    {hasReceivedInvite ? <LineIcon name="chevron" size={15} color="#A1B1A7" /> : null}
  </>;
  const receivedRow = hasReceivedInvite
    ? <Pressable style={styles.listRow} onPress={onOpenReceived} accessibilityRole="button">{receivedRowContent}</Pressable>
    : <View style={styles.listRow}>{receivedRowContent}</View>;


  return <>
    <FamilyCard style={styles.heroCard}>
      <View style={styles.hero}>
        <Image source={require('../../../assets/healmata-mascot.png')} style={styles.mascot} resizeMode="contain" />
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>{en ? 'Care together, with clear permissions' : 'Chăm sóc cùng người thân'}</Text>
          <Text style={styles.heroSubtitle}>{en ? 'You choose what to share and the permissions.' : 'Bạn chọn dữ liệu và quyền chia sẻ.'}</Text>
        </View>
      </View>
      {!isCaregiver && <Pressable onPress={onInvite}>
        <ImageBackground source={require('../../../assets/cta-gradient.png')} resizeMode="stretch" style={styles.gradientButton}>
          <Text style={styles.gradientText}>{en ? '+ Invite a family member' : '+ Mời người thân'}</Text>
        </ImageBackground>
      </Pressable>}
    </FamilyCard>

    <FamilyCard>
      <FamilyCardTitle>{en ? 'Sharing' : 'Đang chia sẻ'}</FamilyCardTitle>
      <View style={[styles.statusPill, statusStyle]}>
        <View style={[styles.dot, active ? styles.dotActive : styles.dotMuted]} />
        <Text style={[styles.statusText, !active && styles.statusTextMuted]}>{status}</Text>
      </View>
      {connectionRow}
      {!isCaregiver && invite?.status === 'accepted' ? (
        <Pressable onPress={onOpenSent} accessibilityRole="button">
          <ImageBackground source={require('../../../assets/cta-gradient.png')} resizeMode="stretch" style={styles.gradientButton}>
            <Text style={styles.gradientText}>{en ? 'Confirm the recipient' : 'Xác nhận đúng người nhận'}</Text>
          </ImageBackground>
        </Pressable>
      ) : null}
    </FamilyCard>

    <FamilyCard>
      <FamilyCardTitle>{en ? 'Received invitations' : 'Lời mời nhận được'}</FamilyCardTitle>
      {receivedRow}
    </FamilyCard>
  </>;
}

const styles = StyleSheet.create({
  heroCard: { padding: 18 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  mascot: { width: 74, height: 78, flexShrink: 0 },
  heroTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, marginBottom: 6 },
  heroSubtitle: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20 },
  gradientButton: { height: 50, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  gradientText: { color: '#24675E', fontFamily: 'LatoBold', fontSize: 14 },
  statusPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 15, paddingHorizontal: 9, paddingVertical: 6, marginBottom: 5 },
  statusActive: { backgroundColor: '#E6F3EC' },
  statusPending: { backgroundColor: '#FFF3D6' },
  statusEnded: { backgroundColor: '#EDF1F0' },
  statusIdle: { backgroundColor: '#E6F3EC' },
  dot: { width: 6, height: 6, borderRadius: 4 },
  dotActive: { backgroundColor: '#087B68' },
  dotMuted: { backgroundColor: '#B38A38' },
  statusTextMuted: { color: '#9B742C' },
  statusText: { color: '#087B68', fontFamily: 'LatoBold', fontSize: 10, lineHeight: 14 },
  listRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10 },
  iconBox: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
  rowCopy: { flex: 1, minWidth: 0 },
  rowTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 19 },
  rowSubtitle: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 4 },
  mailIcon: { color: '#46AA93', fontSize: 20 },
  empty: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 19, paddingVertical: 10 },
});
