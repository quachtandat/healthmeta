import { clearSession, getAccessToken, getRefreshToken, saveTokenPair } from '../features/auth/services/tokenStorageService';
import type { AuthApiError } from '../features/auth/types/authErrorTypes';
import { notifySessionExpired } from '../features/auth/services/sessionEvents';

export type ApiClientErrorCode = AuthApiError['code'] | 'NETWORK_ERROR' | 'TIMEOUT_ERROR' | 'UNKNOWN_ERROR' | 'AUTH_REQUIRED';

export class ApiClientError extends Error implements AuthApiError {
  readonly code: ApiClientErrorCode;
  readonly httpStatus?: number;

  constructor(error: AuthApiError & { code: ApiClientErrorCode }) {
    super(error.message);
    this.name = 'ApiClientError';
    this.code = error.code;
    this.httpStatus = error.httpStatus;
  }
}

type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  requiresAuth?: boolean;
  headers?: Record<string, string>;
  responseType?: 'json' | 'text';
};

export type ApiClientDependencies = {
  baseUrl: string;
  timeoutMs: number;
  getAccessToken: () => Promise<string | null>;
  fetcher: typeof fetch;
};

export function createApiClient(dependencies: ApiClientDependencies) {
  let refreshInFlight: Promise<string> | null = null;
  return {
    baseUrl: dependencies.baseUrl,
    timeoutMs: dependencies.timeoutMs,
    async request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
      const baseUrl = dependencies.baseUrl.trim().replace(/\/+$/, '');
      if (!baseUrl) {
        throw new ApiClientError({ code: 'UNKNOWN_ERROR', message: 'API base URL is not configured.' });
      }

      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      Object.assign(headers, options.headers);
      if (options.requiresAuth) {
        let accessToken: string | null;
        try { accessToken = await dependencies.getAccessToken(); }
        catch { throw new ApiClientError({ code: 'UNKNOWN_ERROR', message: 'Could not read the secure access token.' }); }
        if (!accessToken) {
          throw new ApiClientError({ code: 'AUTH_REQUIRED', message: 'An access token is required.', httpStatus: 401 });
        }
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const controller = new AbortController();
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, dependencies.timeoutMs);

      try {
        const url = `${baseUrl}/${path.replace(/^\/+/, '')}`;
        const send = (authToken?: string) => dependencies.fetcher(url, {
          method: options.method ?? 'GET',
          headers: { ...headers, ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}) },
          body: options.body === undefined ? undefined : JSON.stringify(options.body),
          signal: controller.signal,
        });
        let response = await send(headers.Authorization?.replace(/^Bearer\s+/i, ''));
        const initialPayload = response.status === 401
          ? await response.clone().json().catch(() => null) as { error?: { code?: string } } | null
          : null;
        if (response.status === 401 && options.requiresAuth && initialPayload?.error?.code === 'SESSION_EXPIRED' && !path.includes('/auth/session/restore')) {
          if (!refreshInFlight) {
            const pending = (async () => {
              const refreshToken = await getRefreshToken();
              if (!refreshToken) {
                await clearSession().catch(() => undefined);
                notifySessionExpired();
                throw new ApiClientError({ code: 'SESSION_EXPIRED', message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', httpStatus: 401 });
              }
              const restoreResponse = await dependencies.fetcher(`${baseUrl}/auth/session/restore`, {
                method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh_token: refreshToken }), signal: controller.signal,
              });
            const restorePayload = await restoreResponse.json().catch(() => null) as { success?: boolean; data?: { session?: { access_token?: string; refresh_token?: string; expires_in?: number }; user?: { id?: string } }; error?: { code?: string; message?: string } } | null;
              const session = restorePayload?.data?.session;
              if (!restoreResponse.ok || !restorePayload?.success || !session?.access_token || !session.refresh_token || typeof session.expires_in !== 'number') {
                await clearSession().catch(() => undefined);
                notifySessionExpired();
                const code = restorePayload?.error?.code ?? (restoreResponse.status === 401 ? 'SESSION_EXPIRED' : 'UNKNOWN_ERROR');
                throw new ApiClientError({ code, message: restorePayload?.error?.message ?? 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', httpStatus: restoreResponse.status });
              }
              await saveTokenPair({ accessToken: session.access_token, refreshToken: session.refresh_token, expiresIn: session.expires_in, userId: restorePayload.data?.user?.id });
              return session.access_token;
            })();
            refreshInFlight = pending;
            void pending.finally(() => { if (refreshInFlight === pending) refreshInFlight = null; }).catch(() => undefined);
          }
          const refreshedAccessToken = await refreshInFlight;
          response = await send(refreshedAccessToken);
        }
        if (response.status === 204) return undefined as T;

        if (options.responseType === 'text') {
          const responseText = await response.text();
          if (!response.ok) {
            let errorPayload: { error?: Partial<AuthApiError> } | null = null;
            try { errorPayload = responseText ? JSON.parse(responseText) as { error?: Partial<AuthApiError> } : null; } catch { /* use fallback below */ }
            throw new ApiClientError({
              code: errorPayload?.error?.code ?? 'UNKNOWN_ERROR',
              message: errorPayload?.error?.message ?? 'The request could not be completed.',
              httpStatus: response.status,
            });
          }
          return responseText as T;
        }

        const responseText = await response.text();
        let payload: unknown;
        try { payload = responseText ? JSON.parse(responseText) : null; }
        catch {
          throw new ApiClientError({
            code: 'UNKNOWN_ERROR',
            message: 'The server returned an invalid response.',
            httpStatus: response.status,
          });
        }

        const envelope = payload as { success?: boolean; data?: T; error?: Partial<AuthApiError> } | null;
        if (!response.ok || envelope?.success === false) {
          throw new ApiClientError({
            code: envelope?.error?.code ?? 'UNKNOWN_ERROR',
            message: envelope?.error?.message ?? 'The request could not be completed.',
            httpStatus: response.status,
          });
        }
        if (envelope?.success !== true || !('data' in envelope)) {
          throw new ApiClientError({
            code: 'UNKNOWN_ERROR',
            message: 'The server returned an invalid response.',
            httpStatus: response.status,
          });
        }
        return envelope.data as T;
      } catch (error) {
        if (error instanceof ApiClientError) throw error;
        if (timedOut) {
          throw new ApiClientError({ code: 'TIMEOUT_ERROR', message: 'The request timed out.' });
        }
        throw new ApiClientError({ code: 'NETWORK_ERROR', message: 'Could not connect to the server.' });
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

const baseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'https://healthmata-api.onrender.com/api/v1';
export const apiClient = createApiClient({
  baseUrl,
  timeoutMs: 60_000,
  getAccessToken,
  fetcher: fetch,
});
