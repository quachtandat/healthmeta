import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { useCallback, useEffect, useState } from 'react';
import { AppCard } from '../../components/AppCard';
import { ActivityIndicator, Alert, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import { authStore, useAuthStore } from '../../features/auth/stores/authStore';
import { profileApi, type PatientProfile } from '../../features/auth/api/profileApi';
import { discardPendingOperations, listPendingOperations, syncPendingOperations, type PendingOperation } from '../../features/medications/pendingOperations';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { LineIcon, type LineIconName } from '../../components/LineIcon';
import { showAppToast } from '../../components/AppToast';
import { loadTextScale, saveTextScale } from '../../features/settings/services/textScaleStorage';
import { revokeCurrentDevice } from '../../features/settings/api/reminderApi';

const green = '#087B68';
const ink = '#29483E';
const muted = '#526D63';
const scaleOptions = ['100%', '125%', '150%', '200%'];
const scaleValues = [1, 1.25, 1.5, 2];

function profileErrorMessage(error: unknown) {
  const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: string }).code ?? '') : '';
  if (code === 'AUTH_REQUIRED' || code === 'AUTH_UNAUTHORIZED' || code === 'SESSION_EXPIRED') return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (code === 'NETWORK_ERROR' || code === 'TIMEOUT_ERROR') return 'Không thể tải hồ sơ. Vui lòng kiểm tra kết nối và thử lại.';
  return error instanceof Error ? error.message : 'Không thể tải danh sách hồ sơ.';
}

