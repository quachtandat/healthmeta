import { useCallback, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { authPalette, LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LineIcon, type LineIconName } from '../../components/LineIcon';
import { medicationApi, type MedicationSchedule } from '../../features/medications/medicationApi';

const background = require('../../assets/background-mint.png');
const logo = require('../../assets/healmata-logo.png');
const mascot = require('../../assets/healmata-mascot.png');
const makeGradientColors = (start: [number, number, number], end: [number, number, number]) =>
  Array.from({ length: 32 }, (_, index) => {
    const position = index / 31;
    const [red, green, blue] = start.map((value, channel) => Math.round(value + (end[channel] - value) * position));
    return `rgb(${red}, ${green}, ${blue})`;
  });

const healthGradientColors = makeGradientColors([185, 234, 160], [96, 210, 211]);
const heroGradientColors = makeGradientColors([239, 250, 244], [255, 255, 255]);

type LocalDoseReceipt = { scheduleId: string; date: string; events: { time: string; status: 'taken' | 'not-taken'; createdAt: string }[] };
const receiptStorageKey = (id: string) => `HEALMATA_MEDICATION_RECEIPTS_${id}`;
const localDateKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
const occursToday = (schedule: MedicationSchedule, date = new Date()) => {
  const today = localDateKey(date);
  const recurrence = schedule.recurrence;
  if (today < recurrence.start_date || (recurrence.end_date && today > recurrence.end_date)) return false;
  if (recurrence.type === 'ONE_TIME') return today === recurrence.start_date;
  if (recurrence.type === 'WEEKDAYS') return (recurrence.days_of_week ?? [1,2,3,4,5]).includes(date.getDay());
  return true;
};

const navItems = [
  { key: 'today', icon: 'home' },
  { key: 'medicine', icon: 'pill' },
  { key: 'health', icon: 'heart' },
  { key: 'family', icon: 'family' },
  { key: 'personal', icon: 'user' },
] as const;

export default function HomeScreen() {
  const { t } = useLanguage();
  const currentUser = useAuthStore((store) => store.currentUser);
  const [activeTab, setActiveTab] = useState('today');
  const [todaySchedules, setTodaySchedules] = useState<MedicationSchedule[]>([]);
  const [scheduleAccountId, setScheduleAccountId] = useState('');
  const [schedulesLoading, setSchedulesLoading] = useState(false);
  const [schedulesFailed, setSchedulesFailed] = useState(false);
  const [todayReceipts, setTodayReceipts] = useState<LocalDoseReceipt[]>([]);
  const [healthEntryCount, setHealthEntryCount] = useState(0);
  const profileId = currentUser?.userId ?? '';
  const visibleSchedules = scheduleAccountId === profileId ? todaySchedules.filter((schedule) => occursToday(schedule)) : [];
  const name = currentUser?.fullName || 'HealMata';

  useFocusEffect(useCallback(() => {
    if (!profileId) return;
    let active = true;
    setSchedulesLoading(true);
    setSchedulesFailed(false);
    void SecureStore.getItemAsync(`HEALMATA_HEALTH_${profileId}`).then((rawHealthEntries) => {
      if (!active) return;
      const healthEntries = rawHealthEntries ? JSON.parse(rawHealthEntries) : [];
      setHealthEntryCount(Array.isArray(healthEntries) ? healthEntries.length : 0);
    }).catch(() => { if (active) setHealthEntryCount(0); });
    void Promise.all([
      medicationApi.list(profileId, 'ACTIVE'),
      SecureStore.getItemAsync(receiptStorageKey(profileId)),
    ]).then(([result, rawReceipts]) => {
      if (!active) return;
      setTodaySchedules(result.items);
      setTodayReceipts(rawReceipts ? JSON.parse(rawReceipts) as LocalDoseReceipt[] : []);
      setScheduleAccountId(profileId);
    }).catch(() => {
      if (active) { setTodaySchedules([]); setTodayReceipts([]); setScheduleAccountId(profileId); setSchedulesFailed(true); }
    }).finally(() => { if (active) setSchedulesLoading(false); });
    return () => { active = false; };
  }, [profileId]));

  const onTabPress = (key: string) => {
    setActiveTab(key);
    if (key === 'medicine') { router.push('/medications' as Href); return; }
    if (key === 'personal') {
      router.push('/personal' as Href);
      return;
    }
    if (key === 'health') { router.push('/health' as Href); return; }
    if (key === 'family') { router.push('/family' as Href); return; }
  };

  return (
    <View style={styles.background}>
      <Image pointerEvents="none" source={background} resizeMode="stretch" style={[StyleSheet.absoluteFill, {width: '100%',height: '100%',}]} />
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
          <Pressable accessibilityRole="button" accessibilityLabel={t('notifications')} style={styles.iconButton} onPress={() => Alert.alert(t('notifications'), t('noNewNotifications'))}>
            <LineIcon name="bell" color={authPalette.brand} />
            <View style={styles.notificationDot} />
          </Pressable>
          <LanguagePicker placement="home" />
        </View>
        <View style={styles.profileContainer}>
          <Pressable style={styles.profileRow} onPress={() => onTabPress('personal')}>
            <View><Text style={styles.profileName}>{name}</Text><Text style={styles.profileCaption}>{t('personal')} · {name}</Text></View>
            <LineIcon name="chevron" size={18} color="#A1B1A7" />
          </Pressable>
        </View>

        <ScrollView style={styles.mainScroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.heroCard}>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.heroGradientLayer]}>
              {heroGradientColors.map((color, index) => <View key={index} style={[styles.gradientBand, { backgroundColor: color }]} />)}
            </View>
            <Image source={mascot} resizeMode="contain" style={styles.heroMascot} accessibilityLabel="HealMata sprout mascot" />
            <View style={styles.heroCopy}>
              <Text style={styles.heroTitle}>{t('greeting')} {name}!{'\n'}{t('howAreYou')}</Text>
              <Text style={styles.heroDescription}>{t('dailyCare')}</Text>
            </View>
            <Pressable style={({ pressed }) => [styles.healthButton, pressed ? styles.pressed : null]} onPress={() => router.push({ pathname: '/health', params: { mode: 'choose' } } as Href)}>
              <View style={styles.healthGradient}>
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.gradientBands]}>
                  {healthGradientColors.map((color, index) => <View key={index} style={[styles.gradientBand, { backgroundColor: color }]} />)}
                </View>
                <Text style={styles.healthButtonText}>{t('recordHealth')}</Text>
              </View>
            </Pressable>
          </View>

          <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{t('todaySchedule')}</Text><Pressable onPress={() => router.push('/medications' as Href)}><Text style={styles.seeAll}>{t('seeAll')}</Text></Pressable></View>
          {schedulesLoading ? <View style={styles.scheduleEmpty}><Text style={styles.scheduleEmptyText}>Đang tải lịch thuốc…</Text></View> : schedulesFailed ? (
            <View style={styles.scheduleEmpty}><Text style={styles.scheduleEmptyText}>Không tải được lịch thuốc. Kéo xuống để tải lại.</Text></View>
          ) : visibleSchedules.length ? visibleSchedules.map((schedule) => {
            const receipt = todayReceipts.find((item) => item.scheduleId === schedule.schedule_id && item.date === localDateKey());
            const latestEvent = receipt?.events?.[receipt.events.length - 1];
            const confirmed = latestEvent?.status === 'taken';
            return <Pressable key={schedule.schedule_id} style={styles.scheduleCard} onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: schedule.schedule_id } } as Href)}>
              <View style={[styles.pendingPill, confirmed && styles.confirmedPill]}><View style={[styles.pendingDot, confirmed && styles.confirmedDot]} /><Text style={[styles.pendingText, confirmed && styles.confirmedText]}>{confirmed ? 'Đã xác nhận' : 'Chưa xác nhận'}</Text></View>
              <View style={styles.scheduleRow}>
                <View style={styles.pillIcon}><LineIcon name="pill" size={20} color="#46AA93" /></View>
                <View style={styles.scheduleCopy}><Text style={styles.scheduleName}>{schedule.medication_name}</Text><Text style={styles.scheduleDetails}>{schedule.recurrence.local_times.join(' · ')}{schedule.instructions ? ` · ${schedule.instructions}` : ''}</Text></View>
                <LineIcon name="chevron" size={17} color="#A1B1A7" />
              </View>
            </Pressable>;
          }) : <View style={styles.scheduleEmpty}><Text style={styles.scheduleEmptyText}>Không có lần dùng thuốc trong ngày này.</Text><Pressable onPress={() => router.push('/medications' as Href)}><Text style={styles.seeAll}>Xem lịch thuốc</Text></Pressable></View>}

          <Text style={[styles.sectionTitle, styles.trackingTitle]}>{t('yourTracking')}</Text>
          <View style={styles.statsRow}>
            <StatCard icon={String(healthEntryCount)} label={t('healthEntries')} onPress={() => router.push('/health' as Href)} />
            <StatCard icon="chart" label={t('chartsReports')} onPress={() => router.push('/health' as Href)} />
            <StatCard icon="bell" label={t('reminderSettings')} onPress={() => router.push('/personal' as Href)} />
          </View>
          <Text style={[styles.sectionTitle, styles.trackingTitle]}>{t('careTogether')}</Text>
          <View style={styles.careCard}>
            <CareRow icon="family" title={t('familyConnections')} description={t('shareWithinScope')} onPress={() => router.push('/family' as Href)} />
            <CareRow icon="check" title={t('careTasks')} description={t('handoffClearly')} onPress={() => router.push('/family' as Href)} />
            <CareRow icon="video" title={t('doctorConsult')} description={t('chooseDoctor')} onPress={() => router.push('/family' as Href)} showDivider={false} />
          </View>

        </ScrollView>
        <View style={styles.bottomNav}>
          {navItems.map((item) => {
            const translatedLabel = t(item.key);
            const active = activeTab === item.key;
            return (
              <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected: active }} style={styles.navItem} onPress={() => onTabPress(item.key)}>
                <LineIcon name={item.icon} size={22} color={active ? authPalette.brand : '#8B9992'} />
                <Text style={[styles.navLabel, active ? styles.navActive : null]}>{translatedLabel}</Text>
              </Pressable>
            );
          })}
        </View>
      </SafeAreaView>
    </View>
  );
}

