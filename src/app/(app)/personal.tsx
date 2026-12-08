import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ImageBackground, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Network from 'expo-network';
import * as SecureStore from 'expo-secure-store';
import { authStore, useAuthStore } from '../../features/auth/stores/authStore';
import { discardPendingOperation, discardPendingOperations, listPendingOperations, syncPendingOperations, type PendingOperation } from '../../features/medications/pendingOperations';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';

const green = '#167C70'; const ink = '#334844';

export default function PersonalScreen() {
  const user = useAuthStore((state) => state.currentUser);
  const { t } = useLanguage();
  const [online, setOnline] = useState<boolean | null>(null);
  const [pending, setPending] = useState<PendingOperation[]>([]);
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

  useFocusEffect(useCallback(() => {
    void refresh();
    const subscription = Network.addNetworkStateListener((state) => setOnline(Boolean(state.isConnected && state.isInternetReachable !== false)));
    return () => subscription.remove();
  }, [refresh]));

  const completeLogout = async () => {
    setBusy(true); setError('');
    try {
      if (accountId) {
        const reminderKey = `HEALMATA_REMINDERS_${accountId}`;
        const reminderRaw = await SecureStore.getItemAsync(reminderKey);
        if (reminderRaw) {
          const reminderSettings = JSON.parse(reminderRaw) as Record<string, unknown>;
          await SecureStore.setItemAsync(reminderKey, JSON.stringify({ ...reminderSettings, scheduled: false, updatedAt: new Date().toISOString() }));
        }
      }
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
    <View style={styles.header}>
      <Pressable accessibilityRole="button" accessibilityLabel={t('back')} onPress={() => router.back()}><Text style={styles.back}>‹</Text></Pressable>
      <Text style={styles.title}>{t('personalTitle')}</Text><View style={{ width: 34 }} /><LanguagePicker placement="home" />
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.section}>{t('accountSection')}</Text>
        <Text style={styles.name}>{user?.fullName || 'HealMata'}</Text>
        <Text style={styles.email}>{user?.email || ''}</Text>
        <Text style={styles.secureNote}>{t('signedInSecurely')}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.section}>Tiện ích tài khoản</Text>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/reminders' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Lời nhắc thuốc</Text><Text style={styles.quickLinkDescription}>Tùy chọn nhắc, quyền thông báo và thiết bị nhận</Text></View>
          <Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/data-privacy' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Dữ liệu và tài khoản</Text><Text style={styles.quickLinkDescription}>Xuất dữ liệu gốc hoặc yêu cầu xóa tài khoản</Text></View>
          <Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/family-plus' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Family Plus</Text><Text style={styles.quickLinkDescription}>Xem quyền lợi, quản lý gia hạn và khôi phục giao dịch</Text></View>
          <Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/appointments' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Tư vấn bác sĩ</Text><Text style={styles.quickLinkDescription}>Tìm bác sĩ, chọn lịch và theo dõi buổi tư vấn</Text></View>
          <Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/support' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Trợ giúp và phản ánh</Text><Text style={styles.quickLinkDescription}>Gửi yêu cầu hỗ trợ, phản ánh hoặc kháng nghị</Text></View>
          <Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
      </View>

      {__DEV__ ? <View style={styles.card}>
        <Text style={styles.section}>Công cụ vai trò · Development</Text>
        <Text style={styles.quickLinkDescription}>Chỉ dùng để kiểm thử các flow nhân sự trong prototype. Không phải chức năng dành cho tài khoản người dùng thông thường.</Text>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/doctor-console' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Cổng bác sĩ</Text><Text style={styles.quickLinkDescription}>Lịch, packet, phiên và tài liệu tư vấn</Text></View><Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/support-operations' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Hàng đợi vận hành</Text><Text style={styles.quickLinkDescription}>Phân tuyến, review và kháng nghị</Text></View><Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.quickLink} onPress={() => router.push('/provider-finance' as Href)}>
          <View style={styles.quickLinkCopy}><Text style={styles.quickLinkTitle}>Finance · Đối soát và chi trả</Text><Text style={styles.quickLinkDescription}>Sổ, khoản phải trả, phê duyệt và payout</Text></View><Text style={styles.quickLinkArrow}>›</Text>
        </Pressable>
      </View> : null}

      <View style={styles.card}>
        <Text style={styles.section}>{t('offlineSync')}</Text>
        <View style={styles.networkRow}><View style={[styles.networkDot, online ? styles.online : online === false ? styles.offline : null]} /><Text style={styles.networkText}>{online === null ? t('networkChecking') : online ? t('networkOnline') : t('networkOffline')}</Text></View>
        <Text style={styles.queueHeading}>{t('pendingOperations')} · {pending.length}</Text>
        {pending.length ? pending.map((item) => <View key={item.id} style={styles.pendingRow}>
          <View style={styles.pendingCopy}><Text style={styles.pendingTitle}>{item.path.endsWith('/stop') ? t('operationStop') : item.method === 'PATCH' ? t('operationUpdate') : t('operationCreate')}</Text><Text style={styles.pendingMeta}>{item.state === 'conflict' ? t('syncConflict') : new Date(item.createdAt).toLocaleString()}</Text></View>
          {item.state === 'conflict' ? <Pressable onPress={() => Alert.alert(t('syncConflict'), t('discardNotice'), [{ text: t('staySignedIn'), style: 'cancel' }, { text: t('reviewConflict'), onPress: async () => { await discardPendingOperation(accountId, item.id); setPending(await listPendingOperations(accountId)); router.push('/medications' as Href); } }])}><Text style={styles.reviewText}>{t('reviewConflict')}</Text></Pressable> : <Text style={styles.pendingState}>…</Text>}
        </View>) : <Text style={styles.empty}>{t('noPendingOperations')}</Text>}
        {pending.length ? <Pressable disabled={!online || busy} onPress={() => void sync()} style={[styles.syncButton, (!online || busy) && styles.disabled]}><Text style={styles.syncButtonText}>{busy ? t('syncing') : t('syncNow')}</Text></Pressable> : null}
      </View>

      {notice ? <Text accessibilityRole="status" style={styles.notice}>{notice}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {busy ? <ActivityIndicator color={green} style={{ marginTop: 5 }} /> : null}
      <Pressable accessibilityRole="button" disabled={busy} onPress={askLogout} style={[styles.logout, busy && styles.disabled]}><Text style={styles.logoutText}>{t('logout')}</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={busy} onPress={askLogout} style={styles.switchButton}><Text style={styles.switchText}>{t('switchAccount')}</Text></Pressable>
    </ScrollView>
  </SafeAreaView></ImageBackground>;
}

