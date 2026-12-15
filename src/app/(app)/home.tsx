import { colors } from '../../theme';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Image, BackgroundImage, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BackgroundImage } from '../../components/BackgroundImage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, type Href } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { authPalette, LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { useLanguage } from '../../i18n/LanguageProvider';
import { LineIcon, type LineIconName } from '../../components/LineIcon';
import { AppProfileStrip } from '../../components/AppProfileStrip';
import { medicationApi, type MedicationSchedule } from '../../features/medications/medicationApi';

const logo = require('../../assets/healmata-logo.png');
const mascot = require('../../assets/healmata-mascot.png');
const makeGradientColors = (start: [number, number, number], end: [number, number, number]) =>
  Array.from({ length: 32 }, (_, index) => {
    const position = index / 31;
    const [red, green, blue] = start.map((value, channel) => Math.round(value + (end[channel] - value) * position));
    return `rgb(${red}, ${green}, ${blue})`;
  });

const statGradientColors = makeGradientColors([232, 249, 242], [255, 255, 255]);

/** Calendar date in the product's operating timezone, independent of device timezone. */
function getTodayInVietnam() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

async function listAllMedicationSchedules(profileId: string) {
  const items: MedicationSchedule[] = [];
  let page = 1;
  let hasMore = true;

  // The API currently defaults to 20 items per page. Keep requesting pages
  // until the server says there are no more results.
  while (hasMore && page <= 100) {
    const result = await medicationApi.list(profileId, undefined, page, 20);
    items.push(...result.items);
    hasMore = result.pagination?.has_more === true;
    page += 1;
  }

  return items;
}