function StatCard({ icon, label, onPress }: { icon: LineIconName | string; label: string; onPress: () => void }) {
  const isNumber = /^\d+$/.test(icon);
  return <Pressable style={styles.statCard} onPress={onPress}>{isNumber ? <Text style={styles.statNumber}>{icon}</Text> : <LineIcon name={icon as LineIconName} size={24} color="#20BFA5" />}<Text style={styles.statLabel}>{label}</Text></Pressable>;
}

function CareRow({ icon, title, description, onPress, showDivider = true }: { icon: LineIconName; title: string; description: string; onPress: () => void; showDivider?: boolean }) {
  return (
    <Pressable style={[styles.careRow, !showDivider && styles.careRowLast]} onPress={onPress}>
      <View style={styles.careIcon}><LineIcon name={icon} size={21} color="#46AA93" /></View>
      <View style={styles.careCopy}><Text style={styles.careTitle}>{title}</Text><Text style={styles.careDescription}>{description}</Text></View>
      <LineIcon name="chevron" size={17} color="#A1B1A7" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, position: 'relative', backgroundColor: '#FCFEFC' },
  safeArea: { flex: 1 },
  header: { height: 66, position: 'relative', flexDirection: 'row', alignItems: 'center', paddingLeft: 19, paddingRight: 105, gap: 7 },
  logo: { width: 157, height: 37, flexShrink: 0, alignSelf: 'center' },
  iconButton: { width: 44, height: 44, marginLeft: 'auto', justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' },
  notificationDot: { position: 'absolute', width: 8, height: 8, top: 8, right: 8, borderRadius: 4, backgroundColor: authPalette.brand, borderWidth: 2, borderColor: '#FFFFFF' },
  profileContainer: { paddingHorizontal: 19, paddingTop: 2 },
  mainScroll: { flex: 1 },
  content: { paddingHorizontal: 19, paddingTop: 0, paddingBottom: 20 },
  profileRow: { minHeight: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18 },
  profileName: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 14 },
  profileCaption: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12 },
  heroCard: { minHeight: 178, padding: 16, borderRadius: 24, borderWidth: 1, borderColor: '#EDF1ED', backgroundColor: '#EFFAF4', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', shadowColor: '#25483A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 2 },
  heroGradientLayer: { flexDirection: 'row', borderRadius: 24, overflow: 'hidden' },
  heroMascot: { width: 74, height: 78, marginRight: 12 },
  heroCopy: { flex: 1, minWidth: 190 },
  heroTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
  heroDescription: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 18, marginTop: 9 },
  healthButton: { height: 49, width: '100%', marginTop: 8, borderRadius: 16, overflow: 'hidden' },
  healthGradient: { flex: 1, overflow: 'hidden', borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  gradientBands: { flexDirection: 'row' },
  gradientBand: { flex: 1 },
  healthButtonText: { color: '#24675E', fontFamily: 'LatoBold', fontSize: 13 },
  pressed: { opacity: 0.8 },
  sectionHeading: { marginTop: 25, marginBottom: 11, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 17 },
  seeAll: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 12 },
  scheduleCard: { padding: 17, minHeight: 142, borderRadius: 22, borderWidth: 1, borderColor: '#EDF1ED', backgroundColor: '#FFFFFF', shadowColor: '#25483A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 14, elevation: 2 },
  pendingPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF3D6', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 },
  pendingDot: { width: 6, height: 6, borderRadius: 5, backgroundColor: '#A47723' },
  pendingText: { color: '#9B742C', fontFamily: 'LatoRegular', fontSize: 11 },
  confirmedPill: { backgroundColor: '#E4F1E8' },
  confirmedDot: { backgroundColor: '#21845F' },
  confirmedText: { color: '#126747' },
  scheduleEmpty: { padding: 18, borderRadius: 20, borderWidth: 1, borderColor: '#EDF1ED', backgroundColor: '#FFFFFF', alignItems: 'center', gap: 8 },
  scheduleEmptyText: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 13, textAlign: 'center' },
  scheduleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 12 },
  pillIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6F6EE' },
  scheduleCopy: { flex: 1 },
  scheduleName: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 15 },
  scheduleDetails: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 12, marginTop: 5 },
  scheduleChevron: { color: '#879B91', fontSize: 25 },
  logDoseLink: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, marginTop: 7, borderRadius: 14, backgroundColor: '#FFFFFFC9', borderWidth: 1, borderColor: '#E7EFEA' },
  logDoseText: { flex: 1, color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 12 },
  trackingTitle: { marginTop: 22, marginBottom: 12 },
  statsRow: { flexDirection: 'row', gap: 8 },
  statCard: { flex: 1, minHeight: 78, padding: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#BDE8DB', borderRadius: 16, backgroundColor: '#F4FCF8D9' },
  statNumber: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 24, lineHeight: 28 },
  statLabel: { color: '#678078', fontFamily: 'LatoRegular', fontSize: 9, textAlign: 'center', marginTop: 3 },
  careCard: { marginTop: 2, paddingHorizontal: 17, paddingVertical: 8, borderRadius: 22, borderWidth: 1, borderColor: '#EDF1ED', backgroundColor: '#FFFFFF', shadowColor: '#25483A', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 14, elevation: 2 },
  careRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EDF1EE' },
  careRowLast: { borderBottomWidth: 0 },
  careIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E6F6EE' },
  careCopy: { flex: 1, minWidth: 0 },
  careTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 24 },
  careDescription: { color: '#526D63', fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 5 },
  bottomNav: { minHeight: 67, backgroundColor: '#FFFFFFF5', borderTopWidth: 1, borderTopColor: '#EDF1ED', flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 4 },
  navItem: { alignItems: 'center', justifyContent: 'center', minWidth: 52, gap: 5 },
  navLabel: { color: '#8B9992', fontFamily: 'LatoRegular', fontSize: 9, lineHeight: 12 },
  navActive: { color: authPalette.brand },
});