const styles = StyleSheet.create({ background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' }, header: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 }, back: { color: green, fontSize: 34, lineHeight: 38 }, title: { color: ink, fontFamily: 'LatoBold', fontSize: 19 }, content: { padding: 18, gap: 14, paddingBottom: 36 }, quickLink: { minHeight: 58, flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#EFF3F0', paddingVertical: 10, gap: 10 }, quickLinkCopy: { flex: 1 }, quickLinkTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 14 }, quickLinkDescription: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 3 }, quickLinkArrow: { color: green, fontSize: 26 }, card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EDF1ED', borderRadius: 23, padding: 18 }, section: { color: ink, fontFamily: 'LatoBold', fontSize: 17, marginBottom: 13 }, name: { color: ink, fontFamily: 'LatoBold', fontSize: 19 }, email: { color: '#61766C', fontFamily: 'LatoRegular', fontSize: 14, marginTop: 4 }, secureNote: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 14 }, networkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 17 }, networkDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#9EAA9F' }, online: { backgroundColor: '#1FA879' }, offline: { backgroundColor: '#D69437' }, networkText: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14 }, queueHeading: { color: '#39594B', fontFamily: 'LatoBold', fontSize: 14, marginBottom: 8 }, empty: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21 }, pendingRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#EFF3F0', paddingVertical: 11, gap: 10 }, pendingCopy: { flex: 1 }, pendingTitle: { color: ink, fontFamily: 'LatoBold', fontSize: 14 }, pendingMeta: { color: '#71837A', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, marginTop: 3 }, pendingState: { color: '#A47723', fontSize: 21, paddingHorizontal: 8 }, reviewText: { color: green, fontFamily: 'LatoBold', fontSize: 12 }, syncButton: { backgroundColor: '#E8F5EF', minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 13, marginTop: 8 }, syncButtonText: { color: green, fontFamily: 'LatoBold', fontSize: 14 }, logout: { backgroundColor: '#A63D3D', minHeight: 49, borderRadius: 15, justifyContent: 'center', alignItems: 'center' }, logoutText: { color: '#FFFFFF', fontFamily: 'LatoBold', fontSize: 16 }, switchButton: { minHeight: 43, justifyContent: 'center', alignItems: 'center' }, switchText: { color: green, fontFamily: 'LatoBold', fontSize: 14 }, notice: { color: green, backgroundColor: '#E8F5EF', borderRadius: 12, padding: 12, fontFamily: 'LatoRegular', lineHeight: 20 }, error: { color: '#A63D3D', backgroundColor: '#FFF0EE', borderRadius: 12, padding: 12, fontFamily: 'LatoRegular', lineHeight: 20 }, disabled: { opacity: 0.5 } });
