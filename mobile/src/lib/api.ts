import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const baseUrl = process.env.EXPO_PUBLIC_API_URL;
const tokenKey = 'poola-auth-v1';
type Tokens = { accessToken: string; refreshToken: string };
let tokens: Tokens | null = null;
let sessionVersion = 0;

async function readStored(): Promise<Tokens | null> {
  const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(tokenKey) : await SecureStore.getItemAsync(tokenKey);
  if (!raw) return null;
  try { return JSON.parse(raw) as Tokens; } catch { return null; }
}

export async function getTokens() {
  const version = sessionVersion;
  if (!tokens) {
    const saved = await readStored();
    if (version === sessionVersion) tokens ??= saved;
  }
  return tokens;
}

export async function setTokens(next: Tokens | null) {
  sessionVersion++;
  await storeTokens(next);
}

async function storeTokens(next: Tokens | null) {
  tokens = next;
  const value = next ? JSON.stringify(next) : null;
  if (Platform.OS === 'web') {
    if (value) globalThis.localStorage?.setItem(tokenKey, value);
    else globalThis.localStorage?.removeItem(tokenKey);
  } else if (value) await SecureStore.setItemAsync(tokenKey, value);
  else await SecureStore.deleteItemAsync(tokenKey);
}

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) { super(message); }
}

// Share one rotation across simultaneous screen loads. A late result cannot restore a signed-out account.
let refreshing: { source: string; promise: Promise<Tokens | null> } | undefined;

async function rotate(saved: Tokens) {
  const response = await fetch(baseUrl + '/v1/auth/refresh', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: saved.refreshToken }),
  });
  if (!response.ok) {
    if (response.status === 401 && tokens?.refreshToken === saved.refreshToken) await setTokens(null);
    if (response.status !== 401) throw new ApiError(response.status, 'REFRESH_FAILED', 'Could not refresh your session. Try again.');
    return null;
  }
  const envelope = await response.json() as { data: Tokens };
  if (tokens?.refreshToken !== saved.refreshToken) return null;
  await storeTokens(envelope.data);
  return envelope.data;
}

export async function api<T>(path: string, options: { method?: string; body?: object; idempotencyKey?: string; public?: boolean } = {}): Promise<T> {
  if (!baseUrl) throw new ApiError(0, 'API_NOT_CONFIGURED', 'Set EXPO_PUBLIC_API_URL to connect to Poola');
  const saved = options.public ? null : await getTokens();
  const version = sessionVersion;
  const send = (accessToken?: string) => fetch(baseUrl + path, {
    method: options.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}), ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  let response = await send(saved?.accessToken);
  if (response.status === 401 && saved?.refreshToken) {
    if (tokens?.refreshToken === saved.refreshToken && refreshing?.source !== saved.refreshToken) {
      const source = saved.refreshToken;
      refreshing = { source, promise: rotate(saved).finally(() => {
        if (refreshing?.source === source) refreshing = undefined;
      }) };
    }
    const next = refreshing?.source === saved.refreshToken ? await refreshing.promise : version === sessionVersion ? tokens : null;
    if (version === sessionVersion && next && tokens?.refreshToken === next.refreshToken) response = await send(next.accessToken);
  }
  let envelope: { data?: T; error?: { code?: string }; message?: string };
  try { envelope = await response.json() as typeof envelope; }
  catch { throw new ApiError(response.status, 'INVALID_RESPONSE', 'Poola could not read the server response'); }
  if (!response.ok) throw new ApiError(response.status, envelope.error?.code ?? 'REQUEST_FAILED', envelope.message ?? 'Request failed');
  return envelope.data as T;
}

export async function getProfile() {
  const profile = await api<{
    user: { id: string; firstName: string | null; lastName: string | null; status: string };
    personId: string | null;
    payoutAccount: { bankName: string; accountLast4: string } | null;
  }>('/v1/users/me');
  return { ...profile.user, personId: profile.personId, payoutAccount: profile.payoutAccount };
}
