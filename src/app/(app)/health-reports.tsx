import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, ImageBackground, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { AppScreenHeader } from '../../components/AppScreenHeader';
import { AppCard } from '../../components/AppCard';
import { LineIcon } from '../../components/LineIcon';
import { LanguagePicker } from '../../features/auth/components/AuthFlowLayout';
import { useAuthStore } from '../../features/auth/stores/authStore';
import { useLanguage } from '../../i18n/LanguageProvider';
import { colors } from '../../theme';

type HealthEntry = {
  id: string; metric: string; value: string; unit: string; date: string; time: string;
  source: string; actor: string; sample?: boolean; answers?: Record<string, number | string | null>;
};
type ReportSnapshot = {
  id: string; createdAt: string; subjectId: string; subjectName: string;
  periodDays: number; from: string; to: string; timezone: string;
  sourceCount: number; coveredDays: number; missingDays: number;
  averageSleep: number | null; averageEnergy: number | null;
  averageSleepQuality: number | null; averageStress: number | null;
  symptomDays: number; fatigueDays: number; sources: HealthEntry[];
  templateVersion: string; status: 'saved-local';
};
const periods = [3, 7, 30, 60, 90];
const dateOffset = (date: string, offset: number) => {
  const value = new Date(date + 'T12:00:00Z');
  value.setUTCDate(value.getUTCDate() + offset);
  return value.toISOString().slice(0, 10);
};
const entriesKey = (id: string) => `HEALMATA_HEALTH_${id}`;
const reportsKey = (id: string) => `HEALMATA_REPORTS_${id}`;
const formatDate = (value: string, en: boolean) => {
  const [year, month, day] = value.split('-');
  return en ? `${month}/${day}/${year}` : `${day}/${month}/${year}`;
};
const average = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;