export default function HomeScreen() {
  const { t } = useLanguage();
  const currentUser = useAuthStore((store) => store.currentUser);
  const name = currentUser?.fullName || 'Ngọc Mai';
  // Medication endpoints require a health profile ID, never the login account ID.
  const profileId = currentUser?.profileId || '';
  const healthAccount = currentUser?.userId || 'local';
  const [healthEntryCount, setHealthEntryCount] = useState(168);
  const [todaySchedules, setTodaySchedules] = useState<MedicationSchedule[]>([]);
  const [confirmedDoses, setConfirmedDoses] = useState<Record<string, boolean>>({});
  const [loadingSchedules, setLoadingSchedules] = useState(true);
  const [scheduleError, setScheduleError] = useState('');

  // Reload whenever this screen regains focus so newly created schedules appear.
  useFocusEffect(useCallback(() => {
    let active = true;
    const loadTodaySchedules = async () => {
      setLoadingSchedules(true);
      setScheduleError('');
      try {
        if (!profileId) {
          throw new Error('Tài khoản chưa có hồ sơ sức khỏe (Profile ID). Vui lòng hoàn tất hồ sơ hoặc đăng nhập lại.');
        }

        const [allSchedules, rawReceipts, rawHealth] = await Promise.all([
          listAllMedicationSchedules(profileId),
          SecureStore.getItemAsync(`HEALMATA_MEDICATION_RECEIPTS_${profileId}`),
          SecureStore.getItemAsync(`HEALMATA_HEALTH_${healthAccount}`),
        ]);

        const targetDate = getTodayInVietnam();
        // The API stores weekdays as ISO values: Monday=1 ... Sunday=7.
        const jsWeekday = new Date(`${targetDate}T12:00:00.000Z`).getUTCDay();
        const weekday = jsWeekday === 0 ? 7 : jsWeekday;
        const due = allSchedules.filter((schedule) => {
          if (schedule.status !== 'ACTIVE') return false;
          const recurrence = schedule.recurrence;
          if (recurrence.start_date > targetDate || (recurrence.end_date && recurrence.end_date < targetDate)) return false;

          switch (recurrence.type) {
            case 'ONE_TIME':
              return recurrence.start_date === targetDate;
            case 'WEEKDAYS':
              return (recurrence.days_of_week ?? []).includes(weekday);
            case 'DAILY':
              return true;
            default:
              return false;
          }
        });

        const savedReceipts: Array<{ scheduleId?: string; date?: string; events?: Array<{ status?: string }> }> =
          rawReceipts ? JSON.parse(rawReceipts) : [];
        const status: Record<string, boolean> = {};
        due.forEach((schedule) => {
          const receipt = savedReceipts.find((entry) =>
            entry.scheduleId === schedule.schedule_id && entry.date === targetDate
          );
          const latest = receipt?.events?.[receipt.events.length - 1];
          status[schedule.schedule_id] = latest?.status === 'taken';
        });

        const savedHealth = rawHealth ? JSON.parse(rawHealth) : null;
        if (active) {
          setTodaySchedules(due);
          setConfirmedDoses(status);
          setHealthEntryCount(Array.isArray(savedHealth) ? savedHealth.length : 168);
        }
      } catch (error) {
        if (active) {
          setTodaySchedules([]);
          setConfirmedDoses({});
          setScheduleError(error instanceof Error ? error.message : 'Không thể tải lịch thuốc. Vui lòng thử lại.');
        }
      } finally {
        if (active) setLoadingSchedules(false);
      }
    };

    void loadTodaySchedules();
    return () => { active = false; };
  }, [profileId, healthAccount]));

  return (
    <View style={styles.background}>
      <SafeAreaView style={styles.safeArea} edges={[]}>
        <AppScreenHeader variant="home">
          <Image source={logo} resizeMode="contain" style={styles.logo} accessibilityLabel="HealMata" />
          <Pressable accessibilityRole="button" accessibilityLabel={t('notifications')} style={styles.iconButton} onPress={() => Alert.alert(t('notifications'), t('noNewNotifications'))}>
            <LineIcon name="bell" color={authPalette.brand} />
          </Pressable>
          <LanguagePicker placement="home" />
        </AppScreenHeader>
        <AppProfileStrip />
        <ScrollView style={styles.mainScroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          
          <View style={styles.heroCard}>
            <Image source={mascot} resizeMode="contain" style={styles.heroMascot} accessibilityLabel="HealMata sprout mascot" />
            <View style={styles.heroCopy}>
              <Text style={styles.heroTitle}>{t('greeting')} {name}!{'\n'}{t('howAreYou')}</Text>
              <Text style={styles.heroDescription}>{t('dailyCare')}</Text>
            </View>
            <Pressable style={({ pressed }) => [styles.healthButton, pressed ? styles.pressed : null]} onPress={() => router.push({ pathname: '/health', params: { mode: 'choose' } } as Href)}>
              <BackgroundImage source={require('../../assets/cta-gradient.png')} resizeMode="stretch" imageStyle={styles.healthGradientImage} style={styles.healthGradient}>
                <Text style={styles.healthButtonText}>{t('recordHealth')}</Text>
              </BackgroundImage>
            </Pressable>
          </View>

          <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{t('todaySchedule')}</Text><Pressable onPress={() => router.push('/medications' as Href)}><Text style={styles.seeAll}>{t('seeAll')}</Text></Pressable></View>
          {loadingSchedules ? <ActivityIndicator color={authPalette.brand} style={{ marginVertical: 18 }} /> : null}
          {scheduleError ? <View style={styles.scheduleError}><Text accessibilityRole="alert" style={styles.scheduleErrorText}>{scheduleError}</Text></View> : null}
          {!loadingSchedules && !scheduleError && todaySchedules.length ? todaySchedules.map((schedule) => {
            const confirmed = confirmedDoses[schedule.schedule_id] === true;
            return <Pressable key={schedule.schedule_id} style={styles.scheduleCard} onPress={() => router.push({ pathname: '/medication-log', params: { scheduleId: schedule.schedule_id, profileId } } as Href)}>
              <View style={[styles.pendingPill, confirmed && styles.confirmedPill]}><View style={[styles.pendingDot, confirmed && styles.confirmedDot]} /><Text style={[styles.pendingText, confirmed && styles.confirmedText]}>{confirmed ? 'Đã xác nhận' : 'Chưa xác nhận'}</Text></View>
              <View style={styles.scheduleRow}>
                <View style={styles.pillIcon}><LineIcon name="pill" size={20} color={colors.iconBrand} /></View>
                <View style={styles.scheduleCopy}>
                  <Text style={styles.scheduleName}>{schedule.medication_name}</Text>
                  <Text style={styles.scheduleDetails}>{schedule.recurrence.local_times.join(', ')} · {schedule.instructions || 'Theo hướng dẫn đã nhập'}</Text>
                </View>
                <LineIcon name="chevron" size={17} color={colors.iconMuted} />
              </View>
            </Pressable>;
          }) : null}
          {!loadingSchedules && !scheduleError && todaySchedules.length === 0 ? <View style={styles.scheduleEmpty}><Text style={styles.scheduleEmptyText}>Không có lần dùng thuốc trong ngày này.</Text><Pressable onPress={() => router.push('/medications' as Href)}><Text style={styles.seeAll}>Xem lịch thuốc</Text></Pressable></View> : null}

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
      </SafeAreaView>
    </View>
  );
}

function StatCard({ icon, label, onPress }: { icon: LineIconName | string; label: string; onPress: () => void }) {
  const isNumber = /^\d+$/.test(icon);
  return <Pressable style={styles.statCard} onPress={onPress}><View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.statGradientLayer]}>{statGradientColors.map((color, index) => <View key={index} style={[styles.gradientBand, { backgroundColor: color }]} />)}</View>{isNumber ? <Text style={styles.statNumber}>{icon}</Text> : <LineIcon name={icon as LineIconName} size={26} color={authPalette.brand} />}<Text style={styles.statLabel}>{label}</Text></Pressable>;
}

