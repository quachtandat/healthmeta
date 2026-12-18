import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';
import { apiClient } from '../../../services/apiClient';
import { deleteStoredValue, readStoredValue, writeStoredValue } from '../../../utils/secureStorage';

export type ReminderChannel = 'LOCAL' | 'PUSH';
export type ReminderPreference = {
  profile_id: string;
  account_id: string;
  enabled: boolean;
  lead_time_minutes: number;
  snooze_minutes: number;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  channels: ReminderChannel[];
  version: number;
  is_default: boolean;
  updated_at?: string;
};
export type UpdateReminderPreference = {
  enabled: boolean;
  lead_time_minutes: number;
  snooze_minutes: number;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  channels: ReminderChannel[];
  expected_version: number;
};
export type RegisteredDevice = {
  id: string;
  account_id: string;
  device_id: string;
  platform: 'IOS' | 'ANDROID' | 'WEB';
  has_push_token: boolean;
  locale: 'vi' | 'en';
  timezone: string;
  notifications_enabled: boolean;
};
const deviceStorageKey = 'HEALMATA_REGISTERED_DEVICE_ID';
const registeredDeviceStorageKey = 'HEALMATA_DEVICE_REGISTERED_ID';
const devicePlatform = (): RegisteredDevice['platform'] =>
  Platform.OS === 'ios' ? 'IOS' : Platform.OS === 'android' ? 'ANDROID' : 'WEB';

export async function getStableDeviceId() {
  const stored = await readStoredValue(deviceStorageKey);
  if (stored) return stored;
  const created = Crypto.randomUUID();
  await writeStoredValue(deviceStorageKey, created);
  return created;
}

export const reminderApi = {
  getPreferences(profileId: string) {
    return apiClient.request<ReminderPreference>(
      `profiles/${encodeURIComponent(profileId)}/reminder-preferences`,
      { requiresAuth: true },
    );
  },
  updatePreferences(profileId: string, input: UpdateReminderPreference) {
    return apiClient.request<ReminderPreference>(
      `profiles/${encodeURIComponent(profileId)}/reminder-preferences`,
      { method: 'PUT', requiresAuth: true, body: input },
    );
  },
  registerDevice(input: {
    deviceId: string;
    pushToken?: string | null;
    locale: 'vi' | 'en';
    timezone: string;
    notificationsEnabled: boolean;
  }) {
    const body = {
      platform: devicePlatform(),
      ...(input.pushToken ? { push_token: input.pushToken } : {}),
      locale: input.locale,
      timezone: input.timezone,
      notifications_enabled: input.notificationsEnabled,
    };
    return apiClient.request<RegisteredDevice>(`devices/${encodeURIComponent(input.deviceId)}`, {
      method: 'PUT', requiresAuth: true, body,
    });
  },
  revokeDevice(deviceId: string) {
    return apiClient.request<{ device_id: string; revoked: boolean }>(
      `devices/${encodeURIComponent(deviceId)}`,
      { method: 'DELETE', requiresAuth: true },
    );
  },
};

/** Register this app installation once a real platform push token is available. */
export async function registerCurrentDevice(input: {
  pushToken: string;
  locale: 'vi' | 'en';
  timezone: string;
  notificationsEnabled: boolean;
}) {
  const deviceId = await getStableDeviceId();
  const result = await reminderApi.registerDevice({ deviceId, ...input });
  await writeStoredValue(registeredDeviceStorageKey, deviceId);
  return result;
}

/** Revoke a previously registered device before logout or notification opt-out. */
export async function revokeCurrentDevice() {
  const deviceId = await readStoredValue(registeredDeviceStorageKey);
  if (!deviceId) return null;
  const result = await reminderApi.revokeDevice(deviceId);
  await deleteStoredValue(registeredDeviceStorageKey);
  return result;
}
