import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { useCallback, useState } from 'react';
import { AppCard } from '../../components/AppCard';
import { ActivityIndicator, Alert, Image, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import { authStore, useAuthStore } from '../../features/auth/stores/authStore';
import { profileApi, type PatientProfile } from '../../features/auth/api/profileApi';
import { discardPendingOperation, discardPendingOperations, listPendingOperations, syncPendingOperations, type PendingOperation } from '../../features/medications/pendingOperations';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { LineIcon } from '../../components/LineIcon';
import { showAppToast } from '../../components/AppToast';

const green = '#167C70'; const ink = colors.textPrimary;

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
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [profilesError, setProfilesError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const accountId = user?.userId ?? '';

  const refresh = useCallback(async () => {
    if (!accountId) return;
    const [networkState, accountQueue] = await Promise.all([Network.getNetworkStateAsync(), listPendingOperations(accountId)]);
    setOnline(Boolean(networkState.isConnected && networkState.isInternetReachable !== false));
    setPending(accountQueue);
  }, [accountId]);

  const selectProfile = (profile: PatientProfile) => {
    if (!user) return;
    authStore.setCurrentUser({ ...user, profileId: profile.profile_id, fullName: profile.display_name });
    showAppToast(`Đã chọn hồ sơ ${profile.display_name}.`);
    router.replace('/home');
  };

  const loadProfiles = useCallback(async () => {
    if (!accountId) return;
    setProfilesLoading(true);
    setProfilesError('');
    try {
      const response = await profileApi.list();
      setProfiles(Array.isArray(response.items) ? response.items : []);
    } catch (cause) {
      setProfilesError(profileErrorMessage(cause));
    } finally {
      setProfilesLoading(false);
    }
  }, [accountId]);

  useFocusEffect(useCallback(() => {
    void refresh();
    void loadProfiles();
    const subscription = Network.addNetworkStateListener((state) => setOnline(Boolean(state.isConnected && state.isInternetReachable !== false)));
    return () => subscription.remove();
  }, [refresh, loadProfiles]));

  const completeLogout = async () => {
    setBusy(true); setError('');
    try {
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
      else setNotice(t('syncComplete'));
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
    const actions = [
      { text: t('staySignedIn'), style: 'cancel' as const },
      ...(online ? [{ text: t('syncBeforeLogout'), onPress: () => void sync(true) }] : []),
      { text: t('logoutDiscard'), style: 'destructive' as const, onPress: () => Alert.alert(t('logoutTitle'), t('discardNotice'), [
        { text: t('staySignedIn'), style: 'cancel' },
        { text: t('logoutDiscard'), style: 'destructive', onPress: async () => { await discardPendingOperations(accountId); await completeLogout(); } },
      ]) },
    ];
    Alert.alert(t('logoutTitle'), `${t('logoutBody')}\n\n${pending.length} · ${t('pendingOperations')}`, actions);
  };

  return <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}><SafeAreaView style={styles.safe} edges={[]}>
    <AppScreenHeader variant="compact">
      <Pressable accessibilityRole="button" accessibilityLabel={t('back')} onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable>
      <Text style={styles.title}>{t('personalTitle')}</Text><View style={{ width: 34 }} /><LanguagePicker placement="home" />
    </AppScreenHeader>
    <ScrollView contentContainerStyle={styles.content}>
      <AppCard variant="soft" style={styles.profileHero}>
        <Image source={require('../../assets/healmata-mascot.png')} resizeMode="contain" style={styles.heroMascot} accessibilityLabel="Mascot HealMata" />
        <View style={styles.introCopy}>
          <Text style={styles.name}>{user?.fullName || 'HealMata'}</Text>
          <Text style={styles.email}>{user?.email || ''}</Text>
          <Text style={styles.secureNote}>{t('signedInSecurely')}</Text>
        </View>
      </AppCard>

      <AppCard variant="flat">
        <View style={styles.sectionRow}>
          <View style={styles.sectionCopy}>
            <Text style={styles.section}>Hồ sơ bệnh nhân</Text>
            <Text style={styles.sectionHint}>Các hồ sơ thuộc tài khoản đang đăng nhập</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push('/profile-create' as Href)} style={styles.addButton}>
            <Text style={styles.addButtonText}>＋ Thêm</Text>
          </Pressable>
        </View>
        {profilesLoading ? <ActivityIndicator color={green} style={styles.loader} /> : profilesError ? (
          <View><Text accessibilityRole="alert" style={styles.error}>{profilesError}</Text><Pressable onPress={() => void loadProfiles()}><Text style={styles.retry}>Thử tải lại</Text></Pressable></View>
        ) : profiles.length ? profiles.map((profile, index) => {
          const isCurrent = profile.profile_id === user?.profileId || (!user?.profileId && index === 0);
          return <Pressable key={profile.profile_id} accessibilityRole="button" accessibilityState={{ selected: isCurrent }} onPress={() => selectProfile(profile)} style={[styles.profileRow, isCurrent && styles.profileRowCurrent]}>
            <View style={[styles.profileAvatar, isCurrent && styles.profileAvatarCurrent]}><LineIcon name="user" size={20} color={isCurrent ? '#FFFFFF' : green} /></View>
            <View style={styles.profileCopy}>
              <Text numberOfLines={1} style={styles.profileName}>{profile.display_name}</Text>
              <Text style={styles.profileMeta}>{profile.timezone || 'Asia/Ho_Chi_Minh'}</Text>
            </View>
            {isCurrent ? <View style={styles.currentPill}><Text style={styles.currentPillText}>Đang sử dụng</Text></View> : <Text style={styles.selectHint}>Chọn ›</Text>}
          </Pressable>;
        }) : <View style={styles.emptyProfiles}>
          <Text style={styles.emptyTitle}>Chưa có hồ sơ bệnh nhân</Text>
          <Text style={styles.empty}>Tạo hồ sơ để bắt đầu quản lý thông tin chăm sóc sức khỏe.</Text>
          <Pressable onPress={() => router.push('/profile-create' as Href)} style={styles.createFirst}><Text style={styles.createFirstText}>Tạo hồ sơ đầu tiên</Text></Pressable>
        </View>}
      </AppCard>

      <AppCard variant="flat">
        <Text style={styles.section}>Cài đặt và hỗ trợ</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/medications' as Href)} style={styles.menuRow}>
          <View style={styles.menuIcon}><LineIcon name="bell" size={21} color={green} /></View>
          <View style={styles.menuCopy}><Text style={styles.menuTitle}>Lời nhắc</Text><Text style={styles.menuHint}>Thông báo và lịch thuốc</Text></View>
          <LineIcon name="chevron" size={17} color="#A1B1A7" />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/family' as Href)} style={styles.menuRow}>
          <View style={styles.menuIcon}><LineIcon name="family" size={21} color={green} /></View>
          <View style={styles.menuCopy}><Text style={styles.menuTitle}>Gia đình và quyền</Text><Text style={styles.menuHint}>Kết nối và quản lý chia sẻ</Text></View>
          <LineIcon name="chevron" size={17} color="#A1B1A7" />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => { void refresh(); showAppToast('Đã cập nhật trạng thái đồng bộ.'); }} style={styles.menuRow}>
          <View style={styles.menuIcon}><LineIcon name="globe" size={21} color={green} /></View>
          <View style={styles.menuCopy}><Text style={styles.menuTitle}>Đồng bộ</Text><Text style={styles.menuHint}>Thao tác đang chờ trên thiết bị</Text></View>
          <LineIcon name="chevron" size={17} color="#A1B1A7" />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => showAppToast('Chức năng xuất dữ liệu và quản lý tài khoản đang được hoàn thiện.')} style={styles.menuRow}>
          <View style={styles.menuIcon}><LineIcon name="user" size={21} color={green} /></View>
          <View style={styles.menuCopy}><Text style={styles.menuTitle}>Dữ liệu và tài khoản</Text><Text style={styles.menuHint}>Xuất dữ liệu và quản lý tài khoản</Text></View>
          <LineIcon name="chevron" size={17} color="#A1B1A7" />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => showAppToast('Family Plus chưa được tích hợp trong phiên bản hiện tại.')} style={styles.menuRow}>
          <View style={styles.menuIcon}><LineIcon name="heart" size={21} color={green} /></View>
          <View style={styles.menuCopy}><Text style={styles.menuTitle}>Family Plus</Text><Text style={styles.menuHint}>Quyền lợi và khôi phục gói</Text></View>
          <LineIcon name="chevron" size={17} color="#A1B1A7" />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/help' as Href)} style={styles.menuRow}>
          <View style={styles.menuIcon}><LineIcon name="check" size={21} color={green} /></View>
          <View style={styles.menuCopy}><Text style={styles.menuTitle}>Trợ giúp</Text><Text style={styles.menuHint}>Theo dõi yêu cầu và phản ánh</Text></View>
          <LineIcon name="chevron" size={17} color="#A1B1A7" />
        </Pressable>
      </AppCard>

      <AppCard variant="flat">
        <Text style={styles.section}>{t('offlineSync')}</Text>
        <View style={styles.networkRow}><View style={[styles.networkDot, online ? styles.online : online === false ? styles.offline : null]} /><Text style={styles.networkText}>{online === null ? t('networkChecking') : online ? t('networkOnline') : t('networkOffline')}</Text></View>
        <Text style={styles.queueHeading}>{t('pendingOperations')} · {pending.length}</Text>
        {pending.length ? pending.map((item) => <View key={item.id} style={styles.pendingRow}>
          <View style={styles.pendingCopy}><Text style={styles.pendingTitle}>{item.path.endsWith('/stop') ? t('operationStop') : item.method === 'PATCH' ? t('operationUpdate') : t('operationCreate')}</Text><Text style={styles.pendingMeta}>{item.state === 'conflict' ? t('syncConflict') : new Date(item.createdAt).toLocaleString()}</Text></View>
          {item.state === 'conflict' ? <Pressable onPress={() => Alert.alert(t('syncConflict'), t('discardNotice'), [{ text: t('staySignedIn'), style: 'cancel' }, { text: t('reviewConflict'), onPress: async () => { await discardPendingOperation(accountId, item.id); setPending(await listPendingOperations(accountId)); router.push('/medications' as Href); } }])}><Text style={styles.reviewText}>{t('reviewConflict')}</Text></Pressable> : <Text style={styles.pendingState}>…</Text>}
        </View>) : <Text style={styles.empty}>{t('noPendingOperations')}</Text>}
        {pending.length ? <Pressable disabled={!online || busy} onPress={() => void sync()} style={[styles.syncButton, (!online || busy) && styles.disabled]}><Text style={styles.syncButtonText}>{busy ? t('syncing') : t('syncNow')}</Text></Pressable> : null}
      </AppCard>

      {notice ? <Text accessibilityRole="status" style={styles.notice}>{notice}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {busy ? <ActivityIndicator color={green} style={{ marginTop: 5 }} /> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={askLogout} style={[styles.logout, busy && styles.disabled]}><Text style={styles.logoutText}>{t('logout')}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={askLogout} style={styles.switchButton}><Text style={styles.switchText}>{t('switchAccount')}</Text></Pressable>
    </ScrollView>
  </SafeAreaView></ImageBackground>;
}

const styles = StyleSheet.create({
background: { flex: 1 },
safe: { flex: 1, backgroundColor: 'transparent' },
back: { color: green, fontSize: 34, lineHeight: 38 },
title: { color: ink, fontFamily: 'LatoBold', fontSize: 19 },
content: { padding: 18, gap: 14, paddingBottom: 36 },
profileHero: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingVertical: 15 },
heroMascot: { width: 74, height: 78, flexShrink: 0 },
introCopy: { flex: 1, minWidth: 0 },
sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 12 },
sectionCopy: { flex: 1 },
section: { color: ink, fontFamily: 'LatoBold', fontSize: 17, marginBottom: 4 },
sectionHint: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 17 },
name: { color: ink, fontFamily: 'LatoBold', fontSize: 19 },
email: { color: '#61766C', fontFamily: 'LatoRegular', fontSize: 14, marginTop: 4 },
secureNote: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 17, marginTop: 5 },
menuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 65, paddingVertical: 9, borderTopWidth: 1, borderTopColor: '#EDF2EE' },
menuIcon: { width: 40, height: 40, borderRadius: 14, backgroundColor: '#E6F6EE', alignItems: 'center', justifyContent: 'center' },
menuCopy: { flex: 1, minWidth: 0 },
menuTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 14 },
menuHint: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 4 },
addButton: { paddingHorizontal: 13, minHeight: 36, borderRadius: 11, backgroundColor: '#E6F5EC', alignItems: 'center', justifyContent: 'center' },
addButtonText: { color: green, fontFamily: 'LatoBold', fontSize: 13 },
loader: { paddingVertical: 18 },
profileRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 12, paddingHorizontal: 5, borderTopWidth: 1, borderTopColor: '#EDF2EE', borderRadius: 12 },
profileRowCurrent: { backgroundColor: '#F2FAF5' },
profileAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#E7F4EC', alignItems: 'center', justifyContent: 'center' },
profileAvatarCurrent: { backgroundColor: green },
profileCopy: { flex: 1, minWidth: 0 },
profileName: { color: ink, fontFamily: 'LatoBold', fontSize: 15 },
profileMeta: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 11, marginTop: 4 },
currentPill: { borderRadius: 20, backgroundColor: '#E7F5ED', paddingHorizontal: 9, paddingVertical: 5 },
currentPillText: { color: green, fontFamily: 'LatoBold', fontSize: 10 },
selectHint: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 12 },
emptyProfiles: { paddingTop: 10 },
emptyTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 15, marginBottom: 5 },
empty: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 },
createFirst: { alignSelf: 'flex-start', marginTop: 12, paddingVertical: 9, paddingHorizontal: 13, backgroundColor: '#E6F5EC', borderRadius: 10 },
createFirstText: { color: green, fontFamily: 'LatoBold', fontSize: 13 },
networkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 17 },
networkDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#9EAA9F' },
online: { backgroundColor: '#1FA879' },
offline: { backgroundColor: '#D69437' },
networkText: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14 },
queueHeading: { color: '#39594B', fontFamily: 'LatoBold', fontSize: 14, marginBottom: 8 },
pendingRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#EFF3F0', paddingVertical: 11, gap: 10 },
pendingCopy: { flex: 1 },
pendingTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 14 },
pendingMeta: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 3 },
pendingState: { color: '#A47723', fontSize: 21, paddingHorizontal: 8 },
reviewText: { color: green, fontFamily: 'LatoBold', fontSize: 12 },
syncButton: { backgroundColor: '#E8F5EF', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13, marginTop: 8 },
syncButtonText: { color: green, fontFamily: 'LatoBold', fontSize: 14 },
logout: { backgroundColor: '#A63D3D', minHeight: 49, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
logoutText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16 },
switchButton: { minHeight: 43, justifyContent: 'center', alignItems: 'center' },
switchText: { color: green, fontFamily: 'LatoBold', fontSize: 14 },
notice: { color: green, backgroundColor: '#E8F5EF', borderRadius: 12, padding: 12, fontFamily: 'LatoRegular', lineHeight: 20 },
error: { color: '#A63D3D', backgroundColor: '#FFF0EE', borderRadius: 12, padding: 12, fontFamily: 'LatoRegular', lineHeight: 20 },
retry: { color: green, fontFamily: 'LatoBold', fontSize: 13, marginTop: 10 },
disabled: { opacity: 0.5 }
});