function CareRow({ icon, title, description, onPress, showDivider = true }: { icon: LineIconName; title: string; description: string; onPress: () => void; showDivider?: boolean }) {
  return (
    <Pressable style={[styles.careRow, !showDivider && styles.careRowLast]} onPress={onPress}>
      <View style={styles.careIcon}><LineIcon name={icon} size={21} color={colors.iconBrand} /></View>
      <View style={styles.careCopy}><Text style={styles.careTitle}>{title}</Text><Text style={styles.careDescription}>{description}</Text></View>
      <LineIcon name="chevron" size={17} color={colors.iconMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
background: { flex: 1, position: 'relative', backgroundColor: 'transparent' },
safeArea: { flex: 1 },
logo: { width: 157, height: 37, flexShrink: 0, alignSelf: 'center' },
iconButton: { width: 44, height: 44, marginLeft: 'auto', justifyContent: 'center', alignItems: 'center', backgroundColor: 'transparent' },
mainScroll: { flex: 1 },
content: { paddingHorizontal: 19, paddingTop: 0, paddingBottom: 20 },
heroCard: { minHeight: 178, padding: 18, borderRadius: 23, borderWidth: 1, borderColor: colors.borderCard, backgroundColor: '#FFFFFF', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', shadowColor: colors.shadowColor, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 14, elevation: 2 },
heroMascot: { width: 74, height: 78, marginRight: 12 },
heroCopy: { flex: 1, minWidth: 190 },
heroTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
heroDescription: { color: authPalette.muted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 22, marginTop: 6 },
healthButton: { height: 46, width: '100%', marginTop: 10, borderRadius: 15, overflow: 'hidden' },
healthGradient: { flex: 1, overflow: 'hidden', borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
healthGradientImage: { borderRadius: 15 },
gradientBands: { flexDirection: 'row' },
gradientBand: { flex: 1 },
healthButtonText: { color: '#24675E', fontFamily: 'LatoBold', fontSize: 13, lineHeight: 18 },
pressed: { opacity: 0.8 },
sectionHeading: { marginTop: 20, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
sectionTitle: { color: colors.textSection, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
seeAll: { color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16 },
scheduleCard: { padding: 18, minHeight: 142, borderRadius: 23, borderWidth: 1, borderColor: colors.borderCard, backgroundColor: '#FFFFFF', shadowColor: colors.shadowColor, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 14, elevation: 2 },
pendingPill: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFF0CD', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5 },
pendingDot: { width: 6, height: 6, borderRadius: 5, backgroundColor: '#805500' },
pendingText: { color: '#805500', fontFamily: 'LatoRegular', fontSize: 12, lineHeight: 16 },
confirmedPill: { backgroundColor: colors.surfaceSuccess },
confirmedDot: { backgroundColor: '#21845F' },
confirmedText: { color: '#126747' },
scheduleEmpty: { padding: 18, borderRadius: 20, borderWidth: 1, borderColor: colors.borderCard, backgroundColor: '#FFFFFF', alignItems: 'center', gap: 8 },
scheduleError: { padding: 14, borderRadius: 14, borderWidth: 1, borderColor: '#F1C7C2', backgroundColor: '#FFF0EE' },
scheduleErrorText: { color: '#9E281D', fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20 },
scheduleEmptyText: { color: '#738781', fontFamily: 'LatoRegular', fontSize: 13, textAlign: 'center' },
scheduleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 12 },
pillIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMint },
scheduleCopy: { flex: 1 },
scheduleName: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 22 },
scheduleDetails: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 5 },
scheduleChevron: { color: '#879B91', fontSize: 25 },
logDoseLink: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, marginTop: 7, borderRadius: 14, backgroundColor: '#FFFFFFC9', borderWidth: 1, borderColor: '#E7EFEA' },
logDoseText: { flex: 1, color: authPalette.brandDark, fontFamily: 'LatoRegular', fontSize: 12 },
trackingTitle: { marginTop: 20, marginBottom: 12 },
statsRow: { flexDirection: 'row', gap: 8 },
statCard: { flex: 1, minHeight: 78, paddingVertical: 13, paddingHorizontal: 7, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CAE9DE', borderRadius: 16, backgroundColor: '#E8F9F2', overflow: 'hidden' },
statGradientLayer: { flexDirection: 'row', borderRadius: 16, overflow: 'hidden' },
statNumber: { color: authPalette.brand, fontFamily: 'LatoRegular', fontSize: 23, lineHeight: 28, marginBottom: 6 },
statLabel: { color: '#6C8376', fontFamily: 'LatoRegular', fontSize: 10, lineHeight: 14, textAlign: 'center' },
careCard: { marginTop: 2, paddingHorizontal: 17, paddingVertical: 8, borderRadius: 22, borderWidth: 1, borderColor: colors.borderCard, backgroundColor: '#FFFFFF', shadowColor: colors.shadowColor, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.05, shadowRadius: 14, elevation: 2 },
careRow: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.borderSoft },
careRowLast: { borderBottomWidth: 0 },
careIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceMint },
careCopy: { flex: 1, minWidth: 0 },
careTitle: { color: authPalette.ink, fontFamily: 'LatoBold', fontSize: 16, lineHeight: 24 },
careDescription: { color: colors.textMuted, fontFamily: 'LatoRegular', fontSize: 14, lineHeight: 21, marginTop: 5 }
});
