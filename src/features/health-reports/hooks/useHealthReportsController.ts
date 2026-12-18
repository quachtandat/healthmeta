import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '../../auth/stores/authStore';
import { useLanguage } from '../../../i18n/LanguageProvider';
import { addCalendarDays } from '../../health/utils/healthDemoData';
import type { HealthEntry, ReportSnapshot, ReportMode } from '../types/reportTypes';
import { aggregate } from '../services/reportAnalytics';
import { validateReportDateRange } from '../services/reportWorkflow';
import { createAndShareReportFile } from '../services/reportFileService';
import { createAndSaveReport, resolveAndSaveProcessingReports } from '../services/reportPersistenceService';
import { loadHealthReportsData } from '../services/reportLoadService';

type Mode = ReportMode;
const DEMO_DATE = '2026-10-28';

export function useHealthReportsController() {
  const params = useLocalSearchParams<{ profileId?: string; proxy?: string }>();
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const account = (typeof params.profileId === 'string' && params.profileId) || user?.userId || 'local';
  const isShared = account !== (user?.userId || 'local');
  const [entries, setEntries] = useState<HealthEntry[]>([]);
  const [reports, setReports] = useState<ReportSnapshot[]>([]);
  const [period, setPeriod] = useState(30);
  const [mode, setMode] = useState<Mode>('analysis');
  const [selected, setSelected] = useState<ReportSnapshot | null>(null);
  const [canRead, setCanRead] = useState(!isShared);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<'html' | 'pdf' | null>(null);
  const [includeHealth, setIncludeHealth] = useState(true);
  const [includeMedication, setIncludeMedication] = useState(false);
  const [draftPeriod, setDraftPeriod] = useState(30);
  const [draftFrom, setDraftFrom] = useState(addCalendarDays(DEMO_DATE, -29));
  const [draftTo, setDraftTo] = useState(DEMO_DATE);
  const [showPeriodOptions, setShowPeriodOptions] = useState(false);
  const [datePicker, setDatePicker] = useState<'from' | 'to' | null>(null);
  const [showSources, setShowSources] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await loadHealthReportsData({
        account,
        isShared,
        subjectName: user?.fullName || 'Ngọc Mai',
      });
      setCanRead(result.canRead);
      setEntries(result.entries);
      setReports(result.reports);
    } catch {
      Alert.alert(en ? 'Unable to load reports' : 'Không thể tải báo cáo', en ? 'Please try again.' : 'Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [account, en, isShared, user?.fullName]);
  useEffect(() => { void load(); }, [load]);

  const latestDate = useMemo(() => entries.reduce((latest, item) => item.date > latest ? item.date : latest, DEMO_DATE), [entries]);
  const from = addCalendarDays(latestDate, 1 - period);
  const sourceRows = useMemo(() => entries.filter(item => item.answers && item.date >= from && item.date <= latestDate), [entries, from, latestDate]);
  const summary = useMemo(() => aggregate(sourceRows, from, latestDate, period), [sourceRows, from, latestDate, period]);
  const subjectName = isShared ? (en ? 'Shared health profile' : 'Hồ sơ sức khỏe được chia sẻ') : (user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi'));

  const openConfigure=()=>{setDraftPeriod(period);setDraftFrom(addCalendarDays(latestDate,1-period));setDraftTo(latestDate);setIncludeHealth(true);setIncludeMedication(false);setMode('configure');};
  const createReport=async()=>{
    if(!canRead||saving)return;
    const rangeError = validateReportDateRange(draftPeriod, draftFrom, draftTo);
    if (rangeError) {
      Alert.alert(en?'Invalid date range':'Khoảng ngày không hợp lệ',en?`Choose exactly ${draftPeriod} days and ensure the start date is not after the end date.`:`Chọn đúng khoảng ${draftPeriod} ngày và đảm bảo ngày bắt đầu không sau ngày kết thúc.`);return;
    }
    if(!includeHealth){Alert.alert(en?'Select health data':'Chọn dữ liệu sức khỏe',en?'Select health data to create an AI report.':'Chọn dữ liệu sức khỏe để tạo báo cáo AI.');return;}
    setSaving(true);
    try {
      const result = await createAndSaveReport({
        entries,
        existingReports: reports,
        account,
        subjectName,
        periodDays: draftPeriod,
        from: draftFrom,
        to: draftTo,
        includeHealth,
        includeMedication,
        english: en,
      });
      setReports(result.reports);
      setSelected(result.report);
      setMode('reports');
    } catch {
      Alert.alert(en ? 'Could not save report' : 'Không thể lưu báo cáo', en ? 'Check device storage and try again.' : 'Kiểm tra bộ nhớ thiết bị rồi thử lại.');
    } finally {
      setSaving(false);
    }
  };
  const pollReports = async () => {
    const next = await resolveAndSaveProcessingReports(account, reports);
    setReports(next);
    if (selected) setSelected(next.find((report) => report.id === selected.id) || selected);
  };

  const exportReport = async (report: ReportSnapshot, format: 'html' | 'pdf') => {
    if (exporting) return;
    setExporting(format);
    try {
      const result = await createAndShareReportFile(report, format, en);
      if (!result.shared) {
        Alert.alert(en ? 'File created' : 'Đã tạo tệp', en ? `Saved to: ${result.uri}` : `Tệp đã được tạo tại: ${result.uri}`);
      }
    } catch (error) {
      Alert.alert(en ? 'Export failed' : 'Xuất tệp thất bại', error instanceof Error ? error.message : (en ? 'Please try again.' : 'Vui lòng thử lại.'));
    } finally { setExporting(null); }
  };


return { en, user, account, isShared, entries, reports, setReports, period, setPeriod, mode, setMode, selected, setSelected, canRead, loading, saving, exporting, includeHealth, setIncludeHealth, includeMedication, setIncludeMedication, draftPeriod, setDraftPeriod, draftFrom, setDraftFrom, draftTo, setDraftTo, showPeriodOptions, setShowPeriodOptions, datePicker, setDatePicker, showSources, setShowSources, latestDate, from, sourceRows, summary, subjectName, load, openConfigure, createReport, pollReports, exportReport };
}