export default function PersonalScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const { t } = useLanguage();
  const [online, setOnline] = useState<boolean | null>(null);
  const [pending, setPending] = useState<PendingOperation[]>([]);
  const [profiles, setProfiles] = useState<PatientProfile[]>([]);
  const [profilesError, setProfilesError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [selectedScale, setSelectedScale] = useState('100%');
  const [appliedScale, setAppliedScale] = useState(1);
  const accountId = user?.userId ?? '';

  useEffect(() => {
    let active = true;
    loadTextScale().then((saved) => {
      const parsed = Number(saved);
      const index = scaleValues.indexOf(parsed);
      if (active && index >= 0) {
        setSelectedScale(scaleOptions[index]);
        setAppliedScale(parsed);
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  const refresh = useCallback(async () => {
    if (!accountId) return;
    const [networkState, accountQueue] = await Promise.all([Network.getNetworkStateAsync(), listPendingOperations(accountId)]);
    setOnline(Boolean(networkState.isConnected && networkState.isInternetReachable !== false));
    setPending(accountQueue);
  }, [accountId]);

  const loadProfiles = useCallback(async () => {
    if (!accountId) return;
    setProfilesError('');
    try {
      const response = await profileApi.list();
      setProfiles(Array.isArray(response.items) ? response.items : []);
    } catch (cause) {
      setProfilesError(profileErrorMessage(cause));
    }
  }, [accountId]);

  useFocusEffect(useCallback(() => {
    void refresh();
    void loadProfiles();
    const subscription = Network.addNetworkStateListener((state) => setOnline(Boolean(state.isConnected && state.isInternetReachable !== false)));
    return () => subscription.remove();
  }, [refresh, loadProfiles]));

  const chooseScale = () => {
    Alert.alert('Chọn cỡ chữ', 'Cỡ chữ áp dụng trong ứng dụng', [
      ...scaleOptions.map((value) => ({ text: value, onPress: () => setSelectedScale(value) })),
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const applyScale = async () => {
    const index = scaleOptions.indexOf(selectedScale);
    const value = scaleValues[index] ?? 1;
    setAppliedScale(value);
    try { await saveTextScale(value); } catch { /* Keep the setting for this session. */ }
    showAppToast('Đã cập nhật cỡ chữ trong ứng dụng.');
  };

  const selectProfile = (profile: PatientProfile) => {
    if (!user) return;
    authStore.setCurrentUser({ ...user, profileId: profile.profile_id, fullName: profile.display_name });
    showAppToast(`Đã chọn hồ sơ ${profile.display_name}.`);
    router.replace('/home');
  };

  const openProfilePicker = () => {
    if (profilesError) {
      Alert.alert('Không thể tải hồ sơ', profilesError, [{ text: 'Thử lại', onPress: () => void loadProfiles() }, { text: 'Đóng', style: 'cancel' }]);
      return;
    }
    if (!profiles.length) {
      Alert.alert('Hồ sơ bệnh nhân', 'Tài khoản hiện chưa có hồ sơ bệnh nhân.', [{ text: 'Đóng', style: 'cancel' }]);
      return;
    }
    Alert.alert('Chọn hồ sơ', 'Chọn hồ sơ muốn sử dụng', [
      ...profiles.map((profile) => ({
        text: profile.display_name + (profile.profile_id === user?.profileId ? ' · Đang dùng' : ''),
        onPress: () => selectProfile(profile),
      })),
      { text: 'Hủy', style: 'cancel' },
    ]);
  };

  const completeLogout = async () => {
    setBusy(true); setError('');
    try {
      await revokeCurrentDevice().catch(() => undefined);
      await authStore.logout();
      router.replace('/login');
    } catch (cause) { setError((cause as Error).message || t('pendingSyncFailed')); }
    finally { setBusy(false); }
  };

  const sync = async (logoutAfter = false) => {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await syncPendingOperations(accountId);
      await refresh();
      if (result.offline) { setError(t('networkOffline')); return; }
      if (result.conflict || result.remaining > 0) { setError(result.conflict ? t('syncConflict') : t('pendingSyncFailed')); return; }
      if (logoutAfter) await completeLogout();
      else { setNotice(t('syncComplete')); showAppToast(t('syncComplete')); }
    } catch (cause) { setError((cause as Error).message || t('pendingSyncFailed')); }
    finally { setBusy(false); }
  };

  const askLogout = () => {
    if (!pending.length) {
      Alert.alert(t('logoutTitle'), t('logoutBody'), [
        { text: t('staySignedIn'), style: 'cancel' },
        { text: t('logout'), style: 'destructive', onPress: () => void completeLogout() },
      ]);
      return;
    }
    Alert.alert(t('logoutTitle'), `${t('logoutBody')}\\n\\n${pending.length} · ${t('pendingOperations')}`, [
      { text: t('staySignedIn'), style: 'cancel' },
      ...(online ? [{ text: t('syncBeforeLogout'), onPress: () => void sync(true) }] : []),
      { text: t('logoutDiscard'), style: 'destructive', onPress: () => Alert.alert(t('logoutTitle'), t('discardNotice'), [
        { text: t('staySignedIn'), style: 'cancel' },
        { text: t('logoutDiscard'), style: 'destructive', onPress: async () => { await discardPendingOperations(accountId); await completeLogout(); } },
      ]) },
    ]);
  };

  const openSync = () => {
    const status = online === null ? t('networkChecking') : online ? t('networkOnline') : t('networkOffline');
    Alert.alert('Đồng bộ', `${status}\\n${pending.length} ${t('pendingOperations').toLowerCase()}`, [
      { text: 'Đóng', style: 'cancel' },
      ...(pending.length ? [{ text: t('syncNow'), onPress: () => void sync() }] : []),
    ]);
  };

  const scaleFont = (size: number) => size * appliedScale;

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
    <SafeAreaView style={styles.safe} edges={[]}>
      <AppScreenHeader variant="compact">
        <Pressable accessibilityRole="button" accessibilityLabel={t('back')} onPress={() => router.back()} style={styles.backButton}><Text style={styles.back}>‹</Text></Pressable>
        <Text style={styles.title}>{t('personalTitle')}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Trợ giúp" onPress={() => router.push('/help' as Href)} style={styles.helpButton}>
          <View style={styles.helpIcon}><Text style={styles.helpIconText}>?</Text></View>
        </Pressable>
        <LanguagePicker placement="home" />
      </AppScreenHeader>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable accessibilityRole="button" onPress={openProfilePicker} style={styles.profileSwitch}>
          <View style={styles.profileSwitchCopy}>
            <Text style={[styles.switchName, { fontSize: scaleFont(14) }]} numberOfLines={1}>{user?.fullName || 'Ngọc Mai'}</Text>
            <Text style={[styles.switchHint, { fontSize: scaleFont(12) }]} numberOfLines={1}>Đổi hồ sơ · {user?.fullName || 'Ngọc Mai'}</Text>
          </View>
          <LineIcon name="chevron" size={17} color="#49685A" />
        </Pressable>

        <AppCard variant="flat" style={styles.scaleCard}>
          <Text style={[styles.section, { fontSize: scaleFont(18) }]}>Cỡ chữ trong ứng dụng</Text>
          <Text style={[styles.scaleLabel, { fontSize: scaleFont(14) }]}>Chọn cỡ chữ</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Cỡ chữ ${selectedScale}`} onPress={chooseScale} style={styles.scaleSelect}>
            <Text style={[styles.scaleValue, { fontSize: scaleFont(16) }]}>{selectedScale}</Text>
            <LineIcon name="chevron" size={17} color="#39594B" />
          </Pressable>
          <Pressable accessibilityRole="button" onPress={applyScale} style={styles.applyButton}>
            <Text style={[styles.applyText, { fontSize: scaleFont(16) }]}>Áp dụng cỡ chữ</Text>
          </Pressable>
        </AppCard>

        <AppCard variant="flat" style={styles.profileHero}>
          <Image source={require('../../assets/healmata-mascot.png')} resizeMode="contain" style={styles.heroMascot} accessibilityLabel="Mascot HealMata" />
          <View style={styles.introCopy}>
            <Text style={[styles.name, { fontSize: scaleFont(19) }]} numberOfLines={1}>{user?.fullName || 'Ngọc Mai'}</Text>
            <Text style={[styles.email, { fontSize: scaleFont(14) }]} numberOfLines={1}>{user?.email || ''}</Text>
          </View>
        </AppCard>

        <AppCard variant="flat" style={styles.menuCard}>
          <MenuRow icon="bell" title="Lời nhắc" subtitle="Thông báo và thiết bị" onPress={() => router.push('/reminders' as Href)} scaleFont={scaleFont} />
          <MenuRow icon="family" title="Gia đình và quyền" subtitle="Kết nối và ngừng chia sẻ" onPress={() => router.push('/family' as Href)} scaleFont={scaleFont} />
          <MenuRow icon="globe" title="Đồng bộ" subtitle="Thao tác đang chờ trên thiết bị" onPress={openSync} scaleFont={scaleFont} />
          <MenuRow icon="user" title="Dữ liệu và tài khoản" subtitle="Xuất dữ liệu / Yêu cầu xóa" onPress={() => showAppToast('Mục quản lý dữ liệu đang được hoàn thiện.')} scaleFont={scaleFont} />
          <MenuRow icon="heart" title="Family Plus" subtitle="Quyền lợi và khôi phục" onPress={() => showAppToast('Family Plus chưa được tích hợp trong phiên bản hiện tại.')} scaleFont={scaleFont} />
          <MenuRow icon="check" title="Trợ giúp" subtitle="Theo dõi yêu cầu và phản ánh" onPress={() => router.push('/help' as Href)} scaleFont={scaleFont} last />
        </AppCard>

        {notice ? <Text accessibilityRole="status" style={styles.notice}>{notice}</Text> : null}
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {busy ? <ActivityIndicator color={green} style={{ marginTop: 5 }} /> : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={askLogout} style={[styles.logout, busy && styles.disabled]}>
          <Text style={styles.logoutText}>{t('logout')}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  </ImageBackground>;
}

function MenuRow({ icon, title, subtitle, onPress, scaleFont, last = false }: {
  icon: LineIconName; title: string; subtitle: string; onPress: () => void; scaleFont: (size: number) => number; last?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.menuRow, last && styles.menuRowLast]}>
    <View style={styles.menuIcon}><LineIcon name={icon} size={20} color="#19A98D" /></View>
    <View style={styles.menuCopy}>
      <Text style={[styles.menuTitle, { fontSize: scaleFont(14) }]}>{title}</Text>
      <Text style={[styles.menuHint, { fontSize: scaleFont(12) }]}>{subtitle}</Text>
    </View>
    <LineIcon name="chevron" size={17} color="#9AAFA3" />
  </Pressable>;
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  safe: { flex: 1, backgroundColor: 'transparent' },
  backButton: { width: 34, height: 44, alignItems: 'flex-start', justifyContent: 'center' },
  back: { color: green, fontSize: 34, lineHeight: 38 },
  title: { flex: 1, color: ink, fontFamily: 'LatoBold', fontSize: 19 },
  helpButton: { width: 36, height: 42, marginRight: 88, alignItems: 'center', justifyContent: 'center' },
  helpIcon: { width: 21, height: 21, borderRadius: 11, borderWidth: 1.7, borderColor: green, alignItems: 'center', justifyContent: 'center' },
  helpIconText: { color: green, fontFamily: 'LatoBold', fontSize: 14, lineHeight: 17 },
  content: { paddingHorizontal: 19, paddingTop: 2, gap: 14, paddingBottom: 28 },
  profileSwitch: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 4 },
  profileSwitchCopy: { flex: 1, minWidth: 0 },
  switchName: { color: '#34584A', fontFamily: 'LatoBold', lineHeight: 20 },
  switchHint: { color: muted, fontFamily: 'LatoRegular', lineHeight: 17, marginTop: 1 },
  scaleCard: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 18, borderRadius: 22 },
  section: { color: '#29483E', fontFamily: 'LatoBold', lineHeight: 26 },
  scaleLabel: { color: '#39594B', fontFamily: 'LatoRegular', marginTop: 14, marginBottom: 8, lineHeight: 21 },
  scaleSelect: { minHeight: 47, borderWidth: 1, borderColor: '#D9E8DF', borderRadius: 13, backgroundColor: '#FFFFFF', paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scaleValue: { color: '#39594B', fontFamily: 'LatoRegular' },
  applyButton: { minHeight: 48, borderRadius: 15, backgroundColor: green, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  applyText: { color: '#FFFFFF', fontFamily: 'LatoBold', lineHeight: 23 },
  profileHero: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 16, borderRadius: 22 },
  heroMascot: { width: 74, height: 78, flexShrink: 0 },
  introCopy: { flex: 1, minWidth: 0, gap: 7 },
  name: { color: ink, fontFamily: 'LatoBold' },
  email: { color: muted, fontFamily: 'LatoRegular' },
  menuCard: { paddingHorizontal: 18, paddingVertical: 4, borderRadius: 22 },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 77, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EAF0EC' },
  menuRowLast: { borderBottomWidth: 0 },
  menuIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
  menuCopy: { flex: 1, minWidth: 0, gap: 4 },
  menuTitle: { color: ink, fontFamily: 'LatoBold', lineHeight: 21 },
  menuHint: { color: muted, fontFamily: 'LatoRegular', lineHeight: 18 },
  logout: { minHeight: 48, borderRadius: 15, backgroundColor: '#A63D3D', justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  logoutText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16 },
  notice: { color: green, backgroundColor: '#E8F5EF', borderRadius: 12, padding: 12, fontFamily: 'LatoRegular', lineHeight: 20 },
  error: { color: '#A63D3D', backgroundColor: '#FFF0EE', borderRadius: 12, padding: 12, fontFamily: 'LatoRegular', lineHeight: 20 },
  disabled: { opacity: 0.5 },
});
