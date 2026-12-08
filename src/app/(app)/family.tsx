import { useCallback, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

type Invite = { name: string; email: string; code: string; scopes: string[]; status: 'pending' | 'accepted' | 'active' | 'revoked' | 'left' };
type HealthEntry = { id: string; metric: string; value: string; unit: string; date: string; time: string; source: string; actor: string };
type FamilyScreenStep = 'home' | 'invite' | 'review' | 'share' | 'recipient' | 'confirm';
const ink = '#334844';
const green = '#167C70';
const PROTOTYPE_DATE = '2026-10-27';

export default function FamilyScreen() {
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const storage = `HEALMATA_FAMILY_${user?.userId || 'local'}`;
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
  const [proxyStage, setProxyStage] = useState<'none' | 'form' | 'review'>('none');
  const [proxyMetric, setProxyMetric] = useState(en ? 'Blood pressure' : 'Huyết áp');
  const [proxyValue, setProxyValue] = useState('');
  const [proxyTime, setProxyTime] = useState('09:30');

  const load = useCallback(async () => {
    try {
      const raw = await SecureStore.getItemAsync(storage);
      const saved = raw ? JSON.parse(raw) as Partial<Invite> : null;
      setInvite(saved ? {
        ...saved,
        code: saved.code || 'HM-MAI-MINH-01',
        scopes: saved.scopes || [],
        status: saved.status || 'pending',
      } as Invite : null);
    } catch { setInvite(null); }
  }, [storage]);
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
    setProxyStage('none');
    if (user?.userId) {
      try {
        const raw = await SecureStore.getItemAsync(`HEALMATA_HEALTH_${user.userId}`);
        setSharedEntries(raw ? JSON.parse(raw) : []);
      } catch { setSharedEntries([]); }
    }
  };
  const saveProxyEntry = async () => {
    if (!user?.userId) return;
    const entry: HealthEntry = {
      id: String(Date.now()), metric: proxyMetric, value: proxyValue,
      unit: proxyMetric === 'Huyết áp' || proxyMetric === 'Blood pressure' ? 'mmHg' : proxyMetric === 'Nhịp tim' || proxyMetric === 'Heart rate' ? 'bpm' : proxyMetric === 'Cân nặng' || proxyMetric === 'Weight' ? 'kg' : '°C',
      time: proxyTime, source: en ? 'Family member entry' : 'Người thân nhập hộ',
      date: PROTOTYPE_DATE, actor: invite?.name || 'Minh',
    };
    const next = [entry, ...sharedEntries];
    setSharedEntries(next);
    await SecureStore.setItemAsync(`HEALMATA_HEALTH_${user.userId}`, JSON.stringify(next));
    setProxyStage('none');
    setProxyValue('');
  };
  const create = () => setStep('review');
  const createInvite = async () => {
    const next: Invite = { name: name.trim() || 'Minh', email: email.trim() || 'minh@example.com', code: 'HM-MAI-MINH-01', scopes: selectedScopes(), status: 'pending' };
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
    await persistInvite(null);
    setStep('home');
  };

  const headerTitle = sharedView
    ? (en ? 'Shared profile' : 'Hồ sơ được chia sẻ')
    : step === 'home' ? (en ? 'Family & sharing' : 'Gia đình và kết nối')
    : step === 'invite' ? (en ? 'Invite family member' : 'Mời người thân')
    : step === 'review' ? (en ? 'Review invitation' : 'Xem lại lời mời')
    : step === 'share' ? (en ? 'Your invitation' : 'Lời mời của bạn')
    : step === 'recipient' ? (en ? 'Connection invitation' : 'Lời mời kết nối')
    : (en ? 'Confirm recipient' : 'Xác nhận người nhận');

  const goBack = () => {
    if (sharedView) {
      if (proxyStage !== 'none') setProxyStage('none');
      else setSharedView(false);
      return;
    }
    if (step === 'review') setStep('invite');
    else if (step === 'invite' || step === 'share') setStep('home');
    else if (step === 'recipient') setStep('share');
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
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          {sharedView && invite?.status === 'active' ? <>
            <View style={s.hero}>
              <Text style={s.heroTitle}>{user?.fullName || 'Ngọc Mai'}</Text>
              <Text style={s.muted}>{en ? `You are viewing the profile shared with ${invite.name}.` : `Bạn đang xem hồ sơ được chia sẻ với ${invite.name}.`}</Text>
            </View>
            <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Access scope' : 'Phạm vi được cấp'}</Text>
              {invite.scopes.map(scope => <Text key={scope} style={s.scope}>✓  {scope}</Text>)}
            </View>
            {hasScope(en ? 'Medication schedules' : 'Lịch thuốc') && <Pressable style={s.card} onPress={() => router.push('/medications')}>
              <Text style={s.cardTitle}>{en ? 'Medication schedules' : 'Lịch thuốc'}</Text>
              <Text style={s.muted}>{en ? 'Open schedules available to this profile.' : 'Mở danh sách lịch thuốc của hồ sơ được chia sẻ.'}</Text>
            </Pressable>}
            {hasScope(en ? 'Health records' : 'sức khỏe') && <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Recent health entries' : 'Ghi nhận sức khỏe gần đây'}</Text>
              {sharedEntries.slice(0, 5).map((entry, index) => <View key={entry.id || index} style={s.sharedRow}>
                <Text style={s.cardTitle}>{entry.metric}</Text>
                <Text style={s.muted}>{entry.value} {entry.unit} · {entry.date} · {entry.time}</Text>
                <Text style={s.muted}>{entry.source} · {entry.actor}</Text>
              </View>)}
              {!sharedEntries.length && <Text style={s.muted}>{en ? 'No health records are available.' : 'Chưa có ghi nhận sức khỏe.'}</Text>}
            </View>}
            {hasScope(en ? 'on your behalf' : 'nhập hộ') && hasScope(en ? 'Health records' : 'sức khỏe') && proxyStage === 'none' && <Pressable style={s.primary} onPress={() => setProxyStage('form')}>
              <Text style={s.primaryText}>{en ? 'Add a health measurement' : 'Nhập số đo hộ'}</Text>
            </Pressable>}
            {proxyStage === 'form' && <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Measurement for the shared profile' : 'Nhập số đo cho hồ sơ được chia sẻ'}</Text>
              {(en ? ['Blood pressure', 'Heart rate', 'Weight', 'Temperature'] : ['Huyết áp', 'Nhịp tim', 'Cân nặng', 'Nhiệt độ']).map(metricName => <Pressable key={metricName} onPress={() => setProxyMetric(metricName)} style={[s.permission, proxyMetric === metricName && s.metricSelected]}>
                <Text style={s.permissionText}>{metricName}</Text><Text style={s.muted}>{proxyMetric === metricName ? '✓' : ''}</Text>
              </Pressable>)}
              <Text style={s.label}>{en ? 'Value' : 'Giá trị'} · {proxyMetric === 'Huyết áp' || proxyMetric === 'Blood pressure' ? 'mmHg' : proxyMetric === 'Nhịp tim' || proxyMetric === 'Heart rate' ? 'bpm' : proxyMetric === 'Cân nặng' || proxyMetric === 'Weight' ? 'kg' : '°C'}</Text>
              <TextInput value={proxyValue} onChangeText={setProxyValue} placeholder={proxyMetric === 'Huyết áp' || proxyMetric === 'Blood pressure' ? '118 / 76' : '72'} style={s.input} />
              <Text style={s.label}>{en ? 'Measurement time' : 'Thời điểm đo'}</Text>
              <TextInput value={proxyTime} onChangeText={setProxyTime} style={s.input} />
              <Pressable style={s.primary} onPress={() => { if (!proxyValue.trim()) { Alert.alert(en ? 'Enter a value' : 'Nhập giá trị'); return; } setProxyStage('review'); }}>
                <Text style={s.primaryText}>{en ? 'Review measurement' : 'Xem lại số đo'}</Text>
              </Pressable>
            </View>}
            {proxyStage === 'review' && <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Review before saving' : 'Xem lại trước khi lưu'}</Text>
              <Text style={s.scope}>{proxyMetric} · {proxyValue} · {proxyTime}</Text>
              <Text style={s.muted}>{en ? `Entered by ${invite.name} for ${user?.fullName || 'the profile owner'}.` : `Người nhập: ${invite.name} · Hồ sơ: ${user?.fullName || 'chủ hồ sơ'}.`}</Text>
              <Pressable style={s.primary} onPress={() => void saveProxyEntry()}><Text style={s.primaryText}>{en ? 'Save measurement' : 'Xác nhận lưu số đo'}</Text></Pressable>
            </View>}
          </> : null}

          {!sharedView && step === 'home' && <>
            <View style={s.hero}>
              <Text style={s.heroTitle}>{en ? 'Care together, with clear permissions' : 'Chăm sóc cùng người thân'}</Text>
              <Text style={s.muted}>{en ? 'You choose what to share and can change it any time.' : 'Bạn chọn dữ liệu và quyền chia sẻ.'}</Text>
            </View>
            <Pressable style={s.primary} onPress={() => { setName('Minh'); setEmail('minh@example.com'); setSchedule(true); setMedicine(true); setHealth(true); setWrite(false); setEdit(false); setStep('invite'); }}>
              <Text style={s.primaryText}>{en ? '+ Invite a family member' : '+ Mời người thân'}</Text>
            </Pressable>
            <Text style={s.section}>{en ? 'Sharing' : 'Đang chia sẻ'}</Text>
            <View style={s.card}>
              <View style={s.row}>
                <View style={{ flex: 1 }}>
                  <Text style={s.cardTitle}>Minh · {en ? 'Son' : 'Con trai'}</Text>
                  <Text style={s.muted}>{invite ? invite.email : (en ? 'No invitation yet' : 'Chưa có lời mời')}</Text>
                </View>
                <View style={[s.badge, invite?.status === 'active' && s.badgeOn]}>
                  <Text style={s.badgeText}>{invite?.status === 'active' ? (en ? 'Active' : 'Quyền đang hiệu lực') : invite?.status === 'accepted' ? (en ? 'Awaiting owner' : 'Chờ chủ hồ sơ xác nhận') : invite?.status === 'pending' ? (en ? 'Pending' : 'Lời mời đang chờ') : (en ? 'Not shared' : 'Chưa chia sẻ')}</Text>
                </View>
              </View>
              {invite && invite.status !== 'revoked' && invite.status !== 'left' && <Pressable style={s.historyAction} onPress={() => setStep(invite.status === 'accepted' ? 'confirm' : invite.status === 'active' ? 'home' : 'share')}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{en ? 'Invitation details' : 'Chi tiết lời mời'}</Text>
                  <Text style={s.rowSubtitle}>{en ? 'Review the current invitation status.' : 'Xem trạng thái lời mời và quyền chia sẻ.'}</Text>
                </View><Text style={s.chevron}>›</Text>
              </Pressable>}
              {invite?.status === 'accepted' && <Pressable style={s.primary} onPress={() => setStep('confirm')}><Text style={s.primaryText}>{en ? 'Confirm the correct recipient' : 'Xác nhận đúng người nhận'}</Text></Pressable>}
              {invite?.status === 'active' && <Pressable style={s.primary} onPress={() => void openSharedProfile()}><Text style={s.primaryText}>{en ? 'Open shared profile' : 'Mở hồ sơ được chia sẻ'}</Text></Pressable>}
            </View>
            <View style={s.card}>
              <Text style={s.cardTitle}>{en ? 'Received invitations' : 'Lời mời nhận được'}</Text>
              {invite && invite.status !== 'active' && invite.status !== 'revoked' && invite.status !== 'left' ? <Pressable style={s.historyAction} onPress={() => setStep('recipient')}>
                <View style={{ flex: 1 }}><Text style={s.rowTitle}>{en ? 'Ngoc Mai shared with you' : 'Ngọc Mai chia sẻ cho bạn'}</Text><Text style={s.rowSubtitle}>{en ? 'Respond using the recipient view.' : 'Phản hồi bằng đúng tài khoản người nhận.'}</Text></View><Text style={s.chevron}>›</Text>
              </Pressable> : <Text style={s.muted}>{en ? 'No invitation has been received.' : 'Chưa có lời mời được gửi đến.'}</Text>}
            </View>
          </>}

          {!sharedView && step === 'invite' && <View style={s.card}>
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

          {!sharedView && step === 'review' && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'Ngoc Mai →' : 'Ngọc Mai →'} {name || 'Minh'}</Text>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Recipient' : 'Người nhận'}</Text><Text style={s.answerText}>{email || 'minh@example.com'}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Data' : 'Dữ liệu'}</Text><Text style={s.answerText}>{selectedScopes().filter(scope => !scope.toLowerCase().includes('enter') && !scope.toLowerCase().includes('amend') && !scope.includes('nhập') && !scope.includes('hiệu chỉnh')).join(', ') || (en ? 'No data selected' : 'Chưa chọn dữ liệu')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'On your behalf' : 'Nhập hộ'}</Text><Text style={s.answerText}>{write ? (en ? 'Allowed' : 'Cho phép') : (en ? 'Not allowed' : 'Không cho phép')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Activation' : 'Kích hoạt'}</Text><Text style={s.answerText}>{en ? 'Minh accepts → Mai confirms the recipient' : 'Minh nhận → Mai xác nhận đúng người'}</Text></View>
            <Pressable style={s.primary} onPress={() => void createInvite()}><Text style={s.primaryText}>{en ? 'Create invitation' : 'Tạo lời mời'}</Text></Pressable>
            <Pressable style={s.link} onPress={() => setStep('invite')}><Text style={s.linkText}>{en ? 'Back to permissions' : 'Quay lại chọn quyền'}</Text></Pressable>
          </View>}

          {!sharedView && step === 'share' && invite && <View style={s.card}>
            <View style={s.largeIcon}><Text style={s.mailGlyph}>✉</Text></View>
            <Text style={s.cardTitle}>{en ? 'Invitation created' : 'Đã tạo lời mời'}</Text>
            <View style={s.badge}><Text style={s.badgeText}>{invite.status === 'accepted' ? (en ? 'Awaiting owner confirmation' : 'Chờ chủ hồ sơ xác nhận') : (en ? 'Awaiting Minh response' : 'Chờ Minh phản hồi')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Invitation code (long press to copy)' : 'Mã lời mời (nhấn giữ để sao chép)'}</Text><Text selectable style={s.answerText}>{invite.code}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Recipient' : 'Người nhận'}</Text><Text style={s.answerText}>{invite.email}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Access' : 'Trạng thái quyền'}</Text><Text style={s.answerText}>{en ? 'No data access yet' : 'Chưa cấp quyền dữ liệu'}</Text></View>
            <Pressable style={s.primary} onPress={() => setStep('recipient')}><Text style={s.primaryText}>{en ? 'Open recipient step' : 'Mở bước người nhận'}</Text></Pressable>
            <Pressable style={s.secondary} onPress={() => Alert.alert(en ? 'Cancel invitation?' : 'Hủy lời mời?', en ? 'The pending invitation will be canceled.' : 'Lời mời đang chờ sẽ bị hủy.', [{ text: en ? 'Keep' : 'Giữ lại', style: 'cancel' }, { text: en ? 'Cancel invitation' : 'Hủy lời mời', style: 'destructive', onPress: () => void cancelInvite() }])}><Text style={s.secondaryText}>{en ? 'Cancel pending invitation' : 'Hủy lời mời đang chờ'}</Text></Pressable>
            <Text style={s.muted}>{en ? 'Open the recipient step to simulate Minh responding to this invitation.' : 'Mở bước người nhận để mô phỏng Minh phản hồi lời mời.'}</Text>
          </View>}

          {!sharedView && step === 'recipient' && invite && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'Ngoc Mai wants to share with you' : 'Ngọc Mai muốn chia sẻ với bạn'}</Text>
            <Text style={s.muted}>{en ? 'Recipient account: minh@example.com' : 'Tài khoản nhận: minh@example.com'}</Text>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Sharing direction' : 'Chiều chia sẻ'}</Text><Text style={s.answerText}>Ngọc Mai → Minh</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Medication schedules' : 'Lịch thuốc'}</Text><Text style={s.answerText}>{hasScope(en ? 'Medication schedules' : 'Lịch thuốc') ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Health' : 'Sức khỏe'}</Text><Text style={s.answerText}>{hasScope(en ? 'Health records' : 'sức khỏe') ? (en ? 'Can view' : 'Được xem') : (en ? 'Not shared' : 'Không chia sẻ')}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'On your behalf' : 'Nhập hộ'}</Text><Text style={s.answerText}>{hasScope(en ? 'on your behalf' : 'nhập hộ') ? (en ? 'Allowed' : 'Được phép') : (en ? 'Not allowed' : 'Không được phép')}</Text></View>
            <View style={s.notice}><Text style={s.muted}>{invite.status === 'accepted' ? (en ? 'You accepted. Waiting for Ngoc Mai to confirm the correct recipient.' : 'Bạn đã nhận lời. Đang chờ Ngọc Mai xác nhận đúng người.') : (en ? 'Accepting does not open data until the owner confirms the recipient.' : 'Chấp nhận chưa tự mở dữ liệu trước bước xác nhận của chủ hồ sơ.')}</Text></View>
            {invite.status === 'pending' ? <>
              <Pressable style={s.primary} onPress={() => setAcceptConfirm(true)}><Text style={s.primaryText}>{en ? 'Accept invitation' : 'Chấp nhận lời mời'}</Text></Pressable>
              <Pressable style={s.link} onPress={() => void cancelInvite()}><Text style={s.linkText}>{en ? 'Decline' : 'Từ chối'}</Text></Pressable>
            </> : <Pressable style={s.primary} onPress={() => setStep('confirm')}><Text style={s.primaryText}>{en ? 'Return to owner confirmation' : 'Về bước chủ hồ sơ xác nhận'}</Text></Pressable>}
          </View>}

          {!sharedView && step === 'confirm' && invite && <View style={s.card}>
            <Text style={s.cardTitle}>{en ? 'Is this Minh?' : 'Có đúng là Minh?'}</Text>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Accepted account' : 'Tài khoản đã nhận'}</Text><Text style={s.answerText}>m***@example.com</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Display name' : 'Tên hiển thị'}</Text><Text style={s.answerText}>{invite.name}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Data owner' : 'Dữ liệu của'}</Text><Text style={s.answerText}>{user?.fullName || 'Ngọc Mai'}</Text></View>
            <View style={s.answerRow}><Text style={s.answerQuestion}>{en ? 'Permissions to review' : 'Quyền được xem lại'}</Text><Text style={s.answerText}>{invite.scopes.join(' / ')}</Text></View>
            <Text style={s.muted}>{en ? 'Compare directly with the person you intend to share with before activating access.' : 'Đối chiếu trực tiếp với người bạn muốn chia sẻ trước khi kích hoạt.'}</Text>
            <Pressable style={s.primary} onPress={() => void activateInvite()}><Text style={s.primaryText}>{en ? 'Correct person, activate sharing' : 'Đúng người, kích hoạt chia sẻ'}</Text></Pressable>
            <Pressable style={s.danger} onPress={() => void cancelInvite()}><Text style={s.dangerText}>{en ? 'Wrong recipient, cancel invitation' : 'Nhận nhầm, hủy lời mời'}</Text></Pressable>
          </View>}

          {!sharedView && invite?.status === 'active' && step === 'home' && <AccessControls key={invite.scopes.join('|')} scopes={invite.scopes} en={en} recipient={false} onSave={scopes => void persistInvite({ ...invite, scopes })} onLeave={() => { void persistInvite({ ...invite, status: 'revoked' }); }} />}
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
  hero: { backgroundColor: '#E7F6EE', padding: 18, borderRadius: 22, marginBottom: 14 },
  heroTitle: { fontSize: 18, fontFamily: 'LatoBold', color: ink, marginBottom: 7 },
  muted: { fontSize: 13, lineHeight: 20, color: '#738781', fontFamily: 'LatoRegular', marginTop: 5 },
  primary: { minHeight: 46, backgroundColor: '#20BFA5', borderRadius: 15, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 12, marginTop: 10 },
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
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, backgroundColor: '#173B2F88', justifyContent: 'center', paddingHorizontal: 20 }, dialog: { backgroundColor: '#FFFFFF', borderRadius: 23, padding: 20, borderWidth: 1, borderColor: '#EDF1ED' }, dialogTitle: { fontSize: 18, lineHeight: 26, color: ink, fontFamily: 'LatoBold', marginBottom: 8 },
  historyAction: { backgroundColor: 'transparent', borderRadius: 0, borderBottomWidth: 1, borderBottomColor: '#EDF1EE', paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowTitle: { fontSize: 13, color: ink, fontFamily: 'LatoBold' }, rowSubtitle: { fontSize: 11, color: '#738781', fontFamily: 'LatoRegular', marginTop: 3 }, chevron: { fontSize: 22, color: '#A1B1A7' },
  largeIcon: { width: 58, height: 58, borderRadius: 29, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#E5F7EE', marginBottom: 14 }, mailGlyph: { fontSize: 26, color: green },
  notice: { backgroundColor: '#F4F8F5', borderRadius: 12, padding: 12, marginTop: 12 }, inviteCode: { backgroundColor: '#F4FAF6', padding: 12, borderRadius: 12, marginTop: 13 }, code: { fontSize: 16, color: green, fontFamily: 'LatoBold', letterSpacing: 1, marginTop: 4 },
  sharedRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' }, metricSelected: { backgroundColor: '#E5F5EE', borderRadius: 10, paddingHorizontal: 8 },
});
