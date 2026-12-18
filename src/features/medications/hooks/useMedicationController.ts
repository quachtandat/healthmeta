import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useAuthStore } from '../../auth/stores/authStore';
import { medicationApi, type MedicationSchedule, type Recurrence, type SaveScheduleInput } from '../medicationApi';
import { getFamilyPermissions } from '../../family/services/familyPermissions';
import { getTodayInVietnam } from '../../../utils/vietnamDateTime';

function isValidDate(value: string) {
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function medicationErrorMessage(error: unknown, fallback: string) {
  const issue = error as { code?: string; message?: string };
  switch (issue?.code) {
    case 'AUTH_REQUIRED':
    case 'SESSION_EXPIRED': return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 'ACCESS_DENIED': return 'Bạn không có quyền thao tác trên hồ sơ này.';
    case 'RESOURCE_NOT_FOUND': return 'Lịch thuốc hoặc hồ sơ không tồn tại. Vui lòng tải lại danh sách.';
    case 'RESOURCE_STATE_CONFLICT': return 'Lịch thuốc này đã dừng, không thể thao tác tiếp.';
    case 'VERSION_CONFLICT': return 'Lịch thuốc đã được cập nhật ở nơi khác. Dữ liệu mới nhất đã được tải để bạn kiểm tra.';
    case 'OPERATION_KEY_REUSED': return 'Yêu cầu này đã được gửi với nội dung khác. Vui lòng thao tác lại.';
    case 'VALIDATION_FAILED': return issue.message || 'Thông tin lịch thuốc chưa hợp lệ. Vui lòng kiểm tra lại.';
    default: return issue?.message || fallback;
  }
}

export function useMedicationController() {
  const { profileId: requestedProfileId } = useLocalSearchParams<{ profileId?: string }>();
  const user = useAuthStore((state) => state.currentUser);
  const isCaregiver = user?.role === 'caregiver' || user?.role === 'caregiver2' || user?.userId === 'prototype-minh';
  // profileId comes from the backend auth/profile response or an explicit
  // profile route parameter. Never infer it from the account/user ID.
  const profileId = (typeof requestedProfileId === 'string' && requestedProfileId) || user?.profileId || '';
  const accountId = user?.userId ?? '';
  const subjectName = isCaregiver ? 'Mẹ · Ngọc Mai' : 'Của tôi';
  const [canViewSchedules, setCanViewSchedules] = useState(!isCaregiver);
  const [canManageSchedules, setCanManageSchedules] = useState(!isCaregiver);
  const [items, setItems] = useState<MedicationSchedule[]>([]);
  const [selected, setSelected] = useState<MedicationSchedule | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [stopTarget, setStopTarget] = useState<MedicationSchedule | null>(null);
  const [conflictLatest, setConflictLatest] = useState<MedicationSchedule | null>(null);
  const [conflictFromStop, setConflictFromStop] = useState(false);
  const [startDate, setStartDate] = useState(getTodayInVietnam());
  const [endDate, setEndDate] = useState('');
  const [days, setDays] = useState<number[]>([]);
  const [name, setName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [time, setTime] = useState('08:00');
  const [repeat, setRepeat] = useState<Recurrence['type']>('DAILY');
  
  const load = useCallback(async () => {
    if (!profileId) { setLoading(false); setError('Tài khoản chưa có mã hồ sơ. Vui lòng đăng nhập lại hoặc kiểm tra dữ liệu hồ sơ do máy chủ trả về.'); return; }
    setLoading(true); setError('');
    try {
      if (isCaregiver) {
        const permissions = await getFamilyPermissions();
        const allowed = permissions.medicationSchedules.read;
        const canWriteSchedules = permissions.medicationSchedules.write;
        setCanViewSchedules(allowed);
        setCanManageSchedules(canWriteSchedules);
        if (!allowed) { setItems([]); setSelected(null); setError('Chủ hồ sơ chưa chia sẻ lịch thuốc với tài khoản này.'); return; }
      } else { setCanViewSchedules(true); setCanManageSchedules(true); }
      const result = await medicationApi.list(profileId);
      setItems(result.items);
    }
    catch (cause) { setError(medicationErrorMessage(cause, 'Không tải được lịch thuốc.')); }
    finally { setLoading(false); }
  }, [profileId, isCaregiver]);
  useEffect(() => {
    // A profile switch must never carry a selected schedule or an unsaved draft
    // into another person's context.
    setItems([]);
    setSelected(null);
    setEditing(false);
    setReviewing(false);
    setStopTarget(null);
    setConflictLatest(null);
    setConflictFromStop(false);
    void load();
  }, [load]);

  const openSchedule = async (item: MedicationSchedule) => {
    setLoading(true); setError('');
    try { const latest = await medicationApi.detail(profileId, item.schedule_id); setSelected(latest); setEditing(false); }
    catch (cause) { setError(medicationErrorMessage(cause, 'Không tải được chi tiết lịch.')); }
    finally { setLoading(false); }
  };

  const startCreate = () => {
    if (!canManageSchedules) return; setRepeatOpen(false); setSelected(null); setEditing(true); setReviewing(false); setName('Thuốc B'); setInstructions('Theo hướng dẫn đã có'); setTime('20:00'); setRepeat('DAILY'); setStartDate(getTodayInVietnam()); setEndDate(''); setDays([]); };
  const startEdit = (item: MedicationSchedule) => {
    if (!canManageSchedules) return; setRepeatOpen(false); setName(item.medication_name); setInstructions(item.instructions ?? ''); setTime(item.recurrence.local_times[0] ?? '08:00'); setRepeat(item.recurrence.type); setStartDate(item.recurrence.start_date); setEndDate(item.recurrence.end_date ?? ''); setDays(item.recurrence.days_of_week ?? []); setReviewing(false); setEditing(true); };
  const save = async () => {
    if (!canManageSchedules) return;
    if (!name.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError('Nhập tên thuốc và giờ dùng theo định dạng HH:mm.'); return; }
    if (!isValidDate(startDate) || (endDate && (!isValidDate(endDate) || endDate < startDate))) { setError('Ngày bắt đầu hoặc ngày kết thúc không hợp lệ. Ngày kết thúc phải từ ngày bắt đầu trở đi.'); return; }
    if (repeat === 'WEEKDAYS' && days.length === 0) { setError('Chọn ít nhất một ngày trong tuần.'); return; }
    const recurrence: Recurrence = { type: repeat, local_times: [time], start_date: startDate, ...(endDate ? { end_date: endDate } : {}), ...(repeat === 'WEEKDAYS' ? { days_of_week: days.slice().sort() } : {}) };
    const input: SaveScheduleInput = { medication_name: name.trim(), instructions: instructions.trim(), recurrence, timezone: 'Asia/Ho_Chi_Minh' };
    setSaving(true); setError(''); setNotice('');
    try {
      const saved = selected
        ? await medicationApi.update(accountId, profileId, selected.schedule_id, selected.version, input)
        : await medicationApi.create(accountId, profileId, input);
      const savedScheduleId = selected?.schedule_id ?? saved.schedule_id;
      const updatedSchedule = await medicationApi.detail(profileId, savedScheduleId);
      setSelected(updatedSchedule);
      setEditing(false); setReviewing(false); await load();
    } catch (cause) {
      const issue = cause as { code?: string; message?: string };
      if (issue.code === 'PENDING_SYNC') {
        setEditing(false);
        setReviewing(false);
        if (!selected) setSelected(null);
        setNotice(issue.message ?? 'Thao tác đã được lưu an toàn trên thiết bị và đang chờ đồng bộ.');
      }
      else if (issue.code === 'VERSION_CONFLICT' && selected) {
        try {
          const latest = await medicationApi.detail(profileId, selected.schedule_id);
          setConflictLatest(latest);
          setConflictFromStop(false);
        } catch {
          setError('Lịch đã thay đổi nhưng hiện không thể tải bản mới. Hãy kiểm tra kết nối và quyền truy cập trước khi tiếp tục.');
        }
      }
      else setError(medicationErrorMessage(cause, 'Không thể lưu lịch thuốc.'));
    } finally { setSaving(false); }
  };
  const stop = (item: MedicationSchedule) => setStopTarget(item);
  const handleBack = () => {
    if (editing && reviewing) { setReviewing(false); return; }
    if (editing) { setEditing(false); setReviewing(false); setRepeatOpen(false); setError(''); return; }
    if (selected) { setSelected(null); return; }
    if (router.canGoBack()) router.back();
    else router.replace('/home' as Href);
  };
  const continueWithLatestVersion = () => {
    if (!conflictLatest) return;
    if (conflictLatest.status !== 'ACTIVE') { resolveStopConflict(); return; }
    setSelected(conflictLatest);
    setConflictLatest(null);
    setError('');
    // Keep the user's draft, but use the latest server version as the next expected_version.
  };
  const resolveStopConflict = () => {
    if (!conflictLatest) return;
    setSelected(conflictLatest);
    setConflictLatest(null);
    setConflictFromStop(false);
    setEditing(false);
    setReviewing(false);
    setError('');
  };
  const replaceDraftWithLatest = () => {
    if (!conflictLatest) return;
    const latest = conflictLatest;
    setSelected(latest);
    setName(latest.medication_name);
    setInstructions(latest.instructions ?? '');
    setTime(latest.recurrence.local_times[0] ?? '08:00');
    setRepeat(latest.recurrence.type);
    setStartDate(latest.recurrence.start_date);
    setEndDate(latest.recurrence.end_date ?? '');
    setDays(latest.recurrence.days_of_week ?? []);
    setReviewing(false);
    setConflictLatest(null);
    setConflictFromStop(false);
    setError('');
  };
  const confirmStop = async () => {
    if (!canManageSchedules) return;
    if (!stopTarget) return;
    const item = stopTarget;
    setSaving(true); setError('');
    try {
      await medicationApi.stop(accountId, profileId, item.schedule_id, item.version);
      const updated = await medicationApi.detail(profileId, item.schedule_id);
      setSelected(updated);
      setStopTarget(null);
      await load();
    } catch (cause) {
      const issue = cause as { code?: string; message?: string };
      setStopTarget(null);
      if (issue.code === 'PENDING_SYNC') {
        setNotice(issue.message ?? 'Lệnh dừng đã được lưu trên thiết bị và đang chờ đồng bộ.');
      } else if (issue.code === 'VERSION_CONFLICT') {
        try {
          const latest = await medicationApi.detail(profileId, item.schedule_id);
          setConflictLatest(latest);
          setConflictFromStop(true);
        } catch {
          setError('Lịch đã thay đổi nhưng hiện không thể tải trạng thái mới. Hãy kiểm tra quyền truy cập trước khi tiếp tục.');
        }
      } else setError(medicationErrorMessage(cause, 'Không thể dừng lịch.'));
    } finally { setSaving(false); }
  };


return { user, isCaregiver, profileId, accountId, subjectName, canViewSchedules, setCanViewSchedules, canManageSchedules, setCanManageSchedules, items, setItems, selected, setSelected, loading, setLoading, saving, setSaving, error, setError, notice, setNotice, editing, setEditing, reviewing, setReviewing, repeatOpen, setRepeatOpen, stopTarget, setStopTarget, conflictLatest, setConflictLatest, conflictFromStop, setConflictFromStop, startDate, setStartDate, endDate, setEndDate, days, setDays, name, setName, instructions, setInstructions, time, setTime, repeat, setRepeat, load, openSchedule, startCreate, startEdit, save, stop, handleBack, continueWithLatestVersion, resolveStopConflict, replaceDraftWithLatest, confirmStop };
}
