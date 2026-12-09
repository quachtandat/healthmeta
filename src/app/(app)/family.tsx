import { useCallback, useState } from 'react';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { Alert, Image, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Invite = { name: string; email: string; code: string; scopes: string[]; status: 'pending' | 'accepted' | 'active' | 'declined' | 'canceled' | 'revoked' | 'left' };
type HealthEntry = { id: string; metric: string; value: string; unit: string; date: string; time: string; source: string; actor: string };
type FamilyScreenStep = 'home' | 'invite' | 'review' | 'share' | 'recipient' | 'confirm';
const ink = '#334844';
const green = '#087B68';
const PROTOTYPE_DATE = '2026-10-27';

export default function FamilyScreen() {
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.userId === 'prototype-minh';
  const ownerId = 'prototype-mai';
  const storage = 'HEALMATA_FAMILY_SHARED_INVITE';
  const [invite, setInvite] = useState<Invite | null>(null);
  const [acceptConfirm, setAcceptConfirm] = useState(false);
  const [step, setStep] = useState<FamilyScreenStep>('home');
  const [name, setName] = useState('Minh');
  const [email, setEmail] = useState('minh@example.com');
  const [schedule, setSchedule] = useState(true);
  const [medicine, setMedicine] = useState(true);
  const [health, setHealth] = useState(true);
  const [write, setWrite] = useState(false);
  const [edit, setEdit] = useState(false);
  const [sharedView, setSharedView] = useState(false);
  const [sharedEntries, setSharedEntries] = useState<HealthEntry[]>([]);

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(storage);
      const saved = raw ? JSON.parse(raw) as Partial<Invite> : null;
      const next = saved ? {
        ...saved,
        code: saved.code || 'HM-MAI-MINH-01',
        scopes: saved.scopes || [],
        status: saved.status || 'pending',
      } as Invite : null;
      setInvite(next);
      if (isCaregiver) {
        if (next?.status === 'active') {
          setSharedView(true);
          try {
            const healthRaw = await SecureStore.getItemAsync(`HEALMATA_HEALTH_${ownerId}`);
            setSharedEntries(healthRaw ? JSON.parse(healthRaw) : []);
          } catch { setSharedEntries([]); }
        } else {
          setSharedView(false);
          setStep('recipient');
        }
      } else {
        setSharedView(false);
        setStep('home');
      }
    } catch {
      setInvite(null);
      if (isCaregiver) { setSharedView(false); setStep('recipient'); }
    }
  }, [storage, isCaregiver]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const persistInvite = async (next: Invite | null) => {
    setInvite(next);
    if (next) await SecureStore.setItemAsync(storage, JSON.stringify(next));
    else await SecureStore.deleteItemAsync(storage);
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
    const next: Invite = { name: name.trim(), email: email.trim().toLocaleLowerCase(), code: `HM-${Date.now().toString(36).toUpperCase()}`, scopes: selectedScopes(), status: 'pending' };
    await persistInvite(next);
    setStep('share');
  };
  const acceptInvite = async () => {
    if (!invite) return;
    await persistInvite({ ...invite, status: 'accepted' });
    setAcceptConfirm(false);
  };
  const activateInvite = async () => {
    if (!invite || invite.status !== 'accepted') {
      Alert.alert(en ? 'Invitation not accepted' : 'Chưa thể kích hoạt', en ? 'The recipient must accept before access is activated.' : 'Người nhận cần chấp nhận lời mời trước khi kích hoạt.');
      return;
    }
    await persistInvite({ ...invite, status: 'active' });
    setStep('home');
  };
  const cancelInvite = async () => {
    if (!invite || !['pending', 'accepted'].includes(invite.status)) return;
    await persistInvite({ ...invite, status: 'canceled' });
    setStep('home');
  };
  const declineInvite = async () => {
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
    : (en ? 'Confirm recipient' : 'Xác nhận người nhận');

  const goBack = () => {
    if (sharedView) { setSharedView(false); setStep(isCaregiver ? 'recipient' : 'home'); return; }
    if (step === 'review') setStep('invite');
    else if (step === 'invite' || step === 'share') setStep('home');
    else if (step === 'recipient') setStep(isCaregiver ? 'share' : 'home');
    else if (step === 'confirm') setStep('home');
    else router.back();
  };

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={s.background}>
      <SafeAreaView style={s.safe} edges={[]}>
        <View style={s.header}>
          <Pressable onPress={goBack}><Text style={s.back}>‹</Text></Pressable>
          <Text style={s.head}>{headerTitle}</Text>
          <View style={{ width: 30 }} />
          <LanguagePicker placement="home" />
        </View>
        <AppProfileStrip />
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
            <AccessControls scopes={invite.scopes} en={en} recipient onSave={() => undefined} onLeave={() => { void persistInvite({ ...invite, status: 'left' }); setSharedView(false); setStep('recipient'); }} />
          </> : null}

          {!sharedView && !isCaregiver && step === 'home' && <>
            <View style={s.hero}>
              <Image source={require('../../assets/healmata-mascot.png')} style={s.mascot} resizeMode="contain" />
              <View style={{ flex: 1 }}>
                <Text style={s.heroTitle}>{en ? 'Care together, with clear permissions' : 'Chăm sóc cùng người thân'}</Text>
                <Text style={s.muted}>{en ? 'You choose what to share and can change it any time.' : 'Bạn chọn dữ liệu và quyền chia sẻ.'}</Text>
              </View>
            </View>
            <Pressable onPress={() => { setName('Minh'); setEmail('minh@example.com'); setSchedule(true); setMedicine(true); setHealth(true); setWrite(false); setEdit(false); setStep('invite'); }}>
              <ImageBackground source={require('../../assets/cta-gradient.png')} resizeMode="stretch" style={s.gradientButton}>
                <Text style={s.gradientButtonText}>{en ? '+ Invite a family member' : '+ Mời người thân'}</Text>
              </ImageBackground>
            </Pressable>
            <Text style={s.section}>{en ? 'Sharing' : 'Đang chia sẻ'}</Text>
            <View style={s.card}>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>Minh · {en ? 'Son' : 'Con trai'}</Text>
                  <Text style={s.muted}>{invite ? invite.email : (en ? 'No invitation yet' : 'Chưa có lời mời')}</Text>
                </View>
                <View style={[s.badge, invite?.status === 'active' && s.badgeOn]}>
                  <Text style={s.badgeText}>{invite?.status === 'active' ? (en ? 'Active' : 'Quyền đang hiệu lực') : invite?.status === 'accepted' ? (en ? 'Awaiting owner' : 'Chờ chủ hồ sơ xác nhận') : invite?.status === 'pending' ? (en ? 'Pending' : 'Lời mời đang chờ') : invite?.status === 'declined' ? (en ? 'Declined' : 'Đã từ chối') : invite?.status === 'canceled' ? (en ? 'Canceled' : 'Đã hủy') : (en ? 'Not shared' : 'Chưa chia sẻ')}</Text>
                </View>
              </View>
              {invite && ['pending', 'accepted', 'active'].includes(invite.status) && <Pressable style={s.historyAction} onPress={() => setStep(invite.status === 'accepted' ? 'confirm' : invite.status === 'active' ? 'home' : 'share')}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{en ? 'Invitation details' : 'Chi tiết lời mời'}</Text>
                  <Text style={s.rowSubtitle}>{en ? 'Review the current invitation status.' : 'Xem trạng thái lời mời và quyền chia sẻ.'}</Text>
                </View><Text style={s.chevron}>›</Text>
              </Pressable>}
              {invite?.status === 'accepted' && <Pressable style={s.primary} onPress={() => setStep('confirm')}><Text style={s.primaryText}>{en ? 'Confirm the correct recipient' : 'Xác nhận đúng người nhận'}</Text></Pressable>}
              
            </View>
            <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Received invitations' : 'Lời mời nhận được'}</Text>
              {invite && ['pending', 'accepted'].includes(invite.status) ? <Pressable style={s.historyAction} onPress={() => setStep('recipient')}>
                <View style={{ flex: 1 }}><Text style={s.rowTitle}>{en ? 'Ngoc Mai shared with you' : 'Ngọc Mai chia sẻ cho bạn'}</Text><Text style={s.rowSubtitle}>{en ? 'Respond using the recipient view.' : 'Phản hồi bằng đúng tài khoản người nhận.'}</Text></View><Text style={s.chevron}>›</Text>
              </Pressable> : <Text style={s.muted}>{en ? 'No invitation has been received.' : 'Chưa có lời mời được gửi đến.'}</Text>}
            </View>
          </>}

          {!sharedView && !isCaregiver && step === 'invite' && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'What would you like to share?' : 'Bạn muốn chia sẻ gì?'}</Text>
            <Text style={s.label}>{en ? 'Recipient' : 'Người nhận'}</Text>
            <TextInput value={name} onChangeText={setName} placeholder="Minh" style={s.input} />
            <Text style={s.label}>{en ? 'Recipient email' : 'Email người nhận'}</Text>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="minh@example.com" style={s.input} />
            <Text style={s.sectionSmall}>{en ? 'Choose permissions' : 'Chọn quyền chia sẻ'}</Text>
            <Permission label={en ? 'View medication schedules' : 'Xem lịch thuốc'} value={schedule} onChange={setSchedule} />
            <Permission label={en ? 'View medication records' : 'Xem ghi nhận thuốc'} value={medicine} onChange={setMedicine} />
            <Permission label={en ? 'View health records' : 'Xem dữ liệu sức khỏe'} value={health} onChange={setHealth} />
            <Permission label={en ? 'Allow entries on your behalf' : 'Cho phép nhập hộ'} value={write} onChange={setWrite} />
            <Permission label={en ? 'Allow amendments' : 'Cho phép hiệu chỉnh'} value={edit} onChange={setEdit} />
            <Text style={s.muted}>{en ? 'Sharing is one-way from Ngoc Mai to Minh; your data is not shared back.' : 'Quyền chỉ theo chiều Ngọc Mai → Minh, không tự chia sẻ ngược.'}</Text>
            <Pressable style={s.primary} onPress={create}><Text style={s.primaryText}>{en ? 'Review invitation' : 'Xem lại lời mời'}</Text></Pressable>
          </View>}

          {!sharedView && !isCaregiver && step === 'review' && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'Ngoc Mai →' : 'Ngọc Mai →'} {name || 'Minh'}</Text>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Recipient' : 'Người nhận'}</Text><Text style={s.answerText}>{email || 'minh@example.com'}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Data' : 'Dữ liệu'}</Text><Text style={s.answerText}>{selectedScopes().filter(scope => !scope.toLowerCase().includes('enter') && !scope.toLowerCase().includes('amend') && !scope.includes('nhập') && !scope.includes('hiệu chỉnh')).join(', ') || (en ? 'No data selected' : 'Chưa chọn dữ liệu')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'On your behalf' : 'Nhập hộ'}</Text><Text style={s.answerText}>{write ? (en ? 'Allowed' : 'Cho phép') : (en ? 'Not allowed' : 'Không cho phép')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Activation' : 'Kích hoạt'}</Text><Text style={s.answerText}>{en ? 'Minh accepts → Mai confirms the recipient' : 'Minh nhận → Mai xác nhận đúng người'}</Text></View>
            <Pressable style={s.primary} onPress={() => void createInvite()}><Text style={s.primaryText}>{en ? 'Create invitation' : 'Tạo lời mời'}</Text></Pressable>
            <Pressable style={s.link} onPress={() => setStep('invite')}><Text style={s.linkText}>{en ? 'Back to permissions' : 'Quay lại chọn quyền'}</Text></Pressable>
          </View>}

          {!sharedView && !isCaregiver && step === 'share' && invite && <View style={s.card}>
            <View style={s.largeIcon}><Text style={s.mailGlyph}>✉</Text></View>
            <Text style={s.cardTitle}>{en ? 'Invitation created' : 'Đã tạo lời mời'}</Text>
            <View style={s.badge}><Text style={s.badgeText}>{invite.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận') : (en ? 'Awaiting Minh response' : 'Chờ Minh phản hồi')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Invitation reference' : 'Mã tham chiếu lời mời'}</Text><Text selectable style={s.answerText}>{invite.code}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Recipient' : 'Người nhận'}</Text><Text style={s.answerText}>{invite.email}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Access' : 'Trạng thái quyền'}</Text><Text style={s.answerText}>{en ? 'No data access yet' : 'Chưa cấp quyền dữ liệu'}</Text></View>
            <Pressable style={s.primary} onPress={() => setStep('recipient')}><Text style={s.primaryText}>{en ? 'Open recipient step' : 'Mở bước người nhận'}</Text></Pressable>
            <Pressable style={s.secondary} onPress={() => void Share.share({ message: `${en ? 'HealMata invitation reference' : 'Mã lời mời HealMata'}: ${invite.code}` })}><Text style={s.secondaryText}>{en ? 'Share invitation reference' : 'Sao chép / chia sẻ mã lời mời'}</Text></Pressable>
            <Pressable style={s.link} onPress={() => Alert.alert(en ? 'Cancel invitation?' : 'Hủy lời mời?', en ? 'The pending invitation will be canceled.' : 'Lời mời đang chờ sẽ bị hủy.', [{ text: en ? 'Keep' : 'Giữ lại', style: 'cancel' }, { text: en ? 'Cancel invitation' : 'Hủy lời mời đang chờ', style: 'destructive', onPress: () => void cancelInvite() }])}><Text style={s.linkText}>{en ? 'Cancel pending invitation' : 'Hủy lời mời đang chờ'}</Text></Pressable>
            <Text style={s.muted}>{en ? 'This is a local prototype flow; no invitation is sent to a real account.' : 'Đây là luồng mô phỏng trên thiết bị; chưa gửi lời mời đến tài khoản thật.'}</Text>
          </View>}

          {!sharedView && isCaregiver && !invite && <View style={s.card}><Text style={s.cardTitle}>{en ? 'No invitation received' : 'Chưa có lời mời được gửi đến'}</Text><Text style={s.muted}>{en ? 'When Ngoc Mai sends an invitation, it will appear here.' : 'Khi Ngọc Mai gửi lời mời, nội dung sẽ xuất hiện tại đây.'}</Text></View>}
          {!sharedView && isCaregiver && (invite?.status === 'revoked' || invite?.status === 'left' || invite?.status === 'declined' || invite?.status === 'canceled') && <View style={s.card}><Text style={s.cardTitle}>{en ? 'Access has ended' : 'Quyền truy cập đã dừng'}</Text><Text style={s.muted}>{en ? 'Shared data is no longer available.' : 'Dữ liệu được chia sẻ không còn khả dụng.'}</Text></View>}
          {!sharedView && step === 'recipient' && invite && ['pending', 'accepted', 'active'].includes(invite.status) && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'Ngoc Mai wants to share with you' : 'Ngọc Mai muốn chia sẻ với bạn'}</Text>
            <Text style={s.muted}>{en ? 'Recipient account: ' + invite.email : 'Tài khoản nhận: ' + invite.email}</Text>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Sharing direction' : 'Chiều chia sẻ'}</Text><Text style={s.answerText}>Ngọc Mai → Minh</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Medication schedules' : 'Lịch thuốc'}</Text><Text style={s.answerText}>{hasScope(en ? 'Medication schedules' : 'Lịch thuốc') ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Health' : 'Sức khỏe'}</Text><Text style={s.answerText}>{hasScope(en ? 'Health records' : 'sức khỏe') ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'On your behalf' : 'Nhập hộ'}</Text><Text style={s.answerText}>{hasScope(en ? 'on your behalf' : 'nhập hộ') ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép')}</Text></View>
            <View style={s.notice}><Text style={s.muted}>{invite.status === 'accepted' ? (en ? 'You accepted. Waiting for Ngoc Mai to confirm the correct recipient.' : 'Bạn đã nhận lời. Đang chờ Ngọc Mai xác nhận đúng người.') : (en ? 'Accepting does not open data until the owner confirms the recipient.' : 'Chấp nhận chưa tự mở dữ liệu trước bước xác nhận của chủ hồ sơ.')}</Text></View>
            {invite.status === 'pending' ? <>
              <Pressable style={s.primary} onPress={() => setAcceptConfirm(true)}><Text style={s.primaryText}>{en ? 'Accept invitation' : 'Chấp nhận lời mời'}</Text></Pressable>
              <Pressable style={s.link} onPress={() => void declineInvite()}><Text style={s.linkText}>{en ? 'Decline' : 'Từ chối'}</Text></Pressable>
            </> : <Pressable style={s.primary} onPress={() => { if(invite.status==='active') void openSharedProfile(); else setStep('confirm'); }}><Text style={s.primaryText}>{invite.status==='active' ? (en ? 'Open shared profile' : 'Mở dữ liệu được chia sẻ') : (en ? 'Return to owner confirmation' : 'Về bước chủ hồ sơ xác nhận')}</Text></Pressable>}
          </View>}

          {!sharedView && !isCaregiver && step === 'confirm' && invite && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'Is this Minh?' : 'Có đúng là Minh?'}</Text>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Accepted account' : 'Tài khoản đã nhận'}</Text><Text style={s.answerText}>{invite.email.replace(/^(.).+(@.*)$/, '$1***$2')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Display name' : 'Tên hiển thị'}</Text><Text style={s.answerText}>{invite.name}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Data owner' : 'Dữ liệu của'}</Text><Text style={s.answerText}>{user?.fullName || 'Ngọc Mai'}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Permissions to review' : 'Quyền được xem lại'}</Text><Text style={s.answerText}>{invite.scopes.join(' / ')}</Text></View>
            <Text style={s.muted}>{en ? 'Compare directly with the person you intend to share with before activating access.' : 'Đối chiếu trực tiếp với người bạn muốn chia sẻ trước khi kích hoạt.'}</Text>
            <Pressable style={s.primary} onPress={() => void activateInvite()}><Text style={s.primaryText}>{en ? 'Correct person, activate sharing' : 'Đúng người, kích hoạt chia sẻ'}</Text></Pressable>
            <Pressable style={s.danger} onPress={() => void cancelInvite()}><Text style={s.dangerText}>{en ? 'Wrong recipient, cancel invitation' : 'Nhận nhầm, hủy lời mời'}</Text></Pressable>
          </View>}

          {!sharedView && !isCaregiver && invite?.status === 'active' && step === 'home' && <AccessControls key={invite.scopes.join('|')} scopes={invite.scopes} en={en} recipient={false} onSave={scopes => void persistInvite({ ...invite, scopes })} onLeave={() => { void persistInvite({ ...invite, status: 'revoked' }); }} />}
        </ScrollView>
        {acceptConfirm && <View style={s.overlay}><View style={s.dialog}><Text style={s.dialogTitle}>{en ? 'Accept sharing from Ngoc Mai?' : 'Nhận chia sẻ từ Ngọc Mai?'}</Text><Text style={s.muted}>{en ? 'You are using the Minh account. Only the permissions shown will be received; your data will not be shared back.' : 'Bạn đang dùng tài khoản Minh. Chỉ nhận các quyền đã xem; không chia sẻ dữ liệu của bạn theo chiều ngược.'}</Text><Pressable style={s.primary} onPress={() => void acceptInvite()}><Text style={s.primaryText}>{en ? 'Accept' : 'Chấp nhận'}</Text></Pressable><Pressable style={s.secondary} onPress={() => setAcceptConfirm(false)}><Text style={s.secondaryText}>{en ? 'Go back' : 'Quay lại'}</Text></Pressable></View></View>}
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
  header: { height: 66, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 19 },
  back: { fontSize: 34, color: green, lineHeight: 38 }, head: { flex: 1, fontSize: 21, fontFamily: 'LatoBold', color: ink },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 22 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14, paddingHorizontal: 2, minHeight: 82 },
  mascot: { width: 74, height: 78, flexShrink: 0 },
  heroTitle: { fontSize: 16, lineHeight: 23, fontFamily: 'LatoBold', color: ink, marginBottom: 6 },
  muted: { fontSize: 13, lineHeight: 20, color: '#738781', fontFamily: 'LatoRegular', marginTop: 5 },
  primary: { minHeight: 46, backgroundColor: '#20BFA5', borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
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
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, backgroundColor: '#183C355C', justifyContent: 'flex-end', paddingHorizontal: 10, paddingBottom: 26 }, dialog: { backgroundColor: '#FFFFFF', borderRadius: 26, padding: 22, borderWidth: 1, borderColor: '#EDF1ED' }, dialogTitle: { fontSize: 18, lineHeight: 26, color: ink, fontFamily: 'LatoBold', marginBottom: 8 },
  historyAction: { backgroundColor: 'transparent', borderRadius: 0, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowTitle: { fontSize: 13, color: ink, fontFamily: 'LatoBold' }, rowSubtitle: { fontSize: 11, color: '#738781', fontFamily: 'LatoRegular', marginTop: 3 }, chevron: { fontSize: 22, color: '#A1B1A7' },
  largeIcon: { width: 58, height: 58, borderRadius: 29, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F7EE', marginBottom: 14 }, mailGlyph: { fontSize: 26, color: green },
  notice: { backgroundColor: '#F4F8F5', borderRadius: 12, padding: 12, marginTop: 12 }, inviteCode: { backgroundColor: '#F4FAF6', padding: 12, borderRadius: 12, marginTop: 13 }, code: { fontSize: 16, color: green, fontFamily: 'LatoBold', letterSpacing: 1, marginTop: 4 },
  sharedRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' }, metricSelected: { backgroundColor: '#E5F5EE', borderRadius: 10, paddingHorizontal: 8 },
});
