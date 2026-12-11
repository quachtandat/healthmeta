import { createElement, useCallback, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { Alert, Image, ImageBackground, Modal, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { LineIcon } from '../../components/LineIcon';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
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
import { ConnectionPermissionsScreen } from '../../features/family/screens/ConnectionPermissionsScreen';

type HealthEntry = { id: string; metric: string; value: string; unit: string; date: string; time: string; source: string; actor: string };
const ink = '#334844';
const green = '#087B68';

export default function FamilyScreen() {
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const isCaregiver = user?.role === 'caregiver';
  const ownerId = 'prototype-mai';
  const [invite, setInvite] = useState<Invite | null>(null);
  const [acceptConfirm, setAcceptConfirm] = useState(false);
  const [revokeConfirm, setRevokeConfirm] = useState(false);
  const [step, setStep] = useState<FamilyScreenStep>('home');
  const [name, setName] = useState('Minh');
  const [email, setEmail] = useState('minh@example.com');
  const [schedule, setSchedule] = useState(true);
  const [medicine, setMedicine] = useState(true);
  const [health, setHealth] = useState(true);
  const [write, setWrite] = useState(false);
  const [edit, setEdit] = useState(false);
  const [sharedView, setSharedView] = useState(false);
  const [permissionView, setPermissionView] = useState(false);
  const [reduceView, setReduceView] = useState(false);
  const [sharedEntries, setSharedEntries] = useState<HealthEntry[]>([]);
  const isInvitedRecipient = isCaregiver && Boolean(user?.email && invite?.email && user.email.trim().toLocaleLowerCase() === invite.email.trim().toLocaleLowerCase());

  const load = useCallback(async () => {
    try {
      const next = await getFamilyInvite();
      setInvite(next);
      setSharedView(false);
      setStep('home');
      setPermissionView(false);
    } catch {
      setInvite(null);
      setSharedView(false);
      setStep('home');
      setPermissionView(false);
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
    const next: Invite = { ownerName: user?.fullName || 'Ngọc Mai', name: name.trim(), email: email.trim().toLocaleLowerCase(), code: 'HM-INV-13', scopes: selectedScopes(), status: 'pending' };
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
    if (!invite || !['pending', 'accepted'].includes(invite.status)) return;
    await persistInvite({ ...invite, status: 'declined' });
    setAcceptConfirm(false);
    setStep('home');
  };

  const headerTitle = reduceView
    ? (en ? 'Reduce sharing permissions' : 'Giảm quyền chia sẻ')
    : permissionView
    ? (en ? 'Connection permissions' : 'Quyền kết nối')
    : sharedView
    ? (isCaregiver ? (en ? "Mother's today" : 'Hôm nay của mẹ') : (en ? 'Shared profile' : 'Hồ sơ được chia sẻ'))
    : step === 'home' ? (en ? 'Family & sharing' : 'Gia đình và kết nối')
    : step === 'invite' ? (en ? 'Invite family member' : 'Mời người thân')
    : step === 'review' ? (en ? 'Review invitation' : 'Xem lại lời mời')
    : step === 'share' ? (en ? 'Your invitation' : 'Lời mời của bạn')
    : step === 'recipient' ? (en ? 'Connection invitation' : 'Lời mời kết nối')
    : step === 'confirm' ? (en ? 'Confirm recipient' : 'Xác nhận người nhận')
    : (en ? 'Family & sharing' : 'Gia đình và kết nối');

  const goBack = () => {
    if (reduceView) { setReduceView(false); return; }
    if (permissionView) { setPermissionView(false); return; }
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
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={en ? 'Back' : 'Quay lại'} style={s.backButton}><LineIcon name="chevron" size={20} color="#087B68" style={{ transform: [{ rotate: '180deg' }] }} /></Pressable>
          <Text numberOfLines={1} style={s.head}>{headerTitle}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={en ? 'Help' : 'Trợ giúp'} onPress={() => router.push('/help')} style={s.headerIconButton}><View style={s.helpCircle}><Text style={s.helpGlyph}>?</Text></View></Pressable>
          <LanguagePicker placement="home" />
        </View>
        <AppProfileStrip />
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {permissionView && invite && !reduceView && <ConnectionPermissionsScreen
            invite={invite}
            en={en}
            isCaregiver={isCaregiver}
            onBackToFamily={() => setPermissionView(false)}
          >
            <AccessControls key={`permissions-${invite.scopes.join('|')}`} scopes={invite.scopes} en={en} recipient={isCaregiver} onReduce={() => setReduceView(true)} onSave={scopes => void persistInvite({ ...invite, scopes })} onLeave={() => setRevokeConfirm(true)} embedded />
          </ConnectionPermissionsScreen>}
          {permissionView && reduceView && invite && <AccessControls key={`reduce-${invite.scopes.join('|')}`} scopes={invite.scopes} en={en} recipient={false} embedded reduceScreen onCancel={() => setReduceView(false)} onSave={scopes => { void persistInvite({ ...invite, scopes }); setReduceView(false); }} onLeave={() => undefined} />}
          {!permissionView && sharedView && invite?.status === 'active' ? <>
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

          {!permissionView && !sharedView && step === 'home' && <FamilyConnectionsScreen
            invite={invite}
            isCaregiver={isCaregiver}
            en={en}
            onInvite={() => { setName('Minh'); setEmail('minh@example.com'); setSchedule(true); setMedicine(true); setHealth(true); setWrite(false); setEdit(false); setStep('invite'); }}
            onOpenSent={() => setStep(invite?.status === 'accepted' ? 'confirm' : invite?.status === 'active' ? 'home' : invite?.status === 'pending' ? 'share' : 'invite')}
            onOpenReceived={() => {
              if (!invite || !['pending', 'accepted'].includes(invite.status)) {
                Alert.alert(en ? 'No received invitation' : 'Chưa có lời mời nhận được', en ? 'There is no invitation waiting for a response.' : 'Hiện không có lời mời đang chờ phản hồi.');
                return;
              }
              setStep('recipient');
            }}
            onOpenActive={() => { setSharedView(false); setPermissionView(true); }}
          />}

          {!permissionView && !sharedView && !isCaregiver && step === 'invite' && <InviteFamilyScreen
            name={name} email={email} schedule={schedule} medicine={medicine} health={health} write={write} edit={edit} en={en}
            onName={setName} onEmail={setEmail} onSchedule={setSchedule} onMedicine={setMedicine} onHealth={setHealth} onWrite={setWrite} onEdit={setEdit}
            onReview={create}
          />}

          {!permissionView && !sharedView && !isCaregiver && step === 'review' && <ReviewFamilyInviteScreen
            name={name || 'Minh'} email={email || 'minh@example.com'} ownerName={user?.fullName || 'Ngọc Mai'}
            scopes={selectedScopes()}
            en={en} onCreate={() => void createInvite()} onBack={() => setStep('invite')}
          />}

          {!permissionView && !sharedView && !isCaregiver && step === 'share' && invite && <CreatedFamilyInviteScreen
            invite={invite} en={en}
            onCopy={() => void Share.share({ message: `${en ? 'HealMata invitation code' : 'Mã lời mời HealMata'}: ${invite.code}` })}
            onCancel={() => void cancelInvite()}
          />}

          {!permissionView && !sharedView && step === 'recipient' && invite && ['pending', 'accepted'].includes(invite.status) && <ReceivedFamilyInviteScreen
            invite={invite} en={en}
            onAccept={() => setAcceptConfirm(true)}
            onDecline={() => void declineInvite()}
          />}

          {!permissionView && !sharedView && !isCaregiver && step === 'confirm' && invite?.status === 'accepted' && <ConfirmFamilyRecipientScreen
            invite={invite} ownerName={user?.fullName || 'Ngọc Mai'} en={en}
            onConfirm={() => void activateInvite()}
            onCancel={() => void cancelInvite()}
          />}

        </ScrollView>
        {revokeConfirm && invite && <View style={s.overlay}>
          <View style={s.dialog}>
            <View style={s.sheetHandle} />
            <Text style={s.popupEyebrow}>{en ? 'REVIEW BEFORE CONTINUING' : 'Xem lại trước khi tiếp tục'}</Text>
            <Text style={s.dialogTitle}>{en ? 'Stop sharing with Minh?' : 'Ngừng chia sẻ cho Minh?'}</Text>
            <Text style={s.muted}>{en ? 'Access in the Ngoc Mai → Minh direction will stop. Saved records keep their authors; copies downloaded outside the app may not be retractable.' : 'Quyền truy cập chiều Ngọc Mai → Minh sẽ dừng. Các ghi nhận đã lưu vẫn giữ tác giả; bản sao đã tải ngoài app có giới hạn thu hồi.'}</Text>
            <Pressable style={s.revokeDanger} onPress={() => {
              void persistInvite({ ...invite, status: 'revoked' });
              setRevokeConfirm(false);
            }}><Text style={s.revokeDangerText}>{en ? 'Stop sharing' : 'Ngừng chia sẻ'}</Text></Pressable>
            <Pressable style={s.secondary} onPress={() => setRevokeConfirm(false)}><Text style={s.secondaryText}>{en ? 'Go back' : 'Quay lại'}</Text></Pressable>
          </View>
        </View>}
        {acceptConfirm && invite && <View style={s.overlay}><View style={s.dialog}>
          <View style={s.sheetHandle} />
          <Text style={s.popupEyebrow}>{en ? 'INVITATION CONFIRMATION' : 'XÁC NHẬN LỜI MỜI'}</Text>
          <Text style={s.dialogTitle}>{en ? 'Accept sharing from Ngoc Mai?' : 'Nhận chia sẻ từ Ngọc Mai?'}</Text>
          <Text style={s.muted}>{en ? 'You are using the Minh account. Accept only the permissions you reviewed; your data will not be shared back.' : `Bạn đang dùng tài khoản ${user?.fullName || 'Minh'}. Chỉ nhận các quyền đã xem; không chia sẻ dữ liệu của bạn theo chiều ngược.`}</Text>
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

function AccessControls({ scopes, en, recipient, onSave, onLeave, embedded = false, reduceScreen = false, onReduce, onCancel }: { scopes: string[]; en: boolean; recipient: boolean; onSave: (scopes: string[]) => void; onLeave: () => void; embedded?: boolean; reduceScreen?: boolean; onReduce?: () => void; onCancel?: () => void }) {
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
  const wrap = (children: ReactNode) => embedded ? children : createElement(View, { style: s.card }, children);

  // HM-SCR-17 / Flow 07: remove existing permissions, review the impact,
  // then explicitly apply the reduction.
  if (embedded) return wrap(recipient ? <>
    <Pressable accessibilityRole="button" style={s.prototypeGhost}>
      <Text style={s.prototypeGhostText}>{en ? 'Leave received access' : 'Rời quyền đang nhận'}</Text>
    </Pressable>
  </> : <>
    {!editing ? <>
      <Pressable accessibilityRole="button" onPress={onReduce} style={s.prototypeSecondary}>
        <Text style={s.prototypeSecondaryText}>{en ? 'Reduce permissions' : 'Điều chỉnh giảm quyền'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={onLeave} style={s.prototypeGhost}>
        <Text style={s.prototypeGhostText}>{en ? 'Stop all sharing' : 'Ngừng toàn bộ chia sẻ'}</Text>
      </Pressable>
    </> : <>
      <View style={s.card}>
      <Text style={s.cardTitle}>{en ? 'Keep which permissions?' : 'Giữ lại quyền nào?'}</Text>
      <Permission label={en ? 'Medication schedules' : 'Xem lịch thuốc'} value={schedule} onChange={value => { if (!value) setSchedule(false); }} />
      <Permission label={en ? 'Medication records' : 'Xem ghi nhận thuốc'} value={medicine} onChange={value => { if (!value) { setMedicine(false); if (!health) { setWrite(false); setEdit(false); } } }} />
      <Permission label={en ? 'Health records' : 'Xem sức khỏe'} value={health} onChange={value => { if (!value) { setHealth(false); if (!medicine) { setWrite(false); setEdit(false); } } }} />
      <Permission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={value => { if (!value) setWrite(false); }} />
      <Permission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={value => { if (!value) setEdit(false); }} />
      <Pressable style={s.primary} onPress={() => {
        if (!schedule && !medicine && !health) { setWrite(false); setEdit(false); }
        setConfirmReduce(true);
      }}><Text style={s.primaryText}>{en ? 'Review impact' : 'Xem lại tác động'}</Text></Pressable>
      </View>
      <Text style={s.muted}>{en ? 'You can only remove current permissions. Adding access requires a new invitation and consent.' : 'Chỉ bỏ quyền đang có. Muốn thêm quyền cần lời mời/đồng ý mới.'}</Text>
    </>}
    <Modal transparent visible={confirmReduce} animationType="fade" onRequestClose={() => setConfirmReduce(false)}>
      <View style={s.overlay}>
        <View style={s.dialog}>
          <View style={s.sheetHandle} />
          <Text style={s.popupEyebrow}>{en ? 'REVIEW BEFORE CONTINUING' : 'Xem lại trước khi tiếp tục'}</Text>
          <Text style={s.dialogTitle}>{en ? 'Confirm reduced access?' : 'Xác nhận giảm quyền?'}</Text>
          <Text style={s.muted}>{en ? 'Minh will lose the permissions you removed. The remaining permissions stay active.' : 'Minh sẽ mất các quyền được bỏ chọn; quyền còn lại tiếp tục có hiệu lực.'}</Text>
          <View style={s.popupRow}><Text style={s.popupLabel}>{en ? 'Direction' : 'Chiều'}</Text><Text style={s.popupValue}>{en ? 'Ngoc Mai → Minh' : 'Ngọc Mai → Minh'}</Text></View>
          <View style={s.popupRow}><Text style={s.popupLabel}>{en ? 'Original data' : 'Dữ liệu gốc'}</Text><Text style={s.popupValue}>{en ? 'Preserved' : 'Được giữ nguyên'}</Text></View>
          <View style={s.popupRow}><Text style={s.popupLabel}>{en ? 'Offline devices' : 'Thiết bị offline'}</Text><Text style={s.popupValue}>{en ? 'Update when reconnected' : 'Cập nhật khi kết nối lại'}</Text></View>
          <Pressable style={s.primary} onPress={() => {
            onSave(next);
            setConfirmReduce(false);
            setEditing(false);
          }}><Text style={s.primaryText}>{en ? 'Apply reduced access' : 'Áp dụng giảm quyền'}</Text></Pressable>
          <Pressable style={s.secondary} onPress={() => setConfirmReduce(false)}><Text style={s.secondaryText}>{en ? 'Go back' : 'Quay lại'}</Text></Pressable>
        </View>
      </View>
    </Modal>
  </>);

  if (recipient) return wrap(<>
    <Text style={s.cardTitle}>{en ? 'Connection access' : 'Quyền đang nhận'}</Text>
    <Text style={s.muted}>{en ? 'You can leave this connection at any time.' : 'Bạn có thể rời kết nối này bất cứ lúc nào.'}</Text>
    <Pressable style={s.secondary} onPress={onLeave}><Text style={s.secondaryText}>{en ? 'Leave connection' : 'Rời kết nối'}</Text></Pressable>
  </>);
  if (!editing) return wrap(<>
    <Pressable style={s.secondary} onPress={() => setEditing(true)}><Text style={s.secondaryText}>{en ? 'Adjust permissions' : 'Điều chỉnh giảm quyền'}</Text></Pressable>
    <Pressable style={s.danger} onPress={onLeave}><Text style={s.dangerText}>{en ? 'Stop all sharing' : 'Ngừng toàn bộ chia sẻ'}</Text></Pressable>
  </>);
  return wrap(<>
    <Text style={s.cardTitle}>{review ? (en ? 'Review reduced access' : 'Xem lại quyền đã giảm') : (en ? 'Choose reduced access' : 'Chọn giảm quyền')}</Text>
    {review ? <>{next.map(x => <Text key={x} style={s.scope}>✓  {x}</Text>)}<Text style={s.muted}>{en ? 'Removed permissions take effect after confirmation.' : 'Quyền bị bỏ chọn có hiệu lực sau khi xác nhận.'}</Text><Pressable style={s.primary} onPress={() => { onSave(next); setEditing(false); setReview(false); }}><Text style={s.primaryText}>{en ? 'Confirm changes' : 'Xác nhận thay đổi'}</Text></Pressable><Pressable style={s.link} onPress={() => setReview(false)}><Text style={s.linkText}>{en ? 'Back to permissions' : 'Quay lại chọn quyền'}</Text></Pressable></> : <>
      <Permission label={en ? 'Medication schedules' : 'Lịch thuốc'} value={schedule} onChange={value => !value && setSchedule(false)} />
      <Permission label={en ? 'Medication records' : 'Ghi nhận thuốc'} value={medicine} onChange={value => !value && setMedicine(false)} />
      <Permission label={en ? 'Health records' : 'Sức khỏe'} value={health} onChange={value => !value && setHealth(false)} />
      <Permission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={value => !value && setWrite(false)} />
      <Permission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={value => !value && setEdit(false)} />
      <Text style={s.muted}>{en ? 'You can remove access here; adding new access requires a new invitation.' : 'Tại đây chỉ có thể giảm quyền; muốn cấp thêm cần tạo lời mời mới.'}</Text>
      <Pressable style={s.primary} onPress={() => setReview(true)}><Text style={s.primaryText}>{en ? 'Review changes' : 'Xem lại thay đổi'}</Text></Pressable>
      <Pressable style={s.link} onPress={() => setEditing(false)}><Text style={s.linkText}>{en ? 'Cancel' : 'Hủy'}</Text></Pressable>
    </>}
  </>);
}

const s = StyleSheet.create({
  background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' },
  header: { height: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 19, paddingRight: 105, gap: 7 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  back: { fontSize: 32, color: '#20BFA5', lineHeight: 36 }, head: { flex: 1, minWidth: 0, fontSize: 18, lineHeight: 23, fontFamily: 'LatoBold', color: ink },
  headerIconButton: { position: 'absolute', right: 105, top: 11, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  helpCircle: { width: 18, height: 18, borderWidth: 1.5, borderColor: green, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  helpGlyph: { fontSize: 12, lineHeight: 15, color: green, fontFamily: 'LatoBold' },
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
  prototypeSecondary: { minHeight: 48, borderRadius: 15, backgroundColor: '#EDF5EF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, marginTop: 10 }, prototypeSecondaryText: { color: '#285E4C', fontFamily: 'LatoBold', fontSize: 16, lineHeight: 23, textAlign: 'center' }, prototypeGhost: { minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, marginTop: 4 }, prototypeGhostText: { color: '#096957', fontFamily: 'LatoBold', fontSize: 15, lineHeight: 22, textAlign: 'center' },
  danger: { borderWidth: 1, borderColor: '#E4CBC8', backgroundColor: '#FFFFFF', borderRadius: 15, minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 }, dangerText: { color: '#A63D3D', fontFamily: 'LatoBold', fontSize: 13 },
  revokeDanger: { minHeight: 46, backgroundColor: '#B94B45', borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 14 }, revokeDangerText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 13 },
  label: { fontSize: 12, color: '#657C70', fontFamily: 'LatoRegular', marginTop: 14, marginBottom: 7 }, input: { minHeight: 47, borderWidth: 1, borderColor: '#DFE9E3', borderRadius: 13, paddingHorizontal: 13, color: ink, backgroundColor: '#FFFFFF', fontSize: 14 },
  permission: { minHeight: 45, borderBottomWidth: 1, borderBottomColor: '#EEF2EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 7 },
  permissionText: { fontSize: 13, color: '#526D63', flex: 1, paddingRight: 10 }, checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1.5, borderColor: '#B8CBC0', alignItems: 'center', justifyContent: 'center' }, checkboxOn: { backgroundColor: green, borderColor: green }, checkmark: { color: '#FFFFFF', fontSize: 13, fontFamily: 'LatoBold' },
  link: { alignItems: 'center', padding: 10 }, linkText: { color: green, fontFamily: 'LatoBold', fontSize: 13 },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, backgroundColor: '#183C3575', justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26 }, dialog: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 20, borderWidth: 1, borderColor: '#EDF1ED' }, dialogTitle: { fontSize: 19, lineHeight: 27, color: ink, fontFamily: 'LatoBold', marginBottom: 12 }, sheetHandle: { width: 40, height: 5, borderRadius: 5, backgroundColor: '#DCE8E1', alignSelf: 'center', marginBottom: 20 }, popupEyebrow: { color: '#496B58', fontSize: 12, letterSpacing: 1, fontFamily: 'LatoBold', marginBottom: 8, textTransform: 'uppercase' }, popupRow: { minHeight: 40, borderBottomWidth: 1, borderBottomColor: '#EFF3EF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, popupLabel: { color: '#738781', fontSize: 12 }, popupValue: { color: ink, fontSize: 12, fontFamily: 'LatoBold' },
  historyAction: { backgroundColor: 'transparent', borderRadius: 0, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowTitle: { fontSize: 13, color: ink, fontFamily: 'LatoBold' }, rowSubtitle: { fontSize: 11, color: '#738781', fontFamily: 'LatoRegular', marginTop: 3 }, chevron: { fontSize: 22, color: '#A1B1A7' },
  largeIcon: { width: 58, height: 58, borderRadius: 29, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F7EE', marginBottom: 14 }, mailGlyph: { fontSize: 26, color: green },
  notice: { backgroundColor: '#F4F8F5', borderRadius: 12, padding: 12, marginTop: 12 }, inviteCode: { backgroundColor: '#F4FAF6', padding: 12, borderRadius: 12, marginTop: 13 }, code: { fontSize: 16, color: green, fontFamily: 'LatoBold', letterSpacing: 1, marginTop: 4 },
  sharedRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' }, metricSelected: { backgroundColor: '#E5F5EE', borderRadius: 10, paddingHorizontal: 8 },
});
