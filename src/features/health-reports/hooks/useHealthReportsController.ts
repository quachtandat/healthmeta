import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useAuthStore } from '../../auth/stores/authStore';
import { useLanguage } from '../../../i18n/LanguageProvider';
import { addCalendarDays } from '../../health/utils/healthDemoData';
import type { Aggregate, HealthEntry, ReportSnapshot, ReportMode } from '../types/reportTypes';
import { aggregate } from '../services/reportAnalytics';
import { validateReportDateRange } from '../services/reportWorkflow';
import { createAndShareBackendReportFile, createAndShareReportFile } from '../services/reportFileService';
import { createAndSaveReport, resolveAndSaveProcessingReports } from '../services/reportPersistenceService';
import { loadHealthReportsData } from '../services/reportLoadService';
import { getFamilyPermissions } from '../../family/services/familyPermissions';
import { reportApi, type BackendReportDetail, type BackendReportListItem } from '../api/reportApi';

type Mode = ReportMode;
const DEMO_DATE = '2026-10-28';
const todayDate = () => new Intl.DateTimeFormat('en-CA').format(new Date());

function emptyAggregate(from: string, to: string, days: number): Aggregate {
  return {
    from, to, days, records: 0, covered: 0, sampleCount: 0, sleep: null,
    sleepCount: 0, headaches: 0, fatigue: 0, cooccurrence: 0, score: null,
    categoryScores: [null, null, null, null], daily: [],
  };
}

function mapBackendReport(
  item: BackendReportListItem | BackendReportDetail,
  profileId: string,
  subjectName: string,
): ReportSnapshot {
  const status = item.status;
  const detail = item as BackendReportDetail;
  const from = item.from_date;
  const to = item.to_date;
  const aggregateValue = emptyAggregate(from, to, item.period_days);
  return {
    id: item.report_id,
    createdAt: item.created_at,
    subjectId: profileId,
    subjectName,
    periodDays: item.period_days,
    from,
    to,
    timezone: 'Asia/Ho_Chi_Minh',
    scope: { health: item.include_health, medication: item.include_medication },
    snapshot: [],
    ai: aggregateValue,
    previous: emptyAggregate(addCalendarDays(from, -item.period_days), addCalendarDays(from, -1), item.period_days),
    aiVersion: String(detail.provenance?.model_version ?? 'backend'),
    status: status === 'READY' ? 'ready' : status === 'FAILED' ? 'failed' : 'processing',
    backend: {
      status,
      operationId: detail.operation_id,
      sections: detail.sections,
      snapshot: detail.snapshot,
      provenance: detail.provenance,
      errorCode: detail.error_code,
      errorMessage: detail.error_message,
      locale: detail.default_locale ?? detail.locale,
    },
  };
}