export default function HealthReportsScreen() {
  const params = useLocalSearchParams<{ profileId?: string; proxy?: string }>();
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const account = (typeof params.profileId === 'string' && params.profileId) || user?.userId || 'local';
  const isShared = account !== (user?.userId || 'local');
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [reports, setReports] = useState<ReportSnapshot[]>([]);
  const [period, setPeriod] = useState(30);
  const [mode, setMode] = useState<'analysis' | 'preview' | 'reports' | 'detail'>('analysis');
  const [selected, setSelected] = useState<ReportSnapshot | null>(null);
  const [canRead, setCanRead] = useState(!isShared);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let allowed = !isShared;
      if (isShared) {
        const raw = await SecureStore.getItemAsync('HEALMATA_FAMILY_SHARED_INVITE');
        const invite = raw ? JSON.parse(raw) as { status?: string; scopes?: string[] } : null;
        const scopes = (invite?.scopes || []).map(scope => scope.toLocaleLowerCase());
        allowed = invite?.status === 'active' && scopes.some(scope => scope.includes('dữ liệu sức khỏe') || scope.includes('health records'));
      }
      setCanRead(allowed);
      if (!allowed) { setEntries([]); setReports([]); return; }
      const [rawEntries, rawReports] = await Promise.all([
        SecureStore.getItemAsync(entriesKey(account)),
        SecureStore.getItemAsync(reportsKey(account)),
      ]);
      const parsedEntries = JSON.parse(rawEntries || '[]') as HealthEntry[];
      const parsedReports = JSON.parse(rawReports || '[]') as ReportSnapshot[];
      setEntries(Array.isArray(parsedEntries) ? parsedEntries : []);
      setReports(Array.isArray(parsedReports) ? parsedReports : []);
    } catch {
      Alert.alert(en ? 'Unable to load reports' : 'Không thể tải báo cáo', en ? 'Please try again.' : 'Vui lòng thử lại.');
    } finally { setLoading(false); }
  }, [account, en, isShared]);

  useEffect(() => { void load(); }, [load]);

  const latestDate = useMemo(() => entries.reduce((latest, item) => item.date > latest ? item.date : latest, '2026-10-27'), [entries]);
  const from = dateOffset(latestDate, 1 - period);
  const sourceRows = useMemo(() => entries.filter(item => item.answers && item.date >= from && item.date <= latestDate), [entries, from, latestDate]);
  const coveredDays = useMemo(() => new Set(sourceRows.map(item => item.date)).size, [sourceRows]);
  const answerValues = (key: string) => sourceRows.map(item => item.answers?.[key]).filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  const avgSleep = average(answerValues('sleepHours'));
  const avgEnergy = average(answerValues('feeling'));
  const avgQuality = average(answerValues('sleepQuality'));
  const avgStress = average(answerValues('stress'));
  const symptomDays = new Set(sourceRows.filter(item => item.answers?.symptom && item.answers.symptom !== 'none').map(item => item.date)).size;
  const fatigueDays = new Set(sourceRows.filter(item => item.answers?.symptom === 'fatigue').map(item => item.date)).size;
  const subjectName = isShared ? (en ? 'Shared health profile' : 'Hồ sơ sức khỏe được chia sẻ') : (user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi'));

  const buildSnapshot = (): ReportSnapshot => ({
    id: 'RPT-' + Date.now().toString(36).toUpperCase(),
    createdAt: new Date().toISOString(),
    subjectId: account,
    subjectName,
    periodDays: period,
    from,
    to: latestDate,
    timezone: 'Asia/Ho_Chi_Minh',
    sourceCount: sourceRows.length,
    coveredDays,
    missingDays: Math.max(0, period - coveredDays),
    averageSleep: avgSleep,
    averageEnergy: avgEnergy,
    averageSleepQuality: avgQuality,
    averageStress: avgStress,
    symptomDays,
    fatigueDays,
    sources: sourceRows.map(item => ({ ...item, answers: item.answers ? { ...item.answers } : undefined })),
    templateVersion: 'HM-REPORT-TEMPLATE-1.0',
    status: 'saved-local',
  });

  const createReport = async () => {
    if (!canRead || saving) return;
    setSaving(true);
    try {
      const report = buildSnapshot();
      const next = [report, ...reports];
      await SecureStore.setItemAsync(reportsKey(account), JSON.stringify(next));
      setReports(next);
      setSelected(report);
      setMode('detail');
    } catch {
      Alert.alert(en ? 'Could not save report' : 'Không thể lưu báo cáo', en ? 'Check device storage and try again.' : 'Kiểm tra bộ nhớ thiết bị rồi thử lại.');
    } finally { setSaving(false); }
  };

  const shareReport = async (report: ReportSnapshot) => {
    const message = [
      en ? 'HEALTH SUMMARY REPORT' : 'BÁO CÁO TÓM TẮT SỨC KHỎE',
      `${report.subjectName} · ${formatDate(report.from, en)} – ${formatDate(report.to, en)}`,
      `${en ? 'Recorded days' : 'Ngày có dữ liệu'}: ${report.coveredDays}/${report.periodDays}`,
      `${en ? 'Check-ins' : 'Lượt hỏi đáp'}: ${report.sourceCount}`,
      `${en ? 'Average sleep' : 'Thời lượng ngủ TB'}: ${report.averageSleep === null ? '—' : report.averageSleep.toFixed(1) + (en ? ' hours' : ' giờ')}`,
      `${en ? 'Symptom days' : 'Ngày có biểu hiện'}: ${report.symptomDays}`,
      `${en ? 'Fatigue days' : 'Ngày mệt mỏi'}: ${report.fatigueDays}`,
      en ? 'This summary reflects recorded information only. It is not a diagnosis.' : 'Báo cáo chỉ tổng hợp thông tin đã ghi nhận, không phải chẩn đoán.',
    ].join('\n');
    try { await Share.share({ title: en ? 'Health summary report' : 'Báo cáo sức khỏe', message }); }
    catch { Alert.alert(en ? 'Share unavailable' : 'Không thể chia sẻ', en ? 'Please try again.' : 'Vui lòng thử lại.'); }
  };

  const title = mode === 'analysis' ? (en ? 'Health analysis' : 'Phân tích sức khỏe') :
    mode === 'preview' ? (en ? 'Report preview' : 'Xem trước báo cáo') :
    mode === 'reports' ? (en ? 'Report history' : 'Lịch sử báo cáo') :
    (en ? 'Report details' : 'Chi tiết báo cáo');

  const goBack = () => {
    if (mode === 'analysis') router.back();
    else if (mode === 'preview') setMode('analysis');
    else if (mode === 'reports') setMode('analysis');
    else setMode('reports');
  };

  const metricRow = (label: string, value: string) => (
    <View style={styles.metricRow} key={label}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></View>
  );

  const renderSnapshot = (report: ReportSnapshot) => (
    <>
      <AppCard variant="soft">
        <Text style={styles.cardTitle}>{en ? 'Report overview' : 'Tổng quan báo cáo'}</Text>
        {metricRow(en ? 'Profile' : 'Hồ sơ', report.subjectName)}
        {metricRow(en ? 'Reporting period' : 'Kỳ báo cáo', `${formatDate(report.from, en)} – ${formatDate(report.to, en)}`)}
        {metricRow(en ? 'Recorded days' : 'Ngày có dữ liệu', `${report.coveredDays}/${report.periodDays}`)}
        {metricRow(en ? 'Missing days' : 'Ngày chưa có dữ liệu', String(report.missingDays))}
        {metricRow(en ? 'Check-ins' : 'Lượt hỏi đáp', String(report.sourceCount))}
        {metricRow(en ? 'Average sleep' : 'Thời lượng ngủ trung bình', report.averageSleep === null ? '—' : `${report.averageSleep.toFixed(1)} ${en ? 'hours' : 'giờ'}`)}
        {metricRow(en ? 'Symptom days' : 'Ngày có biểu hiện', String(report.symptomDays))}
        {metricRow(en ? 'Fatigue days' : 'Ngày mệt mỏi', String(report.fatigueDays))}
      </AppCard>
      <AppCard variant="soft">
        <Text style={styles.cardTitle}>{en ? 'Daily wellbeing records' : 'Các chỉ số từ hỏi đáp'}</Text>
        {metricRow(en ? 'Average energy' : 'Mức năng lượng trung bình', report.averageEnergy === null ? '—' : report.averageEnergy.toFixed(1) + ' / 5')}
        {metricRow(en ? 'Average sleep quality' : 'Chất lượng giấc ngủ trung bình', report.averageSleepQuality === null ? '—' : report.averageSleepQuality.toFixed(1) + ' / 5')}
        {metricRow(en ? 'Average stress' : 'Mức căng thẳng trung bình', report.averageStress === null ? '—' : report.averageStress.toFixed(1) + ' / 5')}
        <Text style={styles.note}>{en ? 'Values describe answers recorded in the selected period. They are not a diagnosis or treatment recommendation.' : 'Các giá trị chỉ mô tả câu trả lời đã ghi nhận trong kỳ được chọn; không phải chẩn đoán hoặc khuyến nghị điều trị.'}</Text>
      </AppCard>
      <AppCard variant="soft">
        <Text style={styles.cardTitle}>{en ? 'Snapshot information' : 'Thông tin bản chụp dữ liệu'}</Text>
        {metricRow('Report ID', report.id)}
        {metricRow(en ? 'Created' : 'Thời điểm tạo', new Date(report.createdAt).toLocaleString(en ? 'en-US' : 'vi-VN'))}
        {metricRow('Timezone', report.timezone)}
        {metricRow(en ? 'Template version' : 'Phiên bản mẫu', report.templateVersion)}
        <Text style={styles.note}>{en ? 'This report is an immutable local snapshot. Editing source records does not change this saved report.' : 'Đây là bản chụp được lưu trên thiết bị. Khi dữ liệu nguồn thay đổi, báo cáo đã lưu không tự thay đổi.'}</Text>
      </AppCard>
      <AppCard variant="soft">
        <Text style={styles.cardTitle}>{en ? 'Source records' : 'Dữ liệu nguồn'}</Text>
        {report.sources.length ? report.sources.slice(0, 12).map(item => (
          <View key={item.id} style={styles.sourceRow}>
            <Text style={styles.metricValue}>{formatDate(item.date, en)} · {item.time}</Text>
            <Text style={styles.metricLabel}>{item.metric} · {item.source}</Text>
          </View>
        )) : <Text style={styles.note}>{en ? 'No source records were found for this period.' : 'Không tìm thấy bản ghi nguồn trong kỳ này.'}</Text>}
        {report.sources.length > 12 ? <Text style={styles.note}>{en ? `Showing 12 of ${report.sources.length} source records.` : `Đang hiển thị 12/${report.sources.length} bản ghi nguồn.`}</Text> : null}
      </AppCard>
    </>
  );

  return (
    <ImageBackground source={require('../../assets/background-mint.png')} resizeMode="stretch" style={styles.background}>
      <SafeAreaView style={styles.safe} edges={[]}>
        <AppScreenHeader variant="standard">
          <Pressable onPress={goBack} style={styles.back}><LineIcon name="chevron" size={20} color={colors.brand} style={{ transform: [{ rotate: '180deg' }] }} /></Pressable>
          <Text style={styles.headerTitle}>{title}</Text>
          <LanguagePicker placement="home" />
        </AppScreenHeader>
        <View style={styles.profileStrip}><Text style={styles.profileName}>{subjectName}</Text><Text style={styles.profileCaption}>{en ? 'Health report · Data access is checked separately from feature access' : 'Báo cáo sức khỏe · Quyền dữ liệu được kiểm tra độc lập với quyền sử dụng tính năng'}</Text></View>
        <ScrollView contentContainerStyle={styles.content}>
          {loading ? <AppCard><Text style={styles.note}>{en ? 'Loading records…' : 'Đang tải dữ liệu…'}</Text></AppCard> :
          !canRead ? <AppCard variant="soft"><Text style={styles.cardTitle}>{en ? 'Access unavailable' : 'Không có quyền truy cập'}</Text><Text style={styles.note}>{en ? 'You no longer have permission to view this profile’s health data. A subscription does not grant access to another person’s records.' : 'Bạn không còn quyền xem dữ liệu sức khỏe của hồ sơ này. Gói dịch vụ không cấp quyền truy cập dữ liệu của người khác.'}</Text></AppCard> :
          <>
            {mode === 'analysis' && <>
              <AppCard variant="soft">
                <Text style={styles.cardTitle}>{en ? 'AI-assisted health analysis' : 'Phân tích và báo cáo sức khỏe'}</Text>
                <Text style={styles.note}>{en ? 'Choose a period to review the health check-ins saved for this profile.' : 'Chọn khoảng thời gian để xem các lượt hỏi đáp sức khỏe đã lưu của hồ sơ này.'}</Text>
                <Text style={styles.fieldLabel}>{en ? 'Analysis period' : 'Kỳ phân tích'}</Text>
                <View style={styles.periods}>{periods.map(days => <Pressable key={days} onPress={() => setPeriod(days)} style={[styles.period, period === days && styles.periodSelected]}><Text style={[styles.periodText, period === days && styles.periodTextSelected]}>{days} {en ? 'days' : 'ngày'}</Text></Pressable>)}</View>
                <View style={styles.coverage}><View style={styles.dot}/><Text style={styles.coverageText}>{coveredDays}/{period} {en ? 'days with records' : 'ngày có dữ liệu'}</Text></View>
                <Text style={styles.note}>{en ? `Actual data range: ${formatDate(from, en)} – ${formatDate(latestDate, en)} · Asia/Ho_Chi_Minh` : `Khoảng dữ liệu thực tế: ${formatDate(from, en)} – ${formatDate(latestDate, en)} · Asia/Ho_Chi_Minh`}</Text>
              </AppCard>
              <AppCard variant="soft">
                <Text style={styles.cardTitle}>{en ? 'Summary of recorded information' : 'Tổng hợp dữ liệu đã ghi nhận'}</Text>
                {metricRow(en ? 'Check-ins' : 'Lượt hỏi đáp', String(sourceRows.length))}
                {metricRow(en ? 'Average sleep' : 'Thời lượng ngủ trung bình', avgSleep === null ? '—' : `${avgSleep.toFixed(1)} ${en ? 'hours' : 'giờ'}`)}
                {metricRow(en ? 'Symptom days' : 'Ngày có biểu hiện', String(symptomDays))}
                {metricRow(en ? 'Fatigue days' : 'Ngày mệt mỏi', String(fatigueDays))}
                {metricRow(en ? 'Days without records' : 'Ngày chưa có dữ liệu', String(Math.max(0, period - coveredDays)))}
                <Text style={styles.note}>{en ? 'Missing dates are not treated as zero and are not connected as continuous data.' : 'Ngày thiếu dữ liệu không được tính thành 0 và không được nối thành xu hướng liên tục.'}</Text>
              </AppCard>
              <Pressable style={styles.primary} onPress={() => setMode('preview')}><Text style={styles.primaryText}>{en ? 'Preview report' : 'Xem trước báo cáo'}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Report history' : 'Lịch sử báo cáo'} ({reports.length})</Text></Pressable>
            </>}
            {mode === 'preview' && <>
              <AppCard variant="soft"><Text style={styles.cardTitle}>{en ? 'Review before creating' : 'Kiểm tra trước khi tạo'}</Text>
                {metricRow(en ? 'Profile' : 'Hồ sơ', subjectName)}
                {metricRow(en ? 'Period' : 'Kỳ báo cáo', `${period} ${en ? 'days' : 'ngày'}`)}
                {metricRow(en ? 'Date range' : 'Khoảng ngày', `${formatDate(from, en)} – ${formatDate(latestDate, en)}`)}
                {metricRow(en ? 'Source records' : 'Bản ghi nguồn', String(sourceRows.length))}
                {metricRow(en ? 'Recorded days' : 'Ngày có dữ liệu', `${coveredDays}/${period}`)}
                <Text style={styles.note}>{en ? 'Only saved health check-ins are included. Unsynced local drafts and medication adherence are not inferred or added.' : 'Chỉ đưa vào các lượt hỏi đáp sức khỏe đã lưu. Bản nháp chưa đồng bộ và việc tuân thủ thuốc không được suy diễn hoặc tự thêm vào báo cáo.'}</Text>
              </AppCard>
              {renderSnapshot(buildSnapshot())}
              <Pressable disabled={saving} style={[styles.primary, saving && styles.disabled]} onPress={() => void createReport()}><Text style={styles.primaryText}>{saving ? (en ? 'Saving…' : 'Đang lưu…') : (en ? 'Create report snapshot' : 'Tạo bản báo cáo')}</Text></Pressable>
              <Pressable style={styles.secondary} onPress={() => setMode('analysis')}><Text style={styles.secondaryText}>{en ? 'Back to analysis' : 'Quay lại phân tích'}</Text></Pressable>
            </>}
            {mode === 'reports' && <>
              <AppCard variant="soft"><Text style={styles.cardTitle}>{en ? 'Saved reports' : 'Báo cáo đã lưu'}</Text>
                {reports.length ? reports.map(report => <Pressable key={report.id} style={styles.reportRow} onPress={() => { setSelected(report); setMode('detail'); }}>
                  <View style={styles.reportIcon}><LineIcon name="chart" size={19} color={colors.brand}/></View>
                  <View style={{ flex: 1 }}><Text style={styles.metricValue}>{report.id}</Text><Text style={styles.metricLabel}>{report.periodDays} {en ? 'days' : 'ngày'} · {formatDate(report.from, en)} – {formatDate(report.to, en)}</Text><Text style={styles.status}>{en ? 'Saved on this device' : 'Đã lưu trên thiết bị'}</Text></View>
                  <LineIcon name="chevron" size={17} color={colors.textMuted}/>
                </Pressable>) : <Text style={styles.note}>{en ? 'No reports have been created yet.' : 'Chưa có báo cáo nào được tạo.'}</Text>}
              </AppCard>
              <Pressable style={styles.primary} onPress={() => setMode('analysis')}><Text style={styles.primaryText}>{en ? 'Create another report' : 'Tạo báo cáo mới'}</Text></Pressable>
            </>}
            {mode === 'detail' && selected && <>
              {renderSnapshot(selected)}
              <Pressable style={styles.primary} onPress={() => void shareReport(selected)}><Text style={styles.primaryText}>{en ? 'Review and share' : 'Xem lại và chia sẻ'}</Text></Pressable>
              <Text style={styles.note}>{en ? 'The system share sheet opens only after you tap. You choose the recipient. Sharing cannot be recalled after content leaves the app.' : 'Bảng chia sẻ của hệ điều hành chỉ mở sau khi bạn nhấn nút. Bạn tự chọn người nhận. Nội dung đã ra khỏi ứng dụng không thể được thu hồi.'}</Text>
              <Pressable style={styles.secondary} onPress={() => setMode('reports')}><Text style={styles.secondaryText}>{en ? 'Back to report history' : 'Về lịch sử báo cáo'}</Text></Pressable>
            </>}
          </>}
        </ScrollView>
      </SafeAreaView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 }, safe: { flex: 1, backgroundColor: 'transparent' },
  back: { width: 42, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontFamily: 'LatoBold', fontSize: 18, lineHeight: 24, color: colors.textHeading },
  profileStrip: { paddingHorizontal: 19, paddingBottom: 8 },
  profileName: { fontFamily: 'LatoBold', fontSize: 14, color: colors.textHeading },
  profileCaption: { fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 16, color: colors.textMuted, marginTop: 3 },
  content: { paddingHorizontal: 19, paddingTop: 8, paddingBottom: 28 },
  cardTitle: { fontFamily: 'LatoBold', fontSize: 18, lineHeight: 25, color: colors.textHeading, marginBottom: 8 },
  note: { fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 20, color: colors.textMuted, marginTop: 8 },
  fieldLabel: { fontFamily: 'LatoBold', fontSize: 13, color: colors.textSection, marginTop: 14, marginBottom: 9 },
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  period: { minWidth: 58, paddingHorizontal: 12, height: 39, borderRadius: 12, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  periodSelected: { backgroundColor: colors.surfaceMint, borderColor: colors.brand, borderWidth: 1.5 },
  periodText: { fontFamily: 'LatoRegular', fontSize: 13, color: colors.textMuted },
  periodTextSelected: { fontFamily: 'LatoBold', color: colors.brandDark },
  coverage: { flexDirection: 'row', alignItems: 'center', gap: 7, alignSelf: 'flex-start', backgroundColor: colors.surfaceSuccess, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6, marginTop: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.successText },
  coverageText: { fontFamily: 'LatoBold', fontSize: 12, color: colors.successText },
  metricRow: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  metricLabel: { flex: 1, fontFamily: 'LatoRegular', fontSize: 13, lineHeight: 19, color: colors.textMuted },
  metricValue: { flex: 1, fontFamily: 'LatoBold', fontSize: 13, lineHeight: 19, color: colors.textHeading, textAlign: 'right' },
  sourceRow: { paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  primary: { minHeight: 49, borderRadius: 15, backgroundColor: colors.brand, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 9 },
  primaryText: { fontFamily: 'LatoBold', fontSize: 15, color: '#FFFFFF' },
  secondary: { minHeight: 48, borderRadius: 15, borderWidth: 1, borderColor: colors.fieldBorder, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 9 },
  secondaryText: { fontFamily: 'LatoBold', fontSize: 14, color: colors.secondaryText },
  reportRow: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.borderDivider },
  reportIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.surfaceMint, alignItems: 'center', justifyContent: 'center' },
  status: { fontFamily: 'LatoBold', fontSize: 11, color: colors.successText, marginTop: 3 },
  disabled: { opacity: 0.55 },
});
