import { useCallback, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { Alert, Image, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { getFamilyInvite, saveFamilyInvite } from '../../features/family/services/familyInviteStorage';
import type { FamilyInvite as Invite, FamilyScreenStep } from '../../features/family/types/familyTypes';
import { FamilyConnectionsScreen } from '../../features/family/screens/FamilyConnectionsScreen';
import { InviteFamilyScreen } from '../../features/family/screens/InviteFamilyScreen';
import { ReviewFamilyInviteScreen } from '../../features/family/screens/ReviewFamilyInviteScreen';
import { CreatedFamilyInviteScreen } from '../../features/family/screens/CreatedFamilyInviteScreen';
import { ReceivedFamilyInviteScreen } from '../../features/family/screens/ReceivedFamilyInviteScreen';
import { ConfirmFamilyRecipientScreen } from '../../features/family/screens/ConfirmFamilyRecipientScreen';

type HealthEntry = { id: string; metric: string; value: string; unit: string; date: string; time: string; source: string; actor: string };
const ink = '#334844';
const green = '#087B68';

function HeaderGlyph({ name }: { name: 'back' | 'help' }) {
  if (name === 'help') return <View style={s.helpCircle}><Text style={s.helpGlyph}>?</Text></View>;
  return <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
    <View style={[s.glyphLine, s.glyphArrowStem]} />
    <View style={[s.glyphLine, s.glyphArrowTop]} />
    <View style={[s.glyphLine, s.glyphArrowBottom]} />
  </View>;
}

export default function FamilyScreen() {
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.userId === 'prototype-minh';
  const ownerId = 'prototype-mai';
  const [invite, setInvite] = useState<Invite | null>(null);
  const [acceptConfirm, setAcceptConfirm] = useState(false);
  const [step, setStep] = useState<FamilyScreenStep>('home');
  const [helpReturnStep, setHelpReturnStep] = useState<FamilyScreenStep>('home');
  const [name, setName] = useState('Minh');
  const [email, setEmail] = useState('minh@example.com');
  const [schedule, setSchedule] = useState(true);
  const [medicine, setMedicine] = useState(true);
  const [health, setHealth] = useState(true);
  const [write, setWrite] = useState(false);
  const [edit, setEdit] = useState(false);
  const [sharedView, setSharedView] = useState(false);
  const [sharedEntries, setSharedEntries] = useState<HealthEntry[]>([]);
  const isInvitedRecipient = isCaregiver && (user?.email && invite?.email
    ? user.email.trim().toLocaleLowerCase() === invite.email.trim().toLocaleLowerCase()
    : user?.userId === 'prototype-minh');

  const load = useCallback(async () => {
    try {
      const next = await getFamilyInvite();
      setInvite(next);
      setSharedView(false);
      setStep('home');
    } catch {
      setInvite(null);
      setSharedView(false);
      setStep('home');
    }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const persistInvite = async (next: Invite | null) => {
    setInvite(next);
    await saveFamilyInvite(next);
  };
  const hasScope = (fragment: string) => {
    const key = fragment.toLocaleLowerCase();
    const aliases: Record<string, string[]> = {
      'medication schedules': ['medication schedules', 'lịch thuốc'],
      'lịch thuốc': ['medication schedules', 'lịch thuốc'],
      'medication records': ['medication records', 'ghi nhận thuốc'],
      'ghi nhận thuốc': ['medication records', 'ghi nhận thuốc'],
      'health records': ['health records', 'dữ liệu sức khỏe'],
      'sức khỏe': ['health records', 'dữ liệu sức khỏe'],
      'on your behalf': ['on your behalf', 'nhập hộ'],
      'nhập hộ': ['on your behalf', 'nhập hộ'],
    };
    const terms = aliases[key] || [key];
    return Boolean(invite?.scopes.some(scope => terms.some(term => scope.toLocaleLowerCase().includes(term))));
  };
  const selectedScopes = () => [
    schedule && (en ? 'Medication schedules' : 'Lịch thuốc'),
    medicine && (en ? 'Medication records' : 'Ghi nhận thuốc'),
    health && (en ? 'Health records' : 'Dữ liệu sức khỏe'),
    write && (en ? 'Can enter on your behalf' : 'Được phép nhập hộ'),
    edit && (en ? 'Can amend records' : 'Được phép hiệu chỉnh'),
  ].filter((scope): scope is string => Boolean(scope));

  const openSharedProfile = async () => {
    if (!isInvitedRecipient || invite?.status !== 'active') {
      Alert.alert(en ? 'Access unavailable' : 'Chưa có quyền truy cập', en ? 'Only the invited recipient can open an active shared profile.' : 'Chỉ người nhận lời mời mới có thể mở hồ sơ đã được chia sẻ.');
      return;
    }
    setSharedView(true);
    try {
      const raw = await SecureStore.getItemAsync(`HEALMATA_HEALTH_${ownerId}`);
      setSharedEntries(raw ? JSON.parse(raw) : []);
    } catch { setSharedEntries([]); }
  };
  const create = () => {
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLocaleLowerCase();
    if (!normalizedName) {
      Alert.alert(en ? 'Recipient required' : 'Thiếu người nhận', en ? 'Enter the recipient name.' : 'Vui lòng nhập tên người nhận.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      Alert.alert(en ? 'Invalid email' : 'Email chưa hợp lệ', en ? 'Check the recipient email address.' : 'Vui lòng kiểm tra địa chỉ email người nhận.');
      return;
    }
    if (selectedScopes().length === 0) {
      Alert.alert(en ? 'Choose access' : 'Chưa chọn quyền', en ? 'Select at least one permission to continue.' : 'Chọn ít nhất một quyền chia sẻ trước khi tiếp tục.');
      return;
    }
    setName(normalizedName);
    setEmail(normalizedEmail);
    setStep('review');
  };
  const createInvite = async () => {
    const next: Invite = { name: name.trim(), email: email.trim().toLocaleLowerCase(), code: 'HM-INV-13', scopes: selectedScopes(), status: 'pending' };
    await persistInvite(next);
    setStep('share');
  };
  const acceptInvite = async () => {
    if (!isInvitedRecipient) {
      Alert.alert(en ? 'Wrong recipient account' : 'Không đúng tài khoản người nhận', en ? 'Sign in with the invited recipient account before responding.' : 'Vui lòng đăng nhập đúng tài khoản người nhận trong lời mời trước khi phản hồi.');
      return;
    }
    if (!invite) return;
    await persistInvite({ ...invite, status: 'accepted' });
    setAcceptConfirm(false);
    setStep('recipient');
  };
  const activateInvite = async () => {
    if (isCaregiver) {
      Alert.alert(en ? 'Owner account required' : 'Cần tài khoản chủ hồ sơ', en ? 'Only the data owner can confirm the recipient.' : 'Chỉ chủ hồ sơ mới có thể xác nhận đúng người nhận.');
      return;
    }
    if (!invite || invite.status !== 'accepted') {
      Alert.alert(en ? 'Invitation not accepted' : 'Chưa thể kích hoạt', en ? 'The recipient must accept before access is activated.' : 'Người nhận cần chấp nhận lời mời trước khi kích hoạt.');
      return;
    }
    await persistInvite({ ...invite, status: 'active' });
    setStep('home');
  };
  const cancelInvite = async () => {
    if (isCaregiver) {
      Alert.alert(en ? 'Owner account required' : 'Cần tài khoản chủ hồ sơ', en ? 'Only the owner can cancel this invitation.' : 'Chỉ chủ hồ sơ mới có thể hủy lời mời này.');
      return;
    }
    if (!invite || !['pending', 'accepted'].includes(invite.status)) return;
    await persistInvite({ ...invite, status: 'canceled' });
    setStep('home');
  };
  const declineInvite = async () => {
    if (!isInvitedRecipient) {
      Alert.alert(en ? 'Wrong recipient account' : 'Không đúng tài khoản người nhận', en ? 'Sign in with the invited recipient account before responding.' : 'Vui lòng đăng nhập đúng tài khoản người nhận trong lời mời trước khi phản hồi.');
      return;
    }
    if (!invite || invite.status !== 'pending') return;
    await persistInvite({ ...invite, status: 'declined' });
    setAcceptConfirm(false);
    setStep('home');
  };

  const headerTitle = sharedView
    ? (isCaregiver ? (en ? "Mother's today" : 'Hôm nay của mẹ') : (en ? 'Shared profile' : 'Hồ sơ được chia sẻ'))
    : step === 'home' ? (en ? 'Family & sharing' : 'Gia đình và kết nối')
    : step === 'invite' ? (en ? 'Invite family member' : 'Mời người thân')
    : step === 'review' ? (en ? 'Review invitation' : 'Xem lại lời mời')
    : step === 'share' ? (en ? 'Your invitation' : 'Lời mời của bạn')
    : step === 'recipient' ? (en ? 'Connection invitation' : 'Lời mời kết nối')
    : step === 'confirm' ? (en ? 'Confirm recipient' : 'Xác nhận người nhận')
    : (en ? 'Help' : 'Trợ giúp');

  const goBack = () => {
    if (step === 'help') { setStep(helpReturnStep); return; }
    if (sharedView) { setSharedView(false); setStep('home'); return; }
    if (step === 'review') setStep('invite');
    else if (step === 'invite' || step === 'share') setStep('home');
    else if (step === 'recipient') setStep('home');
    else if (step === 'confirm') setStep('home');
    else router.back();
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={s.background}>
      <SafeAreaView style={s.safe} edges={[]}>
        <View style={s.header}>
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={en ? 'Back' : 'Quay lại'} style={s.backButton}><HeaderGlyph name="back" /></Pressable>
          <Text numberOfLines={1} style={s.head}>{headerTitle}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Help' : 'Trợ giúp'} onPress={() => { setHelpReturnStep(step); setStep('help'); }} style={s.headerIconButton}><HeaderGlyph name="help" /></Pressable>
        </View>
        <View style={s.contextStrip}>
          <Text style={s.contextText} numberOfLines={1}>{isCaregiver
            ? (en ? `Viewing: Ngoc Mai · Acting: ${user?.fullName || 'Minh'}` : `Đang xem: Ngọc Mai · Thao tác: ${user?.fullName || 'Minh'}`)
            : (en ? `Profile: ${user?.fullName || 'Ngoc Mai'}` : `Hồ sơ: ${user?.fullName || 'Ngọc Mai'}`)}</Text>
        </View>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {sharedView && invite?.status === 'active' ? <>
            <View style={s.hero}>
              <Image source={require('../../assets/healmata-mascot.png')} style={s.mascot} resizeMode="contain" />
              <View style={{ flex: 1 }}><Text style={s.heroTitle}>{en ? 'Ngoc Mai' : 'Ngọc Mai'}</Text><Text style={s.muted}>{en ? 'You are helping your mother · 27/10' : 'Bạn đang hỗ trợ mẹ · 27/10'}</Text></View>
            </View>
            <View style={s.notice}><Text style={s.muted}>{en ? 'You are viewing shared data. Operator: Minh.' : 'Đang xem dữ liệu được chia sẻ. Người thao tác: Minh.'}</Text></View>
            <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Medication' : 'Thuốc'}</Text>
              {hasScope(en ? 'Medication records' : 'Ghi nhận thuốc') ? <Pressable style={s.historyAction} onPress={() => router.push('/medication-log?profileId=prototype-mai')}>
                <View style={{flex:1}}><Text style={s.rowTitle}>{en ? 'Medicine A' : 'Thuốc A'}</Text><Text style={s.rowSubtitle}>{en ? '08:00 · Open medication record' : '08:00 · Mở lần dùng thuốc'}</Text></View><Text style={s.chevron}>›</Text>
              </Pressable> : <Text style={s.muted}>{en ? 'This data group is not shared.' : 'Nhóm dữ liệu này không được chia sẻ.'}</Text>}
            </View>
            <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Health' : 'Sức khỏe'}</Text>
              {hasScope(en ? 'Health records' : 'sức khỏe') ? <>
                <Pressable style={s.historyAction} onPress={() => router.push('/health?profileId=prototype-mai')}>
                  <View style={{flex:1}}><Text style={s.rowTitle}>{en ? 'Recent entries' : 'Ghi nhận gần đây'}</Text><Text style={s.rowSubtitle}>{en ? 'View history and sources within your permission' : 'Xem lịch sử và nguồn trong quyền'}</Text></View><Text style={s.chevron}>›</Text>
                </Pressable>
                {hasScope(en ? 'on your behalf' : 'nhập hộ') ? <Pressable style={s.primary} onPress={() => router.push('/health?mode=measure&profileId=prototype-mai&proxy=1')}><Text style={s.primaryText}>{en ? 'Enter a measurement for her' : 'Nhập số đo hộ'}</Text></Pressable> : <Text style={s.muted}>{en ? 'You can view data but cannot add entries.' : 'Bạn có quyền xem; chưa được cấp quyền nhập hộ.'}</Text>}
              </> : <Text style={s.muted}>{en ? 'This data group is not shared.' : 'Nhóm dữ liệu này không được chia sẻ.'}</Text>}
              {sharedEntries.slice(0, 3).map((entry, index) => <View key={entry.id || index} style={s.sharedRow}><Text style={s.rowTitle}>{entry.metric}</Text><Text style={s.muted}>{entry.value} {entry.unit} · {entry.date} · {entry.time}</Text></View>)}
            </View>
            <AccessControls scopes={invite.scopes} en={en} recipient onSave={() => undefined} onLeave={() => { void persistInvite({ ...invite, status: 'left' }); setSharedView(false); setStep('home'); }} />
          </> : null}

          {!sharedView && step === 'help' && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'What do you need help with?' : 'Bạn cần hỗ trợ điều gì?'}</Text>
            <Pressable style={s.helpRow} onPress={() => Alert.alert(en ? 'Send feedback' : 'Gửi phản ánh', en ? 'Support feedback is not connected in this prototype.' : 'Kênh gửi phản ánh chưa được kết nối trong bản hiện tại.')}><Text style={s.helpRowTitle}>{en ? 'Send feedback' : 'Gửi phản ánh'}</Text><Text style={s.helpRowSub}>{en ? 'Choose an issue and follow its status in the app.' : 'Chọn vấn đề và theo dõi trong ứng dụng.'}</Text></Pressable>
            <Pressable style={s.helpRow} onPress={() => Alert.alert(en ? 'My requests' : 'Yêu cầu của tôi', en ? 'Request tracking is not connected yet.' : 'Chức năng theo dõi yêu cầu chưa được kết nối.')}><Text style={s.helpRowTitle}>{en ? 'My requests' : 'Yêu cầu của tôi'}</Text><Text style={s.helpRowSub}>{en ? 'View updates and add information.' : 'Xem cập nhật và bổ sung thông tin.'}</Text></Pressable>
            <Pressable style={s.helpRow} onPress={() => Alert.alert(en ? 'Data and privacy' : 'Dữ liệu và riêng tư', en ? 'Data export and deletion guidance.' : 'Hướng dẫn xuất dữ liệu và yêu cầu xóa dữ liệu.')}><Text style={s.helpRowTitle}>{en ? 'Data and privacy' : 'Dữ liệu và riêng tư'}</Text><Text style={s.helpRowSub}>{en ? 'Export your data or request deletion.' : 'Xuất dữ liệu hoặc yêu cầu xóa.'}</Text></Pressable>
            <Text style={s.muted}>{en ? 'Support hours will be announced when the service is operational.' : 'Giờ tiếp nhận thực tế sẽ được công bố khi vận hành.'}</Text>
          </View>}
          {!sharedView && step === 'home' && <FamilyConnectionsScreen
            invite={invite}
            isCaregiver={isCaregiver}
            isInvitedRecipient={isInvitedRecipient}
            en={en}
            onInvite={() => { setName('Minh'); setEmail('minh@example.com'); setSchedule(true); setMedicine(true); setHealth(true); setWrite(false); setEdit(false); setStep('invite'); }}
            onOpenSent={() => setStep(invite?.status === 'accepted' ? 'confirm' : invite?.status === 'active' ? 'home' : invite?.status === 'pending' ? 'share' : 'invite')}
            onOpenReceived={() => {
              if (!invite || !['pending', 'accepted'].includes(invite.status)) {
                Alert.alert(en ? 'No received invitation' : 'Chưa có lời mời nhận được', en ? 'There is no active invitation for this account.' : 'Tài khoản này hiện chưa có lời mời đang chờ hoặc đã được chấp nhận.');
                return;
              }
              if (!isCaregiver) {
                Alert.alert(en ? 'Recipient account required' : 'Cần tài khoản người nhận', en ? 'Switch to the invited recipient account to respond.' : 'Chuyển sang tài khoản người nhận để phản hồi lời mời.');
                return;
              }
              setStep('recipient');
            }}
            onOpenActive={() => { void openSharedProfile(); }}
          />}

          {!sharedView && !isCaregiver && step === 'invite' && <InviteFamilyScreen
            name={name} email={email} schedule={schedule} medicine={medicine} health={health} write={write} edit={edit} en={en}
            onName={setName} onEmail={setEmail} onSchedule={setSchedule} onMedicine={setMedicine} onHealth={setHealth} onWrite={setWrite} onEdit={setEdit}
            onReview={create}
          />}

          {!sharedView && !isCaregiver && step === 'review' && <ReviewFamilyInviteScreen
            name={name || 'Minh'} email={email || 'minh@example.com'}
            scopes={selectedScopes()}
            en={en} onCreate={() => void createInvite()} onBack={() => setStep('invite')}
          />}

          {!sharedView && !isCaregiver && step === 'share' && invite && <CreatedFamilyInviteScreen
            invite={invite} en={en}
            onCopy={() => void Share.share({ message: `${en ? 'HealMata invitation code' : 'Mã lời mời HealMata'}: ${invite.code}` })}
            onCancel={() => void cancelInvite()}
          />}

          {!sharedView && isCaregiver && step === 'recipient' && invite && ['pending', 'accepted'].includes(invite.status) && <ReceivedFamilyInviteScreen
            invite={invite} en={en}
            onAccept={() => setAcceptConfirm(true)}
            onDecline={() => void declineInvite()}
          />}

          {!sharedView && !isCaregiver && step === 'confirm' && invite?.status === 'accepted' && <ConfirmFamilyRecipientScreen
            invite={invite} ownerName={user?.fullName || 'Ngọc Mai'} en={en}
            onConfirm={() => void activateInvite()}
            onCancel={() => void cancelInvite()}
          />}

          {!sharedView && !isCaregiver && invite?.status === 'active' && step === 'home' && <AccessControls key={invite.scopes.join('|')} scopes={invite.scopes} en={en} recipient={false} onSave={scopes => void persistInvite({ ...invite, scopes })} onLeave={() => { void persistInvite({ ...invite, status: 'revoked' }); }} />}
        </ScrollView>
        {acceptConfirm && invite && <View style={s.overlay}><View style={s.dialog}>
          <View style={s.sheetHandle} />
          <Text style={s.popupEyebrow}>{en ? 'INVITATION CONFIRMATION' : 'XÁC NHẬN LỜI MỜI'}</Text>
          <Text style={s.dialogTitle}>{en ? 'Accept sharing from Ngoc Mai?' : 'Nhận chia sẻ từ Ngọc Mai?'}</Text>
          <Text style={s.muted}>{en ? 'You are using the Minh account. Accept only the permissions you reviewed; your data will not be shared back.' : 'Bạn đang dùng tài khoản Minh. Chỉ nhận các quyền đã xem; không chia sẻ dữ liệu của bạn theo chiều ngược.'}</Text>
          <Pressable style={s.primary} onPress={() => void acceptInvite()}><Text style={s.primaryText}>{en ? 'Accept' : 'Chấp nhận'}</Text></Pressable>
          <Pressable style={s.secondary} onPress={() => setAcceptConfirm(false)}><Text style={s.secondaryText}>{en ? 'Go back' : 'Quay lại'}</Text></Pressable>
        </View></View>}
      </SafeAreaView>
    </ImageBackground>
  );
}

function Permission({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={s.permission}>
    <Text style={s.permissionText}>{label}</Text>
    <View style={[s.checkbox, value && s.checkboxOn]}>{value ? <Text style={s.checkmark}>✓</Text> : null}</View>
  </Pressable>;
}

function AccessControls({ scopes, en, recipient, onSave, onLeave }: { scopes: string[]; en: boolean; recipient: boolean; onSave: (scopes: string[]) => void; onLeave: () => void }) {
  const lower = scopes.map(x => x.toLocaleLowerCase());
  const [editing, setEditing] = useState(false);
  const [review, setReview] = useState(false);
  const [schedule, setSchedule] = useState(lower.some(x => x.includes('medication schedules') || x === 'lịch thuốc'));
  const [medicine, setMedicine] = useState(lower.some(x => x.includes('medication records') || x === 'ghi nhận thuốc'));
  const [health, setHealth] = useState(lower.some(x => x.includes('health records') || x === 'dữ liệu sức khỏe'));
  const [write, setWrite] = useState(lower.some(x => x.includes('on your behalf') || x.includes('nhập hộ')));
  const [edit, setEdit] = useState(lower.some(x => x.includes('amend') || x.includes('hiệu chỉnh')));
  const next = [schedule && (en ? 'Medication schedules' : 'Lịch thuốc'), medicine && (en ? 'Medication records' : 'Ghi nhận thuốc'), health && (en ? 'Health records' : 'Dữ liệu sức khỏe'), write && (en ? 'Can enter on your behalf' : 'Được phép nhập hộ'), edit && (en ? 'Can amend records' : 'Được phép hiệu chỉnh')].filter((x): x is string => Boolean(x));
  if (recipient) return <View style={s.card}><Text style={s.cardTitle}>{en ? 'Connection access' : 'Quyền đang nhận'}</Text><Text style={s.muted}>{en ? 'You can leave this connection at any time.' : 'Bạn có thể rời kết nối này bất cứ lúc nào.'}</Text><Pressable style={s.secondary} onPress={onLeave}><Text style={s.secondaryText}>{en ? 'Leave connection' : 'Rời kết nối'}</Text></Pressable></View>;
  if (!editing) return <View style={s.card}><Text style={s.cardTitle}>{en ? 'Manage access' : 'Quản lý quyền'}</Text><Text style={s.muted}>{en ? 'Reduce access or stop sharing this direction.' : 'Giảm quyền hoặc ngừng chiều chia sẻ hiện tại.'}</Text><Pressable style={s.secondary} onPress={() => setEditing(true)}><Text style={s.secondaryText}>{en ? 'Adjust permissions' : 'Điều chỉnh giảm quyền'}</Text></Pressable><Pressable style={s.danger} onPress={onLeave}><Text style={s.dangerText}>{en ? 'Stop all sharing' : 'Ngừng toàn bộ chia sẻ'}</Text></Pressable></View>;
  return <View style={s.card}>
    <Text style={s.cardTitle}>{review ? (en ? 'Review reduced access' : 'Xem lại quyền đã giảm') : (en ? 'Choose reduced access' : 'Chọn giảm quyền')}</Text>
    {review ? <>{next.map(x => <Text key={x} style={s.scope}>✓  {x}</Text>)}<Text style={s.muted}>{en ? 'Removed permissions take effect after confirmation.' : 'Quyền bị bỏ chọn có hiệu lực sau khi xác nhận.'}</Text><Pressable style={s.primary} onPress={() => { onSave(next); setEditing(false); setReview(false); }}><Text style={s.primaryText}>{en ? 'Confirm changes' : 'Xác nhận thay đổi'}</Text></Pressable><Pressable style={s.link} onPress={() => setReview(false)}><Text style={s.linkText}>{en ? 'Back to permissions' : 'Quay lại chọn quyền'}</Text></Pressable></> : <>
      <Permission label={en ? 'Medication schedules' : 'Lịch thuốc'} value={schedule} onChange={value => !value && setSchedule(false)} />
      <Permission label={en ? 'Medication records' : 'Ghi nhận thuốc'} value={medicine} onChange={value => !value && setMedicine(false)} />
      <Permission label={en ? 'Health records' : 'Dữ liệu sức khỏe'} value={health} onChange={value => !value && setHealth(false)} />
      <Permission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={value => !value && setWrite(false)} />
      <Permission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={value => !value && setEdit(false)} />
      <Text style={s.muted}>{en ? 'You can remove access here; adding new access requires a new invitation.' : 'Tại đây chỉ có thể giảm quyền; muốn cấp thêm cần tạo lời mời mới.'}</Text>
      <Pressable style={s.primary} onPress={() => setReview(true)}><Text style={s.primaryText}>{en ? 'Review changes' : 'Xem lại thay đổi'}</Text></Pressable>
      <Pressable style={s.link} onPress={() => setEditing(false)}><Text style={s.linkText}>{en ? 'Cancel' : 'Hủy'}</Text></Pressable>
    </>}
  </View>;
}

const s = StyleSheet.create({
  background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' },
  header: { height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 19, gap: 7 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  back: { fontSize: 32, color: '#20BFA5', lineHeight: 36 }, head: { flex: 1, minWidth: 0, fontSize: 21, lineHeight: 25, fontFamily: 'LatoBold', color: ink },
  headerIconButton: { width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 13, padding: 8 },
  helpText: { color: '#20BFA5', fontSize: 20, lineHeight: 24, fontFamily: 'LatoRegular' },
  glyphLine: { position: 'absolute', height: 2, width: 12, borderRadius: 2, backgroundColor: '#20BFA5' },
  glyphArrowTop: { left: 13, top: 15, transform: [{ rotate: '-45deg' }] },
  glyphArrowBottom: { left: 13, top: 23, transform: [{ rotate: '45deg' }] },
  glyphArrowStem: { left: 13, top: 19, width: 17 },
  helpCircle: { width: 19, height: 19, borderRadius: 10, borderWidth: 1.6, borderColor: '#20BFA5', alignItems: 'center', justifyContent: 'center' },
  helpGlyph: { color: '#20BFA5', fontSize: 12, lineHeight: 15, fontFamily: 'LatoRegular' },
  contextStrip: { minHeight: 23, marginHorizontal: 19, marginBottom: 4, justifyContent: 'center' },
  contextText: { color: '#779087', fontSize: 11, lineHeight: 16, fontFamily: 'LatoRegular' },
  helpRow: { minHeight: 62, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', justifyContent: 'center' },
  helpRowTitle: { color: '#334844', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 19 },
  helpRowSub: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 4 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14, paddingHorizontal: 2, minHeight: 82 },
  mascot: { width: 74, height: 78, flexShrink: 0 },
  heroTitle: { fontSize: 16, lineHeight: 23, fontFamily: 'LatoBold', color: ink, marginBottom: 6 },
  muted: { fontSize: 13, lineHeight: 20, color: '#738781', fontFamily: 'LatoRegular', marginTop: 5 },
  primary: { minHeight: 46, backgroundColor: '#087B68', borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
  gradientButton: { minHeight: 46, borderRadius: 15, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 2 },
  gradientButtonText: { color: '#24675E', fontSize: 13, fontFamily: 'LatoBold', textAlign: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontFamily: 'LatoBold', textAlign: 'center' },
  section: { fontSize: 17, color: '#385748', fontFamily: 'LatoBold', marginTop: 20, marginBottom: 12 },
  sectionSmall: { fontSize: 13, color: ink, fontFamily: 'LatoBold', marginTop: 16, marginBottom: 7 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 23, padding: 18, borderWidth: 1, borderColor: '#EDF1ED', marginBottom: 14, shadowColor: '#25483A', shadowOpacity: 0.05, shadowRadius: 18, elevation: 1 },
  cardTitle: { fontSize: 17, lineHeight: 24, fontFamily: 'LatoBold', color: ink, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center' }, badge: { backgroundColor: '#FFF3D6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 15 }, badgeOn: { backgroundColor: '#E5F5EE' }, badgeText: { fontSize: 10, color: green, fontFamily: 'LatoBold' },
  scope: { fontSize: 12, color: '#526D63', lineHeight: 22 }, answerRow: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#EFF3EF' }, answerQuestion: { fontSize: 12, color: '#738781', lineHeight: 17 }, answerText: { fontSize: 12, color: ink, fontFamily: 'LatoBold', marginTop: 3 },
  secondary: { borderWidth: 1, borderColor: '#DCE9E2', backgroundColor: '#FFFFFF', borderRadius: 15, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 }, secondaryText: { color: green, fontFamily: 'LatoBold', fontSize: 13 },
  danger: { borderWidth: 1, borderColor: '#E4CBC8', backgroundColor: '#FFFFFF', borderRadius: 15, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 }, dangerText: { color: '#A63D3D', fontFamily: 'LatoBold', fontSize: 13 },
  label: { fontSize: 12, color: '#657C70', fontFamily: 'LatoRegular', marginTop: 14, marginBottom: 7 }, input: { minHeight: 47, borderWidth: 1, borderColor: '#DFE9E3', borderRadius: 13, paddingHorizontal: 13, color: ink, backgroundColor: '#FFFFFF', fontSize: 14 },
  permission: { minHeight: 45, borderBottomWidth: 1, borderBottomColor: '#EEF2EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7 },
  permissionText: { fontSize: 13, color: '#526D63', flex: 1, paddingRight: 10 }, checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: '#B8CBC0', alignItems: 'center', justifyContent: 'center' }, checkboxOn: { backgroundColor: green, borderColor: green }, checkmark: { color: '#FFFFFF', fontSize: 13, fontFamily: 'LatoBold' },
  link: { alignItems: 'center', padding: 10 }, linkText: { color: green, fontFamily: 'LatoBold', fontSize: 13 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, backgroundColor: '#183C3575', justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26 }, dialog: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 20, borderWidth: 1, borderColor: '#EDF1ED' }, dialogTitle: { fontSize: 19, lineHeight: 27, color: ink, fontFamily: 'LatoBold', marginBottom: 12 }, sheetHandle: { width: 40, height: 5, borderRadius: 5, backgroundColor: '#DCE8E1', alignSelf: 'center', marginBottom: 20 }, popupEyebrow: { color: '#68877A', fontSize: 10, letterSpacing: 1, fontFamily: 'LatoBold', marginBottom: 10 }, popupRow: { minHeight: 40, borderBottomWidth: 1, borderBottomColor: '#EFF3EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, popupLabel: { color: '#738781', fontSize: 12 }, popupValue: { color: ink, fontSize: 12, fontFamily: 'LatoBold' },
  historyAction: { backgroundColor: 'transparent', borderRadius: 0, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowTitle: { fontSize: 13, color: ink, fontFamily: 'LatoBold' }, rowSubtitle: { fontSize: 11, color: '#738781', fontFamily: 'LatoRegular', marginTop: 3 }, chevron: { fontSize: 22, color: '#A1B1A7' },
  largeIcon: { width: 58, height: 58, borderRadius: 29, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F7EE', marginBottom: 14 }, mailGlyph: { fontSize: 26, color: green },
  notice: { backgroundColor: '#F4F8F5', borderRadius: 12, padding: 12, marginTop: 12 }, inviteCode: { backgroundColor: '#F4FAF6', padding: 12, borderRadius: 12, marginTop: 13 }, code: { fontSize: 16, color: green, fontFamily: 'LatoBold', letterSpacing: 1, marginTop: 4 },
  sharedRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' }, metricSelected: { backgroundColor: '#E5F5EE', borderRadius: 10, paddingHorizontal: 8 },
});
