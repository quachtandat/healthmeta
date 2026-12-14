import { apiClient } from '../../../services/apiClient';

export type PatientProfile = {
  profile_id: string;
  owner_account_id: string;
  display_name: string;
  timezone: string;
  created_at?: string;
  updated_at?: string;
};
export type ProfileListResponse = { items: PatientProfile[] };

export const profileApi = {
  list: () => apiClient.request<ProfileListResponse>('/profiles', { requiresAuth: true }),
  create: (input: { display_name: string; timezone?: string }) =>
    apiClient.request<PatientProfile>('/profiles', {
      method: 'POST',
      body: { display_name: input.display_name.trim(), ...(input.timezone ? { timezone: input.timezone } : {}) },
      requiresAuth: true,
    }),
};