export function useHealthReportsController() {
  const params = useLocalSearchParams<{ profileId?: string; proxy?: string }>();
  const { language } = useLanguage();
  const en = language === 'en';
  const user = useAuthStore(state => state.currentUser);
  const account = (typeof params.profileId === 'string' && params.profileId) || user?.profileId || 'local';
  const apiProfileId = account !== 'local' && !account.startsWith('prototype-') ? account : null;
  const isShared = params.proxy === '1' || account !== (user?.profileId || 'local');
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
  const pollingRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (apiProfileId) {
        let allowed = true;
        if (isShared) {
          const permissions = await getFamilyPermissions();
          allowed = permissions.healthRecords.read;
        }
        setCanRead(allowed);
        if (!allowed) {
          setEntries([]);
          setReports([]);
          return;
        }
        const items: BackendReportListItem[] = [];
        let cursor: string | undefined;
        let hasMore = true;
        for (let page = 0; page < 10 && hasMore; page += 1) {
          const result = await reportApi.list(apiProfileId, cursor);
          items.push(...result.items);
          cursor = result.next_cursor ?? undefined;
          hasMore = result.has_more && Boolean(cursor);
        }
        setEntries([]);
        setReports(items.map((item) => mapBackendReport(item, apiProfileId, user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi'))));
        return;
      }
      const result = await loadHealthReportsData({
        account,
        isShared,
        subjectName: user?.fullName || 'Ngọc Mai',
      });
      setCanRead(result.canRead);
      setEntries(result.entries);
      setReports(result.reports);
    } catch (error) {
      Alert.alert(en ? 'Unable to load reports' : 'Không thể tải báo cáo', error instanceof Error ? error.message : (en ? 'Please try again.' : 'Vui lòng thử lại.'));
    } finally {
      setLoading(false);
    }
  }, [account, apiProfileId, en, isShared, user?.fullName]);
  useEffect(() => { void load(); }, [load]);

  const latestDate = useMemo(
    () => apiProfileId ? todayDate() : entries.reduce((latest, item) => item.date > latest ? item.date : latest, DEMO_DATE),
    [apiProfileId, entries],
  );
  const from = addCalendarDays(latestDate, 1 - period);
  const sourceRows = useMemo(() => entries.filter(item => item.answers && item.date >= from && item.date <= latestDate), [entries, from, latestDate]);
  const summary = useMemo(() => aggregate(sourceRows, from, latestDate, period), [sourceRows, from, latestDate, period]);
  const subjectName = isShared ? (en ? 'Shared health profile' : 'Hồ sơ sức khỏe được chia sẻ') : (user?.fullName || (en ? 'My profile' : 'Hồ sơ của tôi'));

  const openConfigure = () => {
    setDraftPeriod(period);
    setDraftFrom(addCalendarDays(latestDate, 1 - period));
    setDraftTo(latestDate);
    setIncludeHealth(true);
    setIncludeMedication(false);
    setMode('configure');
  };

  const createReport = async () => {
    if (!canRead || saving) return;
    const rangeError = validateReportDateRange(draftPeriod, draftFrom, draftTo);
    if (rangeError) {
      Alert.alert(en ? 'Invalid date range' : 'Khoảng ngày không hợp lệ', en ? `Choose exactly ${draftPeriod} days and ensure the start date is not after the end date.` : `Chọn đúng khoảng ${draftPeriod} ngày và đảm bảo ngày bắt đầu không sau ngày kết thúc.`);
      return;
    }
    if (!includeHealth) {
      Alert.alert(en ? 'Select health data' : 'Chọn dữ liệu sức khỏe', en ? 'Select health data to create an AI report.' : 'Chọn dữ liệu sức khỏe để tạo báo cáo AI.');
      return;
    }
    if (apiProfileId && draftTo > latestDate) {
      Alert.alert(en ? 'End date is in the future' : 'Ngày kết thúc ở tương lai', en ? 'Choose today or an earlier date.' : 'Chọn ngày hôm nay hoặc ngày trước đó.');
      return;
    }
    setSaving(true);
    try {
      if (apiProfileId) {
        const created = await reportApi.create(apiProfileId, {
          period_days: draftPeriod,
          end_date: draftTo,
          locale: en ? 'en' : 'vi',
          scope: { health: true, medication: includeMedication },
        });
        const summaryItem: BackendReportListItem = {
          report_id: created.report_id,
          period_days: created.period_days,
          from_date: created.from_date,
          to_date: created.to_date,
          status: created.status,
          default_locale: created.locale,
          include_health: true,
          include_medication: includeMedication,
          created_at: new Date().toISOString(),
        };
        const report = mapBackendReport(summaryItem, apiProfileId, subjectName);
        setReports(current => [report, ...current.filter(item => item.id !== report.id)]);
        setSelected(report);
        setMode('detail');
        return;
      }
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
    } catch (error) {
      Alert.alert(en ? 'Could not create report' : 'Không thể tạo báo cáo', error instanceof Error ? error.message : (en ? 'Please try again.' : 'Vui lòng thử lại.'));
    } finally {
      setSaving(false);
    }
  };

  const pollReports = useCallback(async () => {
    if (pollingRef.current) return;
    pollingRef.current = true;
    try {
      if (apiProfileId) {
        const next = await Promise.all(reports.map(async (report) => {
          if (!report.backend || ['READY', 'FAILED'].includes(report.backend.status)) return report;
          try {
            const detail = await reportApi.get(apiProfileId, report.id, en ? 'en' : 'vi');
            return mapBackendReport(detail, apiProfileId, subjectName);
          } catch {
            return report;
          }
        }));
        setReports(next);
        if (selected) setSelected(next.find((report) => report.id === selected.id) || selected);
        return;
      }
      const next = await resolveAndSaveProcessingReports(account, reports);
      setReports(next);
      if (selected) setSelected(next.find((report) => report.id === selected.id) || selected);
    } finally {
      pollingRef.current = false;
    }
  }, [account, apiProfileId, en, reports, selected, subjectName]);

  const hasPendingReports = reports.some((report) => report.backend && ['QUEUED', 'GENERATING', 'VALIDATING'].includes(report.backend.status));
  useEffect(() => {
    if (!apiProfileId || !hasPendingReports) return;
    const interval = setInterval(() => { void pollReports(); }, 2500);
    return () => clearInterval(interval);
  }, [apiProfileId, hasPendingReports, pollReports]);

  const openReport = async (report: ReportSnapshot) => {
    setSelected(report);
    setShowSources(false);
    setMode('detail');
    if (!apiProfileId || !report.backend) return;
    try {
      const detail = await reportApi.get(apiProfileId, report.id, en ? 'en' : 'vi');
      const updated = mapBackendReport(detail, apiProfileId, subjectName);
      setSelected(updated);
      setReports(current => current.map(item => item.id === updated.id ? updated : item));
    } catch (error) {
      Alert.alert(en ? 'Could not load report' : 'Không tải được báo cáo', error instanceof Error ? error.message : '');
    }
  };

  const retryReport = async (report: ReportSnapshot) => {
    if (!apiProfileId || !report.backend || saving) return;
    setSaving(true);
    try {
      const result = await reportApi.retry(apiProfileId, report.id);
      const updated: ReportSnapshot = {
        ...report,
        status: 'processing',
        backend: {
          ...report.backend,
          status: result.status,
          operationId: result.operation_id,
          errorCode: null,
          errorMessage: null,
        },
      };
      setSelected(updated);
      setReports(current => current.map(item => item.id === updated.id ? updated : item));
    } catch (error) {
      Alert.alert(en ? 'Retry not available' : 'Chưa thể thử lại', error instanceof Error ? error.message : '');
    } finally {
      setSaving(false);
    }
  };

  const exportReport = async (report: ReportSnapshot, format: 'html' | 'pdf') => {
    if (exporting) return;
    setExporting(format);
    try {
      if (apiProfileId && report.backend) {
        const html = await reportApi.getFileHTML(apiProfileId, report.id, en ? 'en' : 'vi');
        const result = await createAndShareBackendReportFile(html, report.id, en);
        if (!result.shared) {
          Alert.alert(en ? 'PDF created' : 'Đã tạo PDF', en ? `Saved to: ${result.uri}` : `Tệp đã được tạo tại: ${result.uri}`);
        }
        return;
      }
      const result = await createAndShareReportFile(report, format, en);
      if (!result.shared) {
        Alert.alert(en ? 'File created' : 'Đã tạo tệp', en ? `Saved to: ${result.uri}` : `Tệp đã được tạo tại: ${result.uri}`);
      }
    } catch (error) {
      Alert.alert(en ? 'Export failed' : 'Xuất tệp thất bại', error instanceof Error ? error.message : (en ? 'Please try again.' : 'Vui lòng thử lại.'));
    } finally {
      setExporting(null);
    }
  };

  return {
    en, user, account, apiProfileId, isShared, entries, reports, setReports, period, setPeriod,
    mode, setMode, selected, setSelected, canRead, loading, saving, exporting,
    includeHealth, setIncludeHealth, includeMedication, setIncludeMedication,
    draftPeriod, setDraftPeriod, draftFrom, setDraftFrom, draftTo, setDraftTo,
    showPeriodOptions, setShowPeriodOptions, datePicker, setDatePicker, showSources, setShowSources,
    latestDate, from, sourceRows, summary, subjectName, load, openConfigure, createReport,
    pollReports, openReport, retryReport, exportReport,
  };
}
