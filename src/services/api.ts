import { COMPANIES, CLIENTS, TEAMS, RequestStatus, ClientRequestStatus, STANDARD_TIMELINE_STEPS, IDENTITY_TIMELINE_STEPS } from '../constants';
import {
  enqueueMutation,
  getAccountMutations,
  isNetworkFailure,
  isQueueExcluded,
  isQueuedMutationResult,
  OFFLINE_MUTATION_REJECTED_EVENT,
  OFFLINE_MUTATION_REPLAYED_EVENT,
  removeMutation,
  type QueuedMutationResult,
  type StoredMutation,
} from './offlineMutationQueue';

export {
  isNetworkFailure,
  isQueueExcluded,
  isQueuedMutationResult,
  OFFLINE_MUTATION_QUEUED_EVENT,
  OFFLINE_MUTATION_REJECTED_EVENT,
  OFFLINE_MUTATION_REPLAYED_EVENT,
} from './offlineMutationQueue';
export type { QueuedMutationResult } from './offlineMutationQueue';

// The base API URL. Can be configured via environment variables.
export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const AUTH_UNAUTHORIZED_EVENT = 'adzona:auth-unauthorized';
export const AUTH_FORBIDDEN_EVENT = 'adzona:auth-forbidden';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly body?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

let csrfToken: string | null = null;
let csrfRequest: Promise<string> | null = null;
let csrfHeaderName = 'X-CSRF-TOKEN';
let authenticatedAccountScope: string | null = null;
let replayPromise: Promise<void> | null = null;

function readCsrfToken(payload: unknown, response: Response): string | null {
  const body = payload && typeof payload === 'object' ? payload as Record<string, unknown> : {};
  const token = body.token ?? body.csrfToken ?? body.xsrfToken;
  return typeof token === 'string' && token
    ? token
    : response.headers.get('X-CSRF-TOKEN');
}

async function parseResponse(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get('content-type') || '';
  return contentType.includes('application/json') ? response.json() : response.text();
}

async function getCsrfToken(): Promise<string> {
  if (csrfToken) return csrfToken;
  if (!csrfRequest) {
    csrfRequest = (async () => {
      const response = await fetch(`${API_BASE_URL}/auth/csrf`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      const payload = await parseResponse(response);
      if (!response.ok) {
        if (response.status === 401) {
          window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
        } else if (response.status === 403) {
          // CSRF token fetch is always a background GET - suppress the forbidden alert.
          window.dispatchEvent(new Event(AUTH_FORBIDDEN_EVENT));
        }
        throw new ApiError('Unable to obtain an antiforgery token.', response.status, payload);
      }
      const token = readCsrfToken(payload, response);
      if (!token) {
        throw new ApiError('The antiforgery response did not contain a token.', response.status, payload);
      }
      csrfToken = token;
      if (payload && typeof payload === 'object' && typeof (payload as Record<string, unknown>).headerName === 'string') {
        csrfHeaderName = (payload as Record<string, string>).headerName;
      }
      return token;
    })().finally(() => {
      csrfRequest = null;
    });
  }
  return csrfRequest;
}

async function executeApiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isUnsafe = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (isUnsafe) {
    headers.set(csrfHeaderName, await getCsrfToken());
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });
  const payload = await parseResponse(response);

  const rotatedToken = readCsrfToken(payload, response);
  if (rotatedToken) csrfToken = rotatedToken;

  if (!response.ok) {
    if (response.status === 401) {
      csrfToken = null;
      window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    } else if (response.status === 403 && isUnsafe) {
      // Only show the "no permission" alert for write operations (POST/PUT/DELETE).
      // Read (GET) operations returning 403 are silently treated as "not found" by callers.
      window.dispatchEvent(new Event(AUTH_FORBIDDEN_EVENT));
    }
    throw new ApiError(
      response.status === 403 ? 'Access denied.' : `API request failed with status ${response.status}.`,
      response.status,
      payload,
    );
  }

  return payload as T;
}

function serializableHeaders(headers: Headers): [string, string][] {
  return [...headers.entries()].filter(([name]) => {
    const normalized = name.toLowerCase();
    return normalized !== 'authorization'
      && normalized !== csrfHeaderName.toLowerCase()
      && !normalized.includes('csrf')
      && !normalized.includes('xsrf');
  });
}

export async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isUnsafe = !['GET', 'HEAD', 'OPTIONS'].includes(method);
  const canQueue = isUnsafe
    && Boolean(authenticatedAccountScope)
    && !isQueueExcluded(endpoint, options.body);

  if (canQueue && authenticatedAccountScope) {
    if (replayPromise) await replayPromise;
    const pending = await getAccountMutations(authenticatedAccountScope);
    if (pending.length > 0) {
      const headers = new Headers(options.headers);
      if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      const result = await enqueueMutation({
        accountScope: authenticatedAccountScope,
        endpoint,
        method,
        headers: serializableHeaders(headers),
        body: typeof options.body === 'string' ? options.body : null,
        createdAt: new Date().toISOString(),
      });
      void replayQueuedMutations();
      return result as T;
    }
  }

  try {
    return await executeApiRequest<T>(endpoint, options);
  } catch (error) {
    if (!canQueue || !isNetworkFailure(error) || !authenticatedAccountScope) {
      throw error;
    }

    const headers = new Headers(options.headers);
    if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const result = await enqueueMutation({
      accountScope: authenticatedAccountScope,
      endpoint,
      method,
      headers: serializableHeaders(headers),
      body: typeof options.body === 'string' ? options.body : null,
      createdAt: new Date().toISOString(),
    });
    // apiRequest keeps its established generic signature; callers can identify this runtime result.
    return result as T;
  }
}

async function replayStoredMutation(mutation: StoredMutation): Promise<void> {
  await executeApiRequest(mutation.endpoint, {
    method: mutation.method,
    headers: mutation.headers,
    body: mutation.body,
  });
}

export function replayQueuedMutations(): Promise<void> {
  if (!authenticatedAccountScope) return Promise.resolve();
  if (replayPromise) return replayPromise;
  const replayScope = authenticatedAccountScope;
  replayPromise = (async () => {
    const mutations = await getAccountMutations(replayScope);
    for (const mutation of mutations) {
      if (authenticatedAccountScope !== replayScope || mutation.id === undefined) break;
      try {
        await replayStoredMutation(mutation);
        await removeMutation(mutation.id);
        window.dispatchEvent(new CustomEvent(OFFLINE_MUTATION_REPLAYED_EVENT, { detail: mutation }));
      } catch (error) {
        // Session expiry is not a mutation rejection. Keep it for the same account's next login.
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) break;
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          await removeMutation(mutation.id);
          window.dispatchEvent(new CustomEvent(OFFLINE_MUTATION_REJECTED_EVENT, {
            detail: { mutation, status: error.status },
          }));
          continue;
        }
        break;
      }
    }
  })().finally(() => {
    replayPromise = null;
  });
  return replayPromise;
}

export function setAuthenticatedAccountScope(accountScope: string | null): void {
  authenticatedAccountScope = accountScope;
  if (accountScope) void replayQueuedMutations();
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void replayQueuedMutations());
}

export function clearCsrfToken() {
  csrfToken = null;
  csrfRequest = null;
  csrfHeaderName = 'X-CSRF-TOKEN';
}

export interface ClientDataRecord<T> {
  key: string;
  clientId?: string;
  companyId?: string;
  teamId?: string;
  namespace: string;
  payload: T;
  updatedAt: string;
}

export interface ClientDataScope {
  key?: string;
  clientId?: string;
  teamId?: string;
}

function clientDataQuery(namespace: string, scope: ClientDataScope): string {
  const query = new URLSearchParams({ namespace, key: scope.key || 'default' });
  if (scope.clientId) query.set('clientId', scope.clientId);
  if (scope.teamId) query.set('teamId', scope.teamId);
  return query.toString();
}

export async function saveClientData<T>(namespace: string, scope: ClientDataScope, payload: T): Promise<boolean> {
  const result = await apiRequest<ClientDataRecord<T> | QueuedMutationResult>('/client-data', {
    method: 'PUT',
    body: JSON.stringify({
      namespace,
      key: scope.key || 'default',
      clientId: scope.clientId,
      teamId: scope.teamId,
      payload,
    }),
  });
  return !isQueuedMutationResult(result);
}

export async function deleteClientData(namespace: string, scope: ClientDataScope): Promise<void> {
  await apiRequest<void>(`/client-data?${clientDataQuery(namespace, scope)}`, { method: 'DELETE' });
}

export async function loadClientData<T>(
  namespace: string,
  scope: ClientDataScope,
  fallback: T,
  legacy?: { keys: string[]; read: () => T | undefined },
): Promise<T> {
  try {
    const record = await apiRequest<ClientDataRecord<T>>(`/client-data?${clientDataQuery(namespace, scope)}`);
    return record.payload;
  } catch (error) {
    // Treat 403 as "no data" (same as 404) — read access may be restricted for this scope
    // without it being an actionable permission error for the user.
    if (!(error instanceof ApiError) || (error.status !== 404 && error.status !== 403) || !legacy) {
      if (error instanceof ApiError && (error.status === 404 || error.status === 403)) return fallback;
      throw error;
    }
  }

  const migrated = legacy.read();
  if (migrated === undefined) return fallback;
  const persisted = await saveClientData(namespace, scope, migrated);
  if (persisted) legacy.keys.forEach(key => localStorage.removeItem(key));
  return migrated;
}

// JSON cache to optimize localStorage JSON parsing overhead
const jsonCache: Record<string, { raw: string | null; parsed: any }> = {};

export function getCachedLocalStorage<T>(key: string, defaultValue: T): T {
  const raw = localStorage.getItem(key);
  if (raw === null) {
    return defaultValue;
  }
  
  const cached = jsonCache[key];
  if (cached && cached.raw === raw) {
    return cached.parsed as T;
  }
  
  try {
    const parsed = JSON.parse(raw);
    jsonCache[key] = { raw, parsed };
    return parsed as T;
  } catch (error) {
    console.error(`Error parsing localStorage key "${key}":`, error);
    return defaultValue;
  }
}

export function saveTasksCache(tasks: unknown[]) {
  localStorage.setItem('adzona_team_tasks', JSON.stringify(tasks));
  window.dispatchEvent(new Event('adzona_team_tasks_updated'));
}

// Helper to check if API is available and fetch data, fallback to mock data
async function apiFetch<T>(endpoint: string, fallbackData: T, options?: RequestInit): Promise<T> {
  try {
    return await apiRequest<T>(endpoint, options);
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
    console.log(`Backend API offline at ${API_BASE_URL}. Using local mockup fallback for ${endpoint}.`);
  }
  
  // Local storage cache simulation
  const cacheKey = `adzona_cache_${endpoint.replace(/\//g, '_')}`;
  return getCachedLocalStorage<T>(cacheKey, fallbackData);
}

async function apiSave<T>(endpoint: string, data: any, cacheKeySuffix: string): Promise<boolean> {
  let apiSuccess = false;
  try {
    await apiRequest<T>(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    apiSuccess = true;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
    console.log(`Backend API offline. Saving local state only for ${endpoint}.`);
  }

  // Update simulation cache
  const cacheKey = `adzona_cache_${cacheKeySuffix}`;
  const existing = localStorage.getItem(cacheKey);
  let list: any[] = [];
  if (existing) {
    try {
      list = JSON.parse(existing);
    } catch {
      list = [];
    }
  }
  const existingIndex = list.findIndex(item => item?.id !== undefined && String(item.id) === String(data?.id));
  if (existingIndex === -1) {
    list.unshift(data);
  } else {
    list[existingIndex] = data;
  }
  localStorage.setItem(cacheKey, JSON.stringify(list));
  
  return apiSuccess;
}

function upsertLocalRecord<T extends { id: string | number }>(key: string, record: T) {
  const current = getCachedLocalStorage<T[]>(key, []);
  const index = current.findIndex(item => String(item.id) === String(record.id));
  const updated = index === -1
    ? [record, ...current]
    : current.map(item => String(item.id) === String(record.id) ? record : item);
  localStorage.setItem(key, JSON.stringify(updated));
}

export interface CompanyData {
  id: string;
  name: string;
  color: string;
  highlight: string;
  logo: string;
  customStages?: string[];
}

export interface ClientData {
  id: string;
  name: string;
  companyId: string;
  email?: string;
  assignedBriefs?: string[];
  customStages?: string[];
  isArchived?: boolean;
  isDeleted?: boolean;
  allowCalendarDownload?: boolean;
  plainPassword?: string;
}

export interface TaskData {
  id: string;
  title: string;
  companyId: string;
  status: RequestStatus | string;
  priority: string;
  team: string;
  assignees?: string[];
  comments?: number;
  links?: number;
  deadline?: string;
  clientId?: string;
  requestId?: string;
  postponedHours?: number;
  originalDeadline?: string;
  postponedBy?: string;
  quantity?: number;
  deliveries?: { memberId: string | number; memberName: string; count: number; date: string }[];
  checklist?: any[];
  taskType?: 'normal' | 'custom';
  progressNote?: string;
  includeLogo?: boolean;
  teamId?: string;
  assigneeIds?: number[];
  assigneeProgress?: {
    memberId: number;
    memberName?: string;
    quantity?: number;
    completedCount: number;
    isFinished: boolean;
    finishedAt?: string;
  }[];
  createdAt?: string;
  assignedAt?: string;
  startDate?: string;
  receiveDate?: string;
  completedAt?: string;
  accountManagerId?: number;
  amReceiveStatus?: 'Approved' | 'Edit' | 'Pending' | 'Needs Review';
  amApproved?: boolean;
  reviewedAt?: string;
  reviewAction?: 'Approved' | 'Edit';
  needsEdit?: boolean;
  editDetails?: string;
  revisionOfTaskId?: string;
  requestNumber?: string;
  shootId?: string;
}

export interface MemberData {
  id: number;
  name: string;
  role: string;
  teamId: string;
  teamName: string;
  email: string;
  workload: number;
  avatar: string;
  status: string;
  companyId?: string;
  canViewTeamPage?: boolean;
  canCreateTeamAccounts?: boolean;
  canViewAllTeams?: boolean;
  canManageTeam?: boolean;
  canManageAllTeams?: boolean;
  canAccessSettingsTools?: boolean;
  isArchived?: boolean;
}

export type CreateClientData = Omit<ClientData, 'id'> & { password: string };
export type CreateMemberData = Omit<MemberData, 'id'> & { password: string };

function withoutPassword<T extends object>(record: T): T {
  const { password: _password, ...safeRecord } = record as T & { password?: unknown };
  return safeRecord as T;
}

function normalizeMember(member: MemberData): MemberData {
  return withoutPassword({
    ...member,
    id: Number(member.id),
    teamId: member.teamId === 'ceo' ? 'gm' : member.teamId,
  });
}

export function normalizeClient(client: ClientData & { assignedBriefIdsJson?: unknown }): ClientData {
  const rawAssignedBriefs = client.assignedBriefs ?? client.assignedBriefIdsJson;
  let assignedBriefs: string[] = [];
  if (Array.isArray(rawAssignedBriefs)) {
    assignedBriefs = rawAssignedBriefs.map(String);
  } else if (typeof rawAssignedBriefs === 'string' && rawAssignedBriefs.trim()) {
    try {
      const parsed = JSON.parse(rawAssignedBriefs);
      if (Array.isArray(parsed)) assignedBriefs = parsed.map(String);
    } catch {
      assignedBriefs = [];
    }
  }
  const { assignedBriefIdsJson: _assignedBriefIdsJson, ...safeClient } = client;
  return { ...safeClient, assignedBriefs };
}

export function serializeClient(client: Omit<ClientData, 'id'> & { id?: string; password?: string }): Record<string, unknown> {
  const { assignedBriefs, ...payload } = client;
  return {
    companyId: (client as any).companyId || 'adzonaa',
    isArchived: Boolean(client.isArchived),
    allowCalendarDownload: Boolean(client.allowCalendarDownload),
    avatar: (client as any).avatar || null,
    plainPassword: (client as any).plainPassword || (client as any).password || null,
    ...payload,
    email: (client as any).email || `${(client as any).id || 'unknown'}@adzonaa.com`,
    ...(assignedBriefs !== undefined
      ? { assignedBriefIdsJson: JSON.stringify(assignedBriefs.map(String)) }
      : {}),
  };
}

export function serializeMember(member: Partial<MemberData> & { password?: string }): Record<string, unknown> {
  return {
    name: member.name || 'Member',
    role: member.role || 'TEAM_MEMBER',
    teamId: member.teamId || 'studio',
    teamName: member.teamName || 'Studio',
    email: member.email || `member${member.id || Date.now()}@adzonaa.com`,
    workload: member.workload ?? 0,
    avatar: member.avatar || 'avataaars:mina',
    status: member.status || 'offline',
    isArchived: Boolean(member.isArchived),
    canViewTeamPage: member.canViewTeamPage ?? true,
    canCreateTeamAccounts: member.canCreateTeamAccounts ?? false,
    canViewAllTeams: member.canViewAllTeams ?? false,
    canManageTeam: member.canManageTeam ?? false,
    canManageAllTeams: member.canManageAllTeams ?? false,
    canAccessSettingsTools: member.canAccessSettingsTools ?? false,
    ...(member.password ? { password: member.password } : {}),
  };
}

const fixtureEmail = (account: string) => `${account}@example.invalid`;

export interface BriefData {
  id: string;
  title: string;
  companyId: string;
  updatedAt: string;
  pages: any[];
}

export interface ActivityData {
  id: string;
  user: string;
  action: string;
  details: string;
  time: string;
  type: string;
  companyId: string;
}

export interface OperationalDataBackup {
  tasks: unknown[];
  briefs: unknown[];
  activities: unknown[];
  teamAccounts?: unknown[];
  clientAccounts?: unknown[];
}

export interface OperationalImportResult {
  added: number;
  skipped: number;
}

// Client Requests & Chat interfaces
export interface RequestMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: 'CLIENT' | 'ACCOUNT_MANAGER' | 'CEO' | 'TEAM_LEADER' | 'TEAM_MEMBER';
  content: string;
  link?: string;
  timestamp: string;
  action?: 'REPLY' | 'ACCEPT' | 'REJECT' | 'MODIFY' | 'SEND_TO_TEAM';
}

export interface ClientRequestData {
  id: string;
  clientId: string;
  companyId: string;
  title: string;
  details: string;
  link?: string;
  status: ClientRequestStatus;
  messages: RequestMessage[];
  createdAt: string;
  updatedAt: string;
  isClosed?: boolean;
}

export interface ClientAccountData {
  id: string;
  clientId: string;
  companyId: string;
  platformName: string;
  platformUrl: string;
  addedBy: string;
  createdAt: string;
}

export interface CalendarEntryData {
  id: string;
  clientId: string;
  companyId: string;
  date: string; // YYYY-MM-DD
  title: string;
  details: string;
  department?: string;
  addedBy: string;
  createdAt: string;
}

export interface TimelineStep {
  id: string;
  key: string;
  labelAR: string;
  labelEN: string;
  date: string | null;
  isAutoCalculated: boolean;
  daysOffset?: number;
  offsetFrom?: string;
  isCompleted: boolean;
  isIdentityOnly?: boolean;
  amountPaid?: string;
  amountDue?: string;
}

export interface ShootDay {
  id: string;
  date: string;
  title: string;
  details?: string;
  addedBy: string;
  assigneeIds?: number[];
}

export interface TimeframeData {
  id: string;
  clientId: string;
  companyId: string;
  type: 'standard' | 'identity';
  steps: TimelineStep[];
  shootDays: ShootDay[];
  isApprovedByAM: boolean;
  isSentToClient: boolean;
  createdAt: string;
  updatedAt: string;
  paymentCount?: 1 | 2 | 3;
}

export interface BriefSubmissionData {
  id: string;
  briefId: string;
  briefTitle: string;
  clientId: string;
  clientName: string;
  companyId: string;
  submittedAt: string;
  answers: Record<string, any>;
  forwardedTo?: string[];
}

export interface ChecklistTemplateItem {
  id: string;
  nameAR: string;
  nameEN: string;
  duration: string;
  subItems?: { id: string; nameAR: string; nameEN: string; duration: string }[];
}

export const TEAM_TASK_CHECKLIST_TEMPLATES: Record<string, ChecklistTemplateItem[]> = {
  studio: [
    {
      id: "art_direction",
      nameAR: "Art Direction (التوجيه الفني)",
      nameEN: "Art Direction",
      duration: "4 h",
      subItems: [
        { id: "sub1_1", nameAR: "C.I & Page analysis", nameEN: "C.I & Page analysis", duration: "5 mins" },
        { id: "sub1_2", nameAR: "Comp. analysis", nameEN: "Comp. analysis", duration: "15 mins" },
        { id: "sub1_3", nameAR: "Watching general ideas", nameEN: "Watching general ideas", duration: "10 mins" },
        { id: "sub1_4", nameAR: "Images for branding", nameEN: "Images for branding", duration: "10 mins" },
        { id: "sub1_5", nameAR: "Typography – patterns - colors", nameEN: "Typography – patterns - colors", duration: "15 mins" },
        { id: "sub1_6", nameAR: "sketching", nameEN: "sketching", duration: "40 mins" },
        { id: "sub1_7", nameAR: "applying", nameEN: "applying", duration: "100 mins" },
        { id: "sub1_8", nameAR: "presentation", nameEN: "presentation", duration: "45 mins" },
      ]
    },
    {
      id: "logo",
      nameAR: "logo (الشعار والمخطط الفني)",
      nameEN: "logo",
      duration: "16 h"
    },
    {
      id: "project_hotel",
      nameAR: "Project – hotel (مشروع الفندق)",
      nameEN: "Project – hotel",
      duration: "20 min",
      subItems: [
        { id: "sub3_1", nameAR: "Search for data", nameEN: "Search for data", duration: "5 mins" },
        { id: "sub3_2", nameAR: "applying", nameEN: "applying", duration: "15 mins" },
      ]
    },
    {
      id: "design_ad_design",
      nameAR: "Design / Ad Design (التصميم الإعلاني)",
      nameEN: "Design / Ad Design",
      duration: "60 min",
      subItems: [
        { id: "sub4_1", nameAR: "sketching", nameEN: "sketching", duration: "15 mins" },
        { id: "sub4_2", nameAR: "Stocks + prompt", nameEN: "Stocks + prompt", duration: "10 mins" },
        { id: "sub4_3", nameAR: "Designing", nameEN: "Designing", duration: "30 mins" },
        { id: "sub4_4", nameAR: "Final touch", nameEN: "Final touch", duration: "5 mins" },
      ]
    },
    {
      id: "ad_table",
      nameAR: "Ad table (جدول الإعلانات)",
      nameEN: "Ad table",
      duration: "50 min",
      subItems: [
        { id: "sub5_1", nameAR: "sketching", nameEN: "sketching", duration: "5 mins" },
        { id: "sub5_2", nameAR: "Stocks + prompt", nameEN: "Stocks + prompt", duration: "5 mins" },
        { id: "sub5_3", nameAR: "Table designing", nameEN: "Table designing", duration: "15 mins" },
        { id: "sub5_4", nameAR: "Text", nameEN: "Text", duration: "20 mins" },
        { id: "sub5_5", nameAR: "final", nameEN: "final", duration: "5 mins" },
      ]
    },
    {
      id: "layout",
      nameAR: "Layout (تنسيق الصفحات)",
      nameEN: "Layout",
      duration: "3 h"
    },
    {
      id: "printing",
      nameAR: "Printing (الطباعة والتسليم)",
      nameEN: "Printing",
      duration: "5 h"
    },
    {
      id: "ad_hotels_max_10_pic",
      nameAR: "Ad hotels max 10 pic (إعلانات الفنادق 10 صور)",
      nameEN: "Ad hotels max 10 pic",
      duration: "65 min",
      subItems: [
        { id: "sub8_1", nameAR: "Search + upscaling", nameEN: "Search + upscaling", duration: "15 mins" },
        { id: "sub8_2", nameAR: "Sketching layout", nameEN: "Sketching layout", duration: "5 mins" },
        { id: "sub8_3", nameAR: "Layout applying", nameEN: "Layout applying", duration: "15 mins" },
        { id: "sub8_4", nameAR: "10 photos", nameEN: "10 photos", duration: "30 mins" },
      ]
    },
    {
      id: "ad_carousel_4_5_design",
      nameAR: "Ad carousel 4:5 Design (تصميم دوار 4:5)",
      nameEN: "Ad carousel 4:5 Design",
      duration: "240:300 min"
    },
    {
      id: "stories_temp_quote",
      nameAR: "Stories temp - quote (قالب استوري واقتباس)",
      nameEN: "Stories temp - quote",
      duration: "15 min"
    }
  ],
  videos: [
    {
      id: "shooting_epi",
      nameAR: "Shooting epi. (حلقة التصوير)",
      nameEN: "Shooting epi.",
      duration: "100:120 min",
      subItems: [
        { id: "vSub1_1", nameAR: "Watching & cutting", nameEN: "Watching & cutting", duration: "15:45 min" },
        { id: "vSub1_2", nameAR: "Montage", nameEN: "Montage", duration: "50 mins" },
        { id: "vSub1_3", nameAR: "Caption", nameEN: "Caption", duration: "5. min" },
        { id: "vSub1_4", nameAR: "Finalling", nameEN: "Finalling", duration: "20 min" },
      ]
    },
    {
      id: "stock_video",
      nameAR: "Stock video (فيديو ستوك)",
      nameEN: "Stock video",
      duration: "90 min",
      subItems: [
        { id: "vSub2_1", nameAR: "Collecting stocks", nameEN: "Collecting stocks", duration: "30 min" },
        { id: "vSub2_2", nameAR: "V.O AI Generation", nameEN: "V.O AI Generation", duration: "10 min" },
        { id: "vSub2_3", nameAR: "Montage", nameEN: "Montage", duration: "30. min" },
        { id: "vSub2_4", nameAR: "Caption", nameEN: "Caption", duration: "5. min" },
        { id: "vSub2_5", nameAR: "Finalling", nameEN: "Finalling", duration: "15 min" },
      ]
    },
    {
      id: "project_ad_vo",
      nameAR: "Project ad v.o (فيديو إعلاني)",
      nameEN: "Project ad v.o",
      duration: "60:90 min",
      subItems: [
        { id: "vSub3_1", nameAR: "Material", nameEN: "Material", duration: "15 min" },
        { id: "vSub3_2", nameAR: "Montage", nameEN: "Montage", duration: "45 min" },
        { id: "vSub3_3", nameAR: "Caption", nameEN: "Caption", duration: "15 min" },
        { id: "vSub3_4", nameAR: "Finalling", nameEN: "Finalling", duration: "15 min" },
      ]
    },
    {
      id: "motion",
      nameAR: "Motion (موشن جرافيك)",
      nameEN: "Motion",
      duration: "4 h",
      subItems: [
        { id: "vSub4_1", nameAR: "Animation", nameEN: "Animation", duration: "3:30 h" },
        { id: "vSub4_2", nameAR: "Sound", nameEN: "Sound", duration: "30 mins" },
      ]
    },
    {
      id: "bts",
      nameAR: "BTS (كواليس)",
      nameEN: "BTS",
      duration: "45 min",
      subItems: [
        { id: "vSub5_1", nameAR: "Watching", nameEN: "Watching", duration: "10 min" },
        { id: "vSub5_2", nameAR: "Montage", nameEN: "Montage", duration: "25. min" },
        { id: "vSub5_3", nameAR: "Finalling", nameEN: "Finalling", duration: "10 min" },
      ]
    },
    {
      id: "vibes",
      nameAR: "Vibes (shooting & final)",
      nameEN: "Vibes (shooting & final)",
      duration: "30 min"
    },
    {
      id: "script_vo",
      nameAR: "Script V.o (سكريبت صوتي)",
      nameEN: "Script V.o",
      duration: "15 min"
    }
  ],
  content: [
    {
      id: "analysis",
      nameAR: "Analysis (تحليل وتحضير العميل)",
      nameEN: "Analysis",
      duration: "350 mins",
      subItems: [
        { id: "cSub1_1", nameAR: "Brief reading", nameEN: "Brief reading", duration: "30. mins" },
        { id: "cSub1_2", nameAR: "Identity", nameEN: "Identity", duration: "30. mins" },
        { id: "cSub1_3", nameAR: "Service – product - projects", nameEN: "Service – product - projects", duration: "40 mins" },
        { id: "cSub1_4", nameAR: "Page analysis", nameEN: "Page analysis", duration: "30. mins" },
        { id: "cSub1_5", nameAR: "SWOT", nameEN: "SWOT", duration: "60 mins" },
        { id: "cSub1_6", nameAR: "Persona (3)", nameEN: "Persona (3)", duration: "90 mins" },
        { id: "cSub1_7", nameAR: "Competitors (3)", nameEN: "Competitors (3)", duration: "60 mins" },
        { id: "cSub1_8", nameAR: "Over view", nameEN: "Over view", duration: "10. mins" },
      ]
    },
    {
      id: "strategy",
      nameAR: "Strategy (الاستراتيجية والخطة)",
      nameEN: "Strategy",
      duration: "280:350 mins",
      subItems: [
        { id: "cSub2_1", nameAR: "Platforms & freq", nameEN: "Platforms & freq", duration: "15 mins" },
        { id: "cSub2_2", nameAR: "TOV & Language", nameEN: "TOV & Language", duration: "15 mins" },
        { id: "cSub2_3", nameAR: "Sales funnel (3)", nameEN: "Sales funnel (3)", duration: "45 mins" },
        { id: "cSub2_4", nameAR: "Content directions", nameEN: "Content directions", duration: "90:120 mins" },
        { id: "cSub2_5", nameAR: "Main idea", nameEN: "Main idea", duration: "40:60 mins" },
        { id: "cSub2_6", nameAR: "Quarter outline", nameEN: "Quarter outline", duration: "15. mins" },
        { id: "cSub2_7", nameAR: "Quarter topics", nameEN: "Quarter topics", duration: "60:80 mins" },
      ]
    },
    {
      id: "script_writing",
      nameAR: "Script writing (كتابة السيناريو)",
      nameEN: "Script writing",
      duration: "35:50 mins",
      subItems: [
        { id: "cSub3_1", nameAR: "References & reading", nameEN: "References & reading", duration: "15 mins" },
        { id: "cSub3_2", nameAR: "writing", nameEN: "writing", duration: "15:30 mins" },
        { id: "cSub3_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
      ]
    },
    {
      id: "pic_of_content_post",
      nameAR: "Pic of content / Post (منشور محتوى)",
      nameEN: "Pic of content / Post",
      duration: "40:55 mins",
      subItems: [
        { id: "cSub4_1", nameAR: "References & reading", nameEN: "References & reading", duration: "15 mins" },
        { id: "cSub4_2", nameAR: "writing", nameEN: "writing", duration: "10:20 mins" },
        { id: "cSub4_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
        { id: "cSub4_4", nameAR: "visual", nameEN: "visual", duration: "10:15 mins" },
      ]
    },
    {
      id: "hotel_project",
      nameAR: "Hotel - project (مشروع الفندق)",
      nameEN: "Hotel - project",
      duration: "20:25 mins",
      subItems: [
        { id: "cSub5_1", nameAR: "Search", nameEN: "Search", duration: "5:10 mins" },
        { id: "cSub5_2", nameAR: "writing", nameEN: "writing", duration: "10 mins" },
        { id: "cSub5_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
      ]
    },
    {
      id: "video_caption",
      nameAR: "Video caption (كابشن الفيديو)",
      nameEN: "Video caption",
      duration: "20 mins",
      subItems: [
        { id: "cSub6_1", nameAR: "Watching - reading", nameEN: "Watching - reading", duration: "5. mins" },
        { id: "cSub6_2", nameAR: "writing", nameEN: "writing", duration: "10 mins" },
        { id: "cSub6_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
      ]
    },
    {
      id: "ad_copy_idea",
      nameAR: "Ad copy & idea (فكرة ونص إعلاني)",
      nameEN: "Ad copy & idea",
      duration: "40:55 mins",
      subItems: [
        { id: "cSub7_1", nameAR: "References & reading", nameEN: "References & reading", duration: "15. mins" },
        { id: "cSub7_2", nameAR: "writing", nameEN: "writing", duration: "10:20 mins" },
        { id: "cSub7_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
        { id: "cSub7_4", nameAR: "visual", nameEN: "visual", duration: "10:15 mins" },
      ]
    },
    {
      id: "hotel_ad_copy",
      nameAR: "Hotel ad copy (نص إعلاني فندق)",
      nameEN: "Hotel ad copy",
      duration: "20:25 mins",
      subItems: [
        { id: "cSub8_1", nameAR: "Search", nameEN: "Search", duration: "5:10 mins" },
        { id: "cSub8_2", nameAR: "writing", nameEN: "writing", duration: "10 mins" },
        { id: "cSub8_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
      ]
    },
    {
      id: "ad_script",
      nameAR: "Ad script (سيناريو إعلاني)",
      nameEN: "Ad script",
      duration: "30. mins",
      subItems: [
        { id: "cSub9_1", nameAR: "search", nameEN: "search", duration: "5. mins" },
        { id: "cSub9_2", nameAR: "writing", nameEN: "writing", duration: "25. mins" },
        { id: "cSub9_3", nameAR: "reviewing", nameEN: "reviewing", duration: "5. mins" },
      ]
    }
  ],
  "media-buyers": [
    {
      id: "m_analysis",
      nameAR: "Analysis (التحليل)",
      nameEN: "Analysis",
      duration: "250 mins",
      subItems: [
        { id: "mSub1_1", nameAR: "Page analysis", nameEN: "Page analysis", duration: "30 mins" },
        { id: "mSub1_2", nameAR: "SWOT", nameEN: "SWOT", duration: "60 mins" },
        { id: "mSub1_3", nameAR: "Persona (3)", nameEN: "Persona (3)", duration: "90. mins" },
        { id: "mSub1_4", nameAR: "Compatitors (3)", nameEN: "Compatitors (3)", duration: "60 mins" },
        { id: "mSub1_5", nameAR: "Over view", nameEN: "Over view", duration: "10. mins" },
      ]
    },
    {
      id: "m_strategy",
      nameAR: "Strategy (الاستراتيجية)",
      nameEN: "Strategy",
      duration: "280:350 mins",
      subItems: [
        { id: "mSub2_1", nameAR: "Platforms & freq", nameEN: "Platforms & freq", duration: "15 mins" },
        { id: "mSub2_2", nameAR: "TOV & Langauage", nameEN: "TOV & Langauage", duration: "15. mins" },
        { id: "mSub2_3", nameAR: "Sales funnel (3)", nameEN: "Sales funnel (3)", duration: "45 mins" },
        { id: "mSub2_4", nameAR: "Content directions", nameEN: "Content directions", duration: "90:120 mins" },
      ]
    },
    {
      id: "media_plan_branding",
      nameAR: "Media plan Branding (خطة الوعي بالعلامة)",
      nameEN: "Media plan Branding",
      duration: "120 min"
    },
    {
      id: "media_plan_sales",
      nameAR: "Media plan Salles (خطة المبيعات)",
      nameEN: "Media plan Salles",
      duration: "120 min"
    },
    {
      id: "new_ad_idea",
      nameAR: "New ad idea (فكرة إعلانية جديدة)",
      nameEN: "New ad idea",
      duration: "60 min"
    },
    {
      id: "new_ad_creation",
      nameAR: "New ad creation (إنشاء الإعلان الجديد)",
      nameEN: "New ad creation",
      duration: "30. min",
      subItems: [
        { id: "mSub6_1", nameAR: "Page like", nameEN: "Page like", duration: "5. mins" },
        { id: "mSub6_2", nameAR: "Video Views Camp", nameEN: "Video Views Camp", duration: "5. mins" },
        { id: "mSub6_3", nameAR: "whats app Camp", nameEN: "whats app Camp", duration: "5. mins" },
        { id: "mSub6_4", nameAR: "Lead Generation Camp", nameEN: "Lead Generation Camp", duration: "5. mins" },
        { id: "mSub6_5", nameAR: "Messages Camp", nameEN: "Messages Camp", duration: "5. mins" },
        { id: "mSub6_6", nameAR: "visit profile", nameEN: "visit profile", duration: "5. mins" },
      ]
    },
    {
      id: "daily_reports",
      nameAR: "Daily reports (التقارير اليومية)",
      nameEN: "Daily reports",
      duration: "30:60 min / day"
    },
    {
      id: "weekly_reports",
      nameAR: "Weekly reports (التقارير الأسبوعية)",
      nameEN: "Weekly reports",
      duration: "30 min / client"
    },
    {
      id: "monthly_reports",
      nameAR: "Mothly reports (التقارير الشهرية)",
      nameEN: "Mothly reports",
      duration: "30:60 min / client"
    },
    {
      id: "results_matching",
      nameAR: "Results Matching with media plan (مطابقة النتائج)",
      nameEN: "Results Matching with media plan",
      duration: "min 70%"
    }
  ]
};


// Business day calculation helper
export function addBusinessDays(startDateStr: string, days: number): string {
  const date = new Date(`${startDateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return startDateStr;
  const direction = days < 0 ? -1 : 1;
  let added = 0;
  while (added < Math.abs(days)) {
    date.setDate(date.getDate() + direction);
    const day = date.getDay(); // 0 = Sunday, 1 = Monday, ..., 5 = Friday, 6 = Saturday
    // In Egypt/Arab world, Friday (5) and Saturday (6) are weekend days.
    if (day !== 5 && day !== 6) {
      added++;
    }
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const INITIAL_MEMBERS: MemberData[] = [
  {
    id: 1,
    name: 'أحمد علي',
    role: 'TEAM_MEMBER',
    teamId: 'studio',
    teamName: 'Studio',
    email: fixtureEmail('member-1'),
    workload: 85,
    avatar: 'ahmed',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 2,
    name: 'سارة محمد',
    role: 'TEAM_MEMBER',
    teamId: 'studio',
    teamName: 'Studio',
    email: fixtureEmail('member-2'),
    workload: 40,
    avatar: 'sara',
    status: 'busy',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 3,
    name: 'مينا ثروت',
    role: 'CEO',
    teamId: 'gm',
    teamName: 'CEO',
    email: fixtureEmail('member-3'),
    workload: 10,
    avatar: 'mina',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: true,
    canViewAllTeams: true,
  },
  {
    id: 4,
    name: 'مسؤول الاستوديو',
    role: 'TEAM_LEADER',
    teamId: 'studio',
    teamName: 'Studio',
    email: fixtureEmail('member-4'),
    workload: 20,
    avatar: 'studio_lead',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 5,
    name: 'عضو فريق الفيديو',
    role: 'TEAM_MEMBER',
    teamId: 'videos',
    teamName: 'Videos',
    email: fixtureEmail('member-5'),
    workload: 50,
    avatar: 'video_member',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 6,
    name: 'مسؤول فريق الفيديو',
    role: 'TEAM_LEADER',
    teamId: 'videos',
    teamName: 'Videos',
    email: fixtureEmail('member-6'),
    workload: 15,
    avatar: 'video_lead',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 7,
    name: 'عضو فريق المحتوى',
    role: 'TEAM_MEMBER',
    teamId: 'content',
    teamName: 'Content',
    email: fixtureEmail('member-7'),
    workload: 30,
    avatar: 'content_member',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 8,
    name: 'مسؤول فريق المحتوى',
    role: 'TEAM_LEADER',
    teamId: 'content',
    teamName: 'Content',
    email: fixtureEmail('member-8'),
    workload: 10,
    avatar: 'content_lead',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 9,
    name: 'عضو الميديا باير',
    role: 'TEAM_MEMBER',
    teamId: 'media-buyers',
    teamName: 'Media Buyers',
    email: fixtureEmail('member-9'),
    workload: 60,
    avatar: 'media_member',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 10,
    name: 'مسؤول الميديا باير',
    role: 'TEAM_LEADER',
    teamId: 'media-buyers',
    teamName: 'Media Buyers',
    email: fixtureEmail('member-10'),
    workload: 20,
    avatar: 'media_lead',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 11,
    name: 'عضو تحليل البيانات',
    role: 'TEAM_MEMBER',
    teamId: 'data-analysis',
    teamName: 'Data Analysis',
    email: fixtureEmail('member-11'),
    workload: 45,
    avatar: 'data_member',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 12,
    name: 'مسؤول تحليل البيانات',
    role: 'TEAM_LEADER',
    teamId: 'data-analysis',
    teamName: 'Data Analysis',
    email: fixtureEmail('member-12'),
    workload: 10,
    avatar: 'data_lead',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: false,
    canViewAllTeams: false,
  },
  {
    id: 13,
    name: 'مدير الحسابات',
    role: 'ACCOUNT_MANAGER',
    teamId: 'account-manager',
    teamName: 'Account Manager',
    email: fixtureEmail('member-13'),
    workload: 15,
    avatar: 'am_user',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: true,
    canViewAllTeams: true,
  },
  {
    id: 14,
    name: 'المدير العام',
    role: 'CEO',
    teamId: 'gm',
    teamName: 'CEO',
    email: fixtureEmail('member-14'),
    workload: 5,
    avatar: 'gm_user',
    status: 'active',
    canViewTeamPage: true,
    canCreateTeamAccounts: true,
    canViewAllTeams: true,
  }
];

export const apiService = {
  // Companies API
  async getCompanies(): Promise<CompanyData[]> {
    return apiFetch<CompanyData[]>('/companies', COMPANIES);
  },

  async updateCompany(company: CompanyData): Promise<boolean> {
    try {
      await apiRequest(`/companies/${company.id}`, {
        method: 'PUT',
        body: JSON.stringify(company),
      });
      upsertLocalRecord('adzona_cache__companies', company);
      return true;
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) throw error;
    }
    const existing = getCachedLocalStorage<CompanyData[]>('adzona_cache__companies', [...COMPANIES]);
    localStorage.setItem('adzona_cache__companies', JSON.stringify(existing.some(item => item.id === company.id)
      ? existing.map(item => item.id === company.id ? company : item)
      : [company, ...existing]));
    return true;
  },

  // Clients API
  getClientsSync(): ClientData[] {
    const cacheKey = 'adzona_cache__clients';
    const cached = localStorage.getItem(cacheKey);
    let clients: ClientData[] = [];
    if (cached) {
      try {
        const cachedList = (JSON.parse(cached) as ClientData[]).map(normalizeClient).map(withoutPassword);
        if (JSON.stringify(cachedList) !== cached) {
          localStorage.setItem(cacheKey, JSON.stringify(cachedList));
        }
        clients = cachedList;
      } catch {
        clients = [];
      }
    } else {
      clients = [];
    }
    // Filter out deleted clients
    return clients.filter(c => !c.isDeleted);
  },

  async getClients(): Promise<ClientData[]> {
    const clients = (await apiRequest<(ClientData & { assignedBriefIdsJson?: unknown })[]>('/clients'))
      .map(normalizeClient)
      .map(withoutPassword);
    localStorage.setItem('adzona_cache__clients', JSON.stringify(clients));
    return clients;
  },

  async deleteClient(clientId: string, deleteAllData: boolean): Promise<boolean> {
    await apiRequest<void>(`/clients/${clientId}`, { method: 'DELETE' });
    const cacheKey = 'adzona_cache__clients';
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        let list: ClientData[] = JSON.parse(cached);
        const idx = list.findIndex(c => c.id === clientId);
        if (idx !== -1) {
          list[idx] = { ...list[idx], isDeleted: true };
          localStorage.setItem(cacheKey, JSON.stringify(list));
          
          if (deleteAllData) {
            // Delete all related tasks
            const tasksCache = localStorage.getItem('adzona_team_tasks');
            if (tasksCache) {
              try {
                let tasks: any[] = JSON.parse(tasksCache);
                tasks = tasks.filter(t => t.clientId !== clientId);
                saveTasksCache(tasks);
              } catch (error) {
                console.error('Failed to clean cached client tasks', error);
              }
            }
            // Delete timeframe/timeframe
            localStorage.removeItem(`adzona_cache_timeframe_${clientId}`);
            // Delete social accounts
            localStorage.removeItem(`adzona_cache_client_accounts_${clientId}`);
            // Delete calendar entries
            localStorage.removeItem(`adzona_cache_calendar_entries_${clientId}`);
            // Delete client requests/chats
            localStorage.removeItem(`adzona_cache_client_requests_${clientId}`);
          }
          return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return false;
  },

  async archiveClient(clientId: string): Promise<boolean> {
    await apiRequest(`/clients/${clientId}/archive`, {
      method: 'PUT',
      body: JSON.stringify({ isArchived: true }),
    });
    const cacheKey = 'adzona_cache__clients';
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        let list: ClientData[] = JSON.parse(cached);
        const idx = list.findIndex(c => c.id === clientId);
        if (idx !== -1) {
          list[idx] = { ...list[idx], isArchived: true };
          localStorage.setItem(cacheKey, JSON.stringify(list));
           return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return true;
  },

  async unarchiveClient(clientId: string): Promise<boolean> {
    await apiRequest(`/clients/${clientId}/archive`, {
      method: 'PUT',
      body: JSON.stringify({ isArchived: false }),
    });
    const cacheKey = 'adzona_cache__clients';
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        let list: ClientData[] = JSON.parse(cached);
        const idx = list.findIndex(c => c.id === clientId);
        if (idx !== -1) {
          list[idx] = { ...list[idx], isArchived: false };
          localStorage.setItem(cacheKey, JSON.stringify(list));
          return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return true;
  },
  
  async addClient(client: CreateClientData): Promise<ClientData> {
    const created = normalizeClient(withoutPassword(await apiRequest<ClientData & { assignedBriefIdsJson?: unknown }>('/clients', {
      method: 'POST',
      body: JSON.stringify(serializeClient(client)),
    })));
    upsertLocalRecord('adzona_cache__clients', created);
    window.dispatchEvent(new Event('adzona_clients_updated'));
    return created;
  },

  async updateClient(client: ClientData): Promise<ClientData> {
    const response = await apiRequest<(ClientData & { assignedBriefIdsJson?: unknown }) | QueuedMutationResult>(`/clients/${client.id}`, {
      method: 'PUT',
      body: JSON.stringify(serializeClient(client)),
    });
    const updated = isQueuedMutationResult(response) ? client : normalizeClient(response);
    upsertLocalRecord('adzona_cache__clients', updated);
    window.dispatchEvent(new Event('adzona_clients_updated'));
    return updated;
  },

  async resetClientPassword(clientId: string, newPassword: string): Promise<boolean> {
    await apiRequest<void>(`/clients/${clientId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ newPassword }),
    });
    return true;
  },

  // Tasks / Requests API
  getTasksSync(): TaskData[] {
    return getCachedLocalStorage<TaskData[]>("adzona_team_tasks", []).map(t => ({
      ...t,
      assignees: Array.isArray(t.assignees) ? t.assignees : (t as any).assigneesJson ? JSON.parse((t as any).assigneesJson) : [],
      checklist: Array.isArray(t.checklist) ? t.checklist : (t as any).checklistJson ? JSON.parse((t as any).checklistJson) : [],
      deliveries: Array.isArray(t.deliveries) ? t.deliveries : (t as any).deliveriesJson ? JSON.parse((t as any).deliveriesJson) : [],
    }));
  },

  async getTasks(): Promise<TaskData[]> {
    try {
      const rawTasks = await apiRequest<any[]>('/tasks');
      const tasks = rawTasks.map(t => ({
        ...t,
        assignees: t.assigneesJson ? JSON.parse(t.assigneesJson) : t.assignees || [],
        assigneeIds: t.assigneeIdsJson ? JSON.parse(t.assigneeIdsJson) : t.assigneeIds || [],
        checklist: t.checklistJson ? JSON.parse(t.checklistJson) : t.checklist || [],
        deliveries: t.deliveriesJson ? JSON.parse(t.deliveriesJson) : t.deliveries || [],
        assigneeProgress: t.assigneeProgressJson ? JSON.parse(t.assigneeProgressJson) : t.assigneeProgress || [],
      }));
      saveTasksCache(tasks);
      return tasks;
    } catch {
      return this.getTasksSync();
    }
  },

  async addTask(task: Omit<TaskData, 'id'>): Promise<TaskData> {
    const newTask = {
      ...task,
      id: (task as any).id || `t_${Date.now()}`,
      createdAt: (task as any).createdAt || new Date().toISOString()
    } as any;

    // Add default checklist for Normal task types if they don't have one and are in standard teams
    if (newTask.taskType === 'normal' && !newTask.checklist) {
      if (newTask.team === 'Studio' || newTask.teamId === 'studio') {
        newTask.checklist = [
          {
            id: "step1",
            name: "Art Direction (التوجيه الفني)",
            duration: "4 h",
            completed: false,
            subItems: [
              { id: "sub1_1", name: "C.I & Page analysis", duration: "5 mins", completed: false },
              { id: "sub1_2", name: "Comp. analysis", duration: "15 mins", completed: false },
              { id: "sub1_3", name: "Watching general ideas", duration: "10 mins", completed: false },
              { id: "sub1_4", name: "Images for branding", duration: "10 mins", completed: false },
              { id: "sub1_5", name: "Typography – patterns - colors", duration: "15 mins", completed: false },
              { id: "sub1_6", name: "sketching", duration: "40 mins", completed: false },
              { id: "sub1_7", name: "applying", duration: "100 mins", completed: false },
              { id: "sub1_8", name: "presentation", duration: "45 mins", completed: false },
            ]
          },
          {
            id: "step2",
            name: "logo (الشعار والمخطط الفني)",
            duration: "16 h",
            included: (newTask as any).includeLogo !== false,
            completed: false
          },
          {
            id: "step3",
            name: "Project – hotel (مشروع الفندق)",
            duration: "20 min",
            completed: false,
            subItems: [
              { id: "sub3_1", name: "Search for data", duration: "5 mins", completed: false },
              { id: "sub3_2", name: "applying", duration: "15 mins", completed: false },
            ]
          },
          {
            id: "step4",
            name: "Design / Ad Design (التصميم الإعلاني)",
            duration: "60 min",
            completed: false,
            subItems: [
              { id: "sub4_1", name: "sketching", duration: "15 mins", completed: false },
              { id: "sub4_2", name: "Stocks + prompt", duration: "10 mins", completed: false },
              { id: "sub4_3", name: "Designing", duration: "30 mins", completed: false },
              { id: "sub4_4", name: "Final touch", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "step5",
            name: "Ad table (جدول الإعلانات)",
            duration: "50 min",
            completed: false,
            subItems: [
              { id: "sub5_1", name: "sketching", duration: "5 mins", completed: false },
              { id: "sub5_2", name: "Stocks + prompt", duration: "5 mins", completed: false },
              { id: "sub5_3", name: "Table designing", duration: "15 mins", completed: false },
              { id: "sub5_4", name: "Text", duration: "20 mins", completed: false },
              { id: "sub5_5", name: "final", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "step6",
            name: "Layout (تنسيق الصفحات)",
            duration: "3h",
            completed: false
          },
          {
            id: "step7",
            name: "Printing (الطباعة والتسليم)",
            duration: "5h",
            completed: false
          },
          {
            id: "step8",
            name: "Ad hotels max 10 pic (إعلانات الفنادق 10 صور)",
            duration: "65 min",
            completed: false,
            subItems: [
              { id: "sub8_1", name: "Search + upscaling", duration: "15 mins", completed: false },
              { id: "sub8_2", name: "Sketching layout", duration: "5 mins", completed: false },
              { id: "sub8_3", name: "Layout applying", duration: "15 mins", completed: false },
              { id: "sub8_4", name: "10 photos", duration: "30 mins", completed: false },
            ]
          },
          {
            id: "step9",
            name: "Ad carousel 4:5 Design (تصميم دوار 4:5)",
            duration: "240:300 min",
            completed: false
          },
          {
            id: "step10",
            name: "Stories temp - quote (قالب استوري واقتباس)",
            duration: "15 min",
            completed: false
          }
        ];
      } else if (newTask.team === 'Videos' || newTask.teamId === 'videos') {
        newTask.checklist = [
          {
            id: "vStep1",
            name: "Shooting epi. (حلقة التصوير)",
            duration: "100:120 min",
            completed: false,
            subItems: [
              { id: "vSub1_1", name: "Watching & cutting", duration: "15:45 min", completed: false },
              { id: "vSub1_2", name: "Montage", duration: "50 mins", completed: false },
              { id: "vSub1_3", name: "Caption", duration: "5 min", completed: false },
              { id: "vSub1_4", name: "Finalling", duration: "20 min", completed: false },
            ]
          },
          {
            id: "vStep2",
            name: "Stock video (فيديو ستوك)",
            duration: "90 min",
            completed: false,
            subItems: [
              { id: "vSub2_1", name: "Collecting stocks", duration: "30 min", completed: false },
              { id: "vSub2_2", name: "V.O AI Generation", duration: "10 min", completed: false },
              { id: "vSub2_3", name: "Montage", duration: "30 min", completed: false },
              { id: "vSub2_4", name: "Caption", duration: "5 min", completed: false },
              { id: "vSub2_5", name: "Finalling", duration: "15 min", completed: false },
            ]
          },
          {
            id: "vStep3",
            name: "Project ad v.o (فيديو إعلاني)",
            duration: "60:90 min",
            completed: false,
            subItems: [
              { id: "vSub3_1", name: "Material", duration: "15 min", completed: false },
              { id: "vSub3_2", name: "Montage", duration: "45 min", completed: false },
              { id: "vSub3_3", name: "Caption", duration: "15 min", completed: false },
              { id: "vSub3_4", name: "Finalling", duration: "15 min", completed: false },
            ]
          },
          {
            id: "vStep4",
            name: "Motion (موشن جرافيك)",
            duration: "4 h",
            completed: false,
            subItems: [
              { id: "vSub4_1", name: "Animation", duration: "3:30 h", completed: false },
              { id: "vSub4_2", name: "Sound", duration: "30 mins", completed: false },
            ]
          },
          {
            id: "vStep5",
            name: "BTS (كواليس)",
            duration: "45 min",
            completed: false,
            subItems: [
              { id: "vSub5_1", name: "Watching", duration: "10 min", completed: false },
              { id: "vSub5_2", name: "Montage", duration: "25 min", completed: false },
              { id: "vSub5_3", name: "Finalling", duration: "10 min", completed: false },
            ]
          },
          {
            id: "vStep6",
            name: "Vibes (shooting & final)",
            duration: "30 min",
            completed: false,
          },
          {
            id: "vStep7",
            name: "Script V.o (سكريبت صوتي)",
            duration: "15 min",
            completed: false,
          }
        ];
      } else if (newTask.team === 'Content' || newTask.teamId === 'content') {
        newTask.checklist = [
          {
            id: "cStep1",
            name: "Analysis (تحليل وتحضير العميل)",
            duration: "350 mins",
            completed: false,
            subItems: [
              { id: "cSub1_1", name: "Brief reading", duration: "30 mins", completed: false },
              { id: "cSub1_2", name: "Identity", duration: "30 mins", completed: false },
              { id: "cSub1_3", name: "Service – product - projects", duration: "40 mins", completed: false },
              { id: "cSub1_4", name: "Page analysis", duration: "30 mins", completed: false },
              { id: "cSub1_5", name: "SWOT", duration: "60 mins", completed: false },
              { id: "cSub1_6", name: "Persona (3)", duration: "90 mins", completed: false },
              { id: "cSub1_7", name: "Competitors (3)", duration: "60 mins", completed: false },
              { id: "cSub1_8", name: "Over view", duration: "10 mins", completed: false },
            ]
          },
          {
            id: "cStep2",
            name: "Strategy (الاستراتيجية والخطة)",
            duration: "280:350 mins",
            completed: false,
            subItems: [
              { id: "cSub2_1", name: "Platforms & freq", duration: "15 mins", completed: false },
              { id: "cSub2_2", name: "TOV & Language", duration: "15 mins", completed: false },
              { id: "cSub2_3", name: "Sales funnel (3)", duration: "45 mins", completed: false },
              { id: "cSub2_4", name: "Content directions", duration: "90:120 mins", completed: false },
              { id: "cSub2_5", name: "Main idea", duration: "40:60 mins", completed: false },
              { id: "cSub2_6", name: "Quarter outline", duration: "15 mins", completed: false },
              { id: "cSub2_7", name: "Quarter topics", duration: "60:80 mins", completed: false },
            ]
          },
          {
            id: "cStep3",
            name: "Script writing (كتابة السيناريو)",
            duration: "35:50 mins",
            completed: false,
            subItems: [
              { id: "cSub3_1", name: "References & reading", duration: "15 mins", completed: false },
              { id: "cSub3_2", name: "writing", duration: "15:30 mins", completed: false },
              { id: "cSub3_3", name: "reviewing", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "cStep4",
            name: "Pic of content / Post (منشور محتوى)",
            duration: "40:55 mins",
            completed: false,
            subItems: [
              { id: "cSub4_1", name: "References & reading", duration: "15 mins", completed: false },
              { id: "cSub4_2", name: "writing", duration: "10:20 mins", completed: false },
              { id: "cSub4_3", name: "reviewing", duration: "5 mins", completed: false },
              { id: "cSub4_4", name: "visual", duration: "10:15 mins", completed: false },
            ]
          },
          {
            id: "cStep5",
            name: "Hotel - project (مشروع الفندق)",
            duration: "20:25 mins",
            completed: false,
            subItems: [
              { id: "cSub5_1", name: "Search", duration: "5:10 mins", completed: false },
              { id: "cSub5_2", name: "writing", duration: "10 mins", completed: false },
              { id: "cSub5_3", name: "reviewing", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "cStep6",
            name: "Video caption (كابشن الفيديو)",
            duration: "20 mins",
            completed: false,
            subItems: [
              { id: "cSub6_1", name: "Watching - reading", duration: "5 mins", completed: false },
              { id: "cSub6_2", name: "writing", duration: "10 mins", completed: false },
              { id: "cSub6_3", name: "reviewing", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "cStep7",
            name: "Ad copy & idea (فكرة ونص إعلاني)",
            duration: "40:55 mins",
            completed: false,
            subItems: [
              { id: "cSub7_1", name: "References & reading", duration: "15 mins", completed: false },
              { id: "cSub7_2", name: "writing", duration: "10:20 mins", completed: false },
              { id: "cSub7_3", name: "reviewing", duration: "5 mins", completed: false },
              { id: "cSub7_4", name: "visual", duration: "10:15 mins", completed: false },
            ]
          },
          {
            id: "cStep8",
            name: "Hotel ad copy (نص إعلاني فندق)",
            duration: "20:25 mins",
            completed: false,
            subItems: [
              { id: "cSub8_1", name: "Search", duration: "5:10 mins", completed: false },
              { id: "cSub8_2", name: "writing", duration: "10 mins", completed: false },
              { id: "cSub8_3", name: "reviewing", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "cStep9",
            name: "Ad script (سيناريو إعلاني)",
            duration: "30 mins",
            completed: false,
            subItems: [
              { id: "cSub9_1", name: "search", duration: "5 mins", completed: false },
              { id: "cSub9_2", name: "writing", duration: "25 mins", completed: false },
              { id: "cSub9_3", name: "reviewing", duration: "5 mins", completed: false },
            ]
          }
        ];
      } else if (newTask.team === 'Media Buyers' || newTask.teamId === 'media-buyers') {
        newTask.checklist = [
          {
            id: "mStep1",
            name: "Analysis (التحليل)",
            duration: "250 mins",
            completed: false,
            subItems: [
              { id: "mSub1_1", name: "Page analysis", duration: "30 mins", completed: false },
              { id: "mSub1_2", name: "SWOT", duration: "60 mins", completed: false },
              { id: "mSub1_3", name: "Persona (3)", duration: "90 mins", completed: false },
              { id: "mSub1_4", name: "Compatitors (3)", duration: "60 mins", completed: false },
              { id: "mSub1_5", name: "Over view", duration: "10 mins", completed: false },
            ]
          },
          {
            id: "mStep2",
            name: "Strategy (الاستراتيجية)",
            duration: "280:350 mins",
            completed: false,
            subItems: [
              { id: "mSub2_1", name: "Platforms & freq", duration: "15 mins", completed: false },
              { id: "mSub2_2", name: "TOV & Langauage", duration: "15 mins", completed: false },
              { id: "mSub2_3", name: "Sales funnel (3)", duration: "45 mins", completed: false },
              { id: "mSub2_4", name: "Content directions", duration: "90:120 mins", completed: false },
            ]
          },
          {
            id: "mStep3",
            name: "Media plan Branding (خطة الوعي بالعلامة)",
            duration: "120 min",
            completed: false
          },
          {
            id: "mStep4",
            name: "Media plan Salles (خطة المبيعات)",
            duration: "120 min",
            completed: false
          },
          {
            id: "mStep5",
            name: "New ad idea (فكرة إعلانية جديدة)",
            duration: "60 min",
            completed: false
          },
          {
            id: "mStep6",
            name: "New ad creation (إنشاء الإعلان الجديد)",
            duration: "30 min",
            completed: false,
            subItems: [
              { id: "mSub6_1", name: "Page like", duration: "5 mins", completed: false },
              { id: "mSub6_2", name: "Video Views Camp", duration: "5 mins", completed: false },
              { id: "mSub6_3", name: "whats app Camp", duration: "5 mins", completed: false },
              { id: "mSub6_4", name: "Lead Generation Camp", duration: "5 mins", completed: false },
              { id: "mSub6_5", name: "Messages Camp", duration: "5 mins", completed: false },
              { id: "mSub6_6", name: "visit profile", duration: "5 mins", completed: false },
            ]
          },
          {
            id: "mStep7",
            name: "Daily reports (التقارير اليومية)",
            duration: "30:60 min / day",
            completed: false
          },
          {
            id: "mStep8",
            name: "Weekly reports (التقارير الأسبوعية)",
            duration: "30 min / client",
            completed: false
          },
          {
            id: "mStep9",
            name: "Mothly reports (التقارير الشهرية)",
            duration: "30:60 min / client",
            completed: false
          },
          {
            id: "mStep10",
            name: "Results Matching with media plan (مطابقة النتائج)",
            duration: "min 70%",
            completed: false
          }
        ];
      }
    } else if (newTask.taskType === 'custom' && !newTask.checklist) {
      // Custom checklist steps come from the task details (progressNote)
      const note = newTask.progressNote || "";
      const steps = note.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      if (steps.length > 0) {
        newTask.checklist = steps.map((stepName, index) => ({
          id: `cst_${index}_${Date.now()}`,
          name: stepName,
          completed: false
        }));
      } else {
        // Fallback to title
        newTask.checklist = [
          { id: `cst_fb_${Date.now()}`, name: newTask.title, completed: false }
        ];
      }
    }

    const payload = {
      ...newTask,
      assigneesJson: newTask.assignees ? JSON.stringify(newTask.assignees) : null,
      assigneeIdsJson: newTask.assigneeIds ? JSON.stringify(newTask.assigneeIds) : null,
      deliveriesJson: newTask.deliveries ? JSON.stringify(newTask.deliveries) : null,
      checklistJson: newTask.checklist ? JSON.stringify(newTask.checklist) : null,
      assigneeProgressJson: newTask.assigneeProgress ? JSON.stringify(newTask.assigneeProgress) : null,
    };

    const createdTask = await apiRequest<any>('/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const returnedTask: TaskData = {
      ...newTask,
      id: createdTask?.id || newTask.id,
      companyId: createdTask?.companyId || newTask.companyId,
      status: createdTask?.status || newTask.status,
    };

    const cached = localStorage.getItem("adzona_team_tasks");
    let list: TaskData[] = [];
    if (cached) {
      try { list = JSON.parse(cached); } catch { list = []; }
    }
    const existingIndex = list.findIndex(t => t.id === returnedTask.id);
    if (existingIndex !== -1) {
      list[existingIndex] = returnedTask;
    } else {
      list.unshift(returnedTask);
    }
    saveTasksCache(list);
    return returnedTask;
  },

  async updateTaskStatus(id: string, status: RequestStatus | string): Promise<boolean> {
    await apiRequest(`/tasks/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });

    const cached = localStorage.getItem("adzona_team_tasks");
    if (cached) {
      try {
        let list: any[] = JSON.parse(cached);
        const idx = list.findIndex(t => t.id === id);
        if (idx !== -1) {
          list[idx].status = status;
          saveTasksCache(list);
          return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return true;
  },

  async updateTask(id: string, changes: Partial<TaskData> & { clearReview?: boolean; clearCompletedAt?: boolean }): Promise<TaskData> {
    const payload: Record<string, unknown> = { ...changes };
    if (changes.checklist !== undefined) payload.checklistJson = JSON.stringify(changes.checklist);
    if (changes.assigneeProgress !== undefined) payload.assigneeProgressJson = JSON.stringify(changes.assigneeProgress);
    delete payload.checklist;
    delete payload.assigneeProgress;
    const updated = await apiRequest<any>(`/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const task: TaskData = {
      ...updated,
      assignees: updated.assigneesJson ? JSON.parse(updated.assigneesJson) : updated.assignees || [],
      assigneeIds: updated.assigneeIdsJson ? JSON.parse(updated.assigneeIdsJson) : updated.assigneeIds || [],
      checklist: updated.checklistJson ? JSON.parse(updated.checklistJson) : updated.checklist || [],
      deliveries: updated.deliveriesJson ? JSON.parse(updated.deliveriesJson) : updated.deliveries || [],
      assigneeProgress: updated.assigneeProgressJson ? JSON.parse(updated.assigneeProgressJson) : updated.assigneeProgress || [],
    };
    upsertLocalRecord('adzona_team_tasks', task);
    window.dispatchEvent(new Event('adzona_team_tasks_updated'));
    return task;
  },

  async deleteTask(id: string): Promise<void> {
    await apiRequest<void>(`/tasks/${id}`, { method: 'DELETE' });
    saveTasksCache(this.getTasksSync().filter(task => task.id !== id));
  },

  getMembersSync(): MemberData[] {
    const cacheKey = 'adzona_cache__members';
    const cached = localStorage.getItem(cacheKey);
    let members: MemberData[] = [];
    if (cached) {
      try {
        const cachedList = (JSON.parse(cached) as MemberData[]).map(normalizeMember);
        if (JSON.stringify(cachedList) !== cached) {
          localStorage.setItem(cacheKey, JSON.stringify(cachedList));
        }
        members = cachedList;
      } catch {
        members = [];
      }
    } else {
      members = [];
    }
    return members;
  },

  async getMembers(): Promise<MemberData[]> {
    const members = (await apiRequest<MemberData[]>('/members')).map(normalizeMember);
    localStorage.setItem('adzona_cache__members', JSON.stringify(members));
    window.dispatchEvent(new Event('adzona_members_updated'));
    return members;
  },

  async addMember(member: CreateMemberData): Promise<MemberData> {
    const created = withoutPassword(await apiRequest<MemberData>('/members', {
      method: 'POST',
      body: JSON.stringify(serializeMember(member)),
    }));
    upsertLocalRecord('adzona_cache__members', created);
    window.dispatchEvent(new Event('adzona_members_updated'));
    return created;
  },

  async updateMember(member: MemberData): Promise<boolean> {
    await apiRequest(`/members/${member.id}`, {
      method: 'PUT',
      body: JSON.stringify(serializeMember(member)),
    });
    upsertLocalRecord('adzona_cache__members', member);
    window.dispatchEvent(new Event('adzona_members_updated'));
    return true;
  },

  async resetMemberPassword(memberId: number, newPassword: string): Promise<boolean> {
    await apiRequest<void>(`/members/${memberId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ newPassword }),
    });
    return true;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<boolean> {
    await apiRequest<void>('/auth/profile/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    clearCsrfToken();
    window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT));
    return true;
  },

  async updateOwnProfile(name: string, avatar: string): Promise<MemberData> {
    return apiRequest<MemberData>('/auth/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, avatar }),
    });
  },

  async deleteMemberAccount(memberId: number): Promise<boolean> {
    await apiRequest<void>(`/members/${memberId}`, { method: 'DELETE' });
    return true;
  },

  // Briefs API
  getBriefsSync(): BriefData[] {
    const initialBriefs: BriefData[] = [
      {
        id: 'b1',
        title: 'نموذج طلب هوية بصرية',
        companyId: 'adzonaa',
        updatedAt: '2024-05-01',
        pages: []
      }
    ];
    return getCachedLocalStorage<BriefData[]>('adzona_cache__briefs', initialBriefs);
  },

  async getBriefs(): Promise<BriefData[]> {
    const briefs = await apiRequest<BriefData[]>('/briefs');
    localStorage.setItem('adzona_cache__briefs', JSON.stringify(briefs));
    return briefs;
  },

  async saveBrief(brief: BriefData): Promise<boolean> {
    await apiRequest('/briefs', {
      method: 'POST',
      body: JSON.stringify(brief),
    });
    upsertLocalRecord('adzona_cache__briefs', brief);
    window.dispatchEvent(new Event('adzona_briefs_updated'));
    return true;
  },

  // Activity Logs API
  async getActivities(): Promise<ActivityData[]> {
    return apiRequest<ActivityData[]>('/activities');
  },

  async exportOperationalData(includeAccounts: boolean): Promise<OperationalDataBackup> {
    return apiRequest<OperationalDataBackup>(`/admin/operational-data?includeAccounts=${includeAccounts}`);
  },

  async importOperationalData(data: OperationalDataBackup): Promise<OperationalImportResult> {
    return apiRequest<OperationalImportResult>('/admin/operational-data/import', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async deleteOperationalData(): Promise<void> {
    await apiRequest<void>('/admin/operational-data', { method: 'DELETE' });
  },

  // === Client Requests API ===
  getClientRequestsSync(clientId: string): ClientRequestData[] {
    const initialRequests: ClientRequestData[] = [
      {
        id: 'req_1',
        clientId: 'c1',
        companyId: 'adzonaa',
        title: 'طلب تعديل ألوان اللوجو المقترح',
        details: 'أرجو تعديل ألوان الشعار لتكون أكثر إشراقاً وتناسب الهوية البصرية الجديدة.',
        link: 'https://drive.google.com/drive/folders/123456',
        status: ClientRequestStatus.AM_REPLIED,
        messages: [
          {
            id: 'msg_1',
            senderId: 'c1',
            senderName: 'Al Marai',
            senderRole: 'CLIENT',
            content: 'أرجو تعديل ألوان الشعار لتكون أكثر إشراقاً وتناسب الهوية البصرية الجديدة. هذا رابط الملاحظات التفصيلية.',
            link: 'https://drive.google.com/drive/folders/123456',
            timestamp: new Date(Date.now() - 24 * 3600 * 1000 * 2).toISOString()
          },
          {
            id: 'msg_2',
            senderId: '3',
            senderName: 'مينا ثروت',
            senderRole: 'ACCOUNT_MANAGER',
            content: 'أهلاً بك، لقد قمنا بتعديل الألوان كما طلبت، يرجى مراجعة الملف المرفق في الرابط وتأكيد الموافقة.',
            link: 'https://drive.google.com/file/d/modified_logo',
            timestamp: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
            action: 'REPLY'
          }
        ],
        createdAt: new Date(Date.now() - 24 * 3600 * 1000 * 2).toISOString(),
        updatedAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString()
      }
    ];

    const cacheKey = `adzona_cache_client_requests_${clientId}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // ignore
      }
    }
    // Filter initial by client
    const filtered = initialRequests.filter(r => r.clientId === clientId);
    localStorage.setItem(cacheKey, JSON.stringify(filtered));
    return filtered;
  },

  async getClientRequests(clientId: string): Promise<ClientRequestData[]> {
    try {
      const raw = await apiRequest<any[]>(`/clientrequests/${clientId}`);
      const requests: ClientRequestData[] = raw.map(r => ({
        ...r,
        messages: r.messagesJson ? JSON.parse(r.messagesJson) : r.messages || [],
      }));
      const cacheKey = `adzona_cache_client_requests_${clientId}`;
      localStorage.setItem(cacheKey, JSON.stringify(requests));
      return requests;
    } catch {
      return this.getClientRequestsSync(clientId);
    }
  },

  async addClientRequest(
    request: Omit<ClientRequestData, 'id' | 'messages' | 'createdAt' | 'updatedAt'>,
    creator?: { id: string; name: string; role: any }
  ): Promise<ClientRequestData> {
    const defaultCreator = {
      id: request.clientId,
      name: 'العميل',
      role: 'CLIENT' as const
    };
    const activeCreator = creator || defaultCreator;

    const newRequest: ClientRequestData = {
      ...request,
      id: `req_${Date.now()}`,
      messages: [
        {
          id: `msg_${Date.now()}`,
          senderId: activeCreator.id,
          senderName: activeCreator.name,
          senderRole: activeCreator.role,
          content: request.details,
          link: request.link,
          timestamp: new Date().toISOString()
        }
      ],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    const res = await apiRequest<any>('/clientrequests', {
      method: 'POST',
      body: JSON.stringify({
        ...newRequest,
        messagesJson: JSON.stringify(newRequest.messages),
      }),
    });

    const createdReq: ClientRequestData = {
      ...newRequest,
      id: res.id || newRequest.id,
      messages: res.messagesJson ? JSON.parse(res.messagesJson) : (res.messages || newRequest.messages),
      createdAt: res.createdAt || newRequest.createdAt,
      updatedAt: res.updatedAt || newRequest.updatedAt,
      status: res.status || newRequest.status,
    };

    const cacheKey = `adzona_cache_client_requests_${request.clientId}`;
    const existing = localStorage.getItem(cacheKey);
    let list: ClientRequestData[] = [];
    if (existing) {
      try { list = JSON.parse(existing); } catch { list = []; }
    }
    list.unshift(createdReq);
    localStorage.setItem(cacheKey, JSON.stringify(list));
    return createdReq;
  },

  async updateClientRequest(request: ClientRequestData): Promise<boolean> {
    await apiRequest(`/clientrequests/${request.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...request,
        messagesJson: JSON.stringify(request.messages),
      }),
    });

    const cacheKey = `adzona_cache_client_requests_${request.clientId}`;
    const existing = localStorage.getItem(cacheKey);
    if (existing) {
      try {
        let list: ClientRequestData[] = JSON.parse(existing);
        const idx = list.findIndex(r => r.id === request.id);
        if (idx !== -1) {
          list[idx] = { ...request, updatedAt: new Date().toISOString() };
          localStorage.setItem(cacheKey, JSON.stringify(list));
          return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return false;
  },

  async addRequestMessage(clientId: string, requestId: string, message: Omit<RequestMessage, 'id' | 'timestamp'>): Promise<boolean> {
    const cacheKey = `adzona_cache_client_requests_${clientId}`;
    const existing = localStorage.getItem(cacheKey);
    if (existing) {
      try {
        let list: ClientRequestData[] = JSON.parse(existing);
        const idx = list.findIndex(r => r.id === requestId);
        if (idx !== -1) {
          const newMessage: RequestMessage = {
            ...message,
            id: `msg_${Date.now()}`,
            timestamp: new Date().toISOString()
          };
          list[idx].messages.push(newMessage);
          list[idx].updatedAt = new Date().toISOString();
          
          // Auto transition status based on sender and action
          if (message.senderRole === 'CLIENT') {
            list[idx].status = ClientRequestStatus.CLIENT_REPLIED;
          } else {
            if (message.action === 'ACCEPT') {
              list[idx].status = ClientRequestStatus.ACCEPTED;
            } else if (message.action === 'REJECT') {
              list[idx].status = ClientRequestStatus.REJECTED;
            } else if (message.action === 'SEND_TO_TEAM') {
              list[idx].status = ClientRequestStatus.SENT_TO_TEAM;
            } else {
              list[idx].status = ClientRequestStatus.AM_REPLIED;
            }
          }
          
          localStorage.setItem(cacheKey, JSON.stringify(list));

          await apiRequest(`/clientrequests/${requestId}`, {
            method: 'PUT',
            body: JSON.stringify({
              ...list[idx],
              messagesJson: JSON.stringify(list[idx].messages),
            }),
          });

          return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return false;
  },

  // === Client Accounts API ===
  getClientAccountsSync(clientId: string): ClientAccountData[] {
    const initialAccounts: ClientAccountData[] = [
      {
        id: 'acc_1',
        clientId: 'c1',
        companyId: 'adzonaa',
        platformName: 'Instagram',
        platformUrl: 'https://instagram.com/almarai',
        addedBy: 'مينا ثروت',
        createdAt: new Date().toISOString()
      },
      {
        id: 'acc_2',
        clientId: 'c1',
        companyId: 'adzonaa',
        platformName: 'Facebook',
        platformUrl: 'https://facebook.com/almarai',
        addedBy: 'مينا ثروت',
        createdAt: new Date().toISOString()
      }
    ];

    const cacheKey = `adzona_cache_client_accounts_${clientId}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // ignore
      }
    }
    const filtered = initialAccounts.filter(a => a.clientId === clientId);
    localStorage.setItem(cacheKey, JSON.stringify(filtered));
    return filtered;
  },

  async getClientAccounts(clientId: string): Promise<ClientAccountData[]> {
    try {
      const accounts = await apiRequest<ClientAccountData[]>(`/clientaccounts/${clientId}`);
      const cacheKey = `adzona_cache_client_accounts_${clientId}`;
      localStorage.setItem(cacheKey, JSON.stringify(accounts));
      return accounts;
    } catch {
      return this.getClientAccountsSync(clientId);
    }
  },

  async addClientAccount(account: Omit<ClientAccountData, 'id' | 'createdAt'>): Promise<ClientAccountData> {
    const tempAccount: ClientAccountData = {
      ...account,
      id: `acc_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const res = await apiRequest<any>('/clientaccounts', {
      method: 'POST',
      body: JSON.stringify(tempAccount),
    });

    const createdAccount: ClientAccountData = {
      ...tempAccount,
      id: res?.id || tempAccount.id,
      createdAt: res?.createdAt || tempAccount.createdAt,
    };

    const cacheKey = `adzona_cache_client_accounts_${account.clientId}`;
    const existing = localStorage.getItem(cacheKey);
    let list: ClientAccountData[] = [];
    if (existing) {
      try { list = JSON.parse(existing); } catch { list = []; }
    }
    list.push(createdAccount);
    localStorage.setItem(cacheKey, JSON.stringify(list));
    return createdAccount;
  },

  async deleteClientAccount(clientId: string, id: string): Promise<boolean> {
    await apiRequest<void>(`/clientaccounts/${id}`, { method: 'DELETE' });

    const cacheKey = `adzona_cache_client_accounts_${clientId}`;
    const existing = localStorage.getItem(cacheKey);
    if (existing) {
      try {
        let list: ClientAccountData[] = JSON.parse(existing);
        const filtered = list.filter(a => a.id !== id);
        localStorage.setItem(cacheKey, JSON.stringify(filtered));
        return true;
      } catch (e) {
        console.error(e);
      }
    }
    return false;
  },

  // === Calendar Entries API ===
  getCalendarEntriesSync(clientId: string): CalendarEntryData[] {
    const initialCalendar: CalendarEntryData[] = [
      {
        id: 'cal_1',
        clientId: 'c1',
        companyId: 'adzonaa',
        date: new Date().toISOString().split('T')[0],
        title: 'نشر بوست إطلاق المنتج الجديد',
        details: 'بوست الإعلان عن الحليب العضوي الجديد على منصات السوشيال ميديا.',
        department: 'Studio',
        addedBy: 'سارة محمد',
        createdAt: new Date().toISOString()
      },
      {
        id: 'cal_2',
        clientId: 'c1',
        companyId: 'adzonaa',
        date: new Date(Date.now() + 24 * 3600 * 1000).toISOString().split('T')[0],
        title: 'فيديو ريلز تغطية المزرعة',
        details: 'نشر ريلز يوضح جولة داخل مزارع المراعي الطبيعية.',
        department: 'Videos',
        addedBy: 'أحمد علي',
        createdAt: new Date().toISOString()
      }
    ];

    const cacheKey = `adzona_cache_calendar_entries_${clientId}`;
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch {
        // ignore
      }
    }
    const filtered = initialCalendar.filter(c => c.clientId === clientId);
    localStorage.setItem(cacheKey, JSON.stringify(filtered));
    return filtered;
  },

  async getCalendarEntries(clientId: string): Promise<CalendarEntryData[]> {
    try {
      const entries = await apiRequest<CalendarEntryData[]>(`/calendarentries/${clientId}`);
      const cacheKey = `adzona_cache_calendar_entries_${clientId}`;
      localStorage.setItem(cacheKey, JSON.stringify(entries));
      return entries;
    } catch {
      return this.getCalendarEntriesSync(clientId);
    }
  },

  async addCalendarEntry(entry: Omit<CalendarEntryData, 'id' | 'createdAt'>): Promise<CalendarEntryData> {
    const tempEntry: CalendarEntryData = {
      ...entry,
      id: `cal_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
    const res = await apiRequest<any>('/calendarentries', {
      method: 'POST',
      body: JSON.stringify(tempEntry),
    });

    const createdEntry: CalendarEntryData = {
      ...tempEntry,
      id: res?.id || tempEntry.id,
      createdAt: res?.createdAt || tempEntry.createdAt,
    };

    const cacheKey = `adzona_cache_calendar_entries_${entry.clientId}`;
    const existing = localStorage.getItem(cacheKey);
    let list: CalendarEntryData[] = [];
    if (existing) {
      try { list = JSON.parse(existing); } catch { list = []; }
    }
    list.push(createdEntry);
    localStorage.setItem(cacheKey, JSON.stringify(list));
    return createdEntry;
  },

  async updateCalendarEntry(entry: CalendarEntryData): Promise<CalendarEntryData> {
    const updated = await apiRequest<CalendarEntryData>(`/calendarentries/${entry.id}`, {
      method: 'PUT',
      body: JSON.stringify(entry),
    });
    const cacheKey = `adzona_cache_calendar_entries_${entry.clientId}`;
    upsertLocalRecord(cacheKey, updated);
    return updated;
  },

  async deleteCalendarEntry(clientId: string, id: string): Promise<boolean> {
    await apiRequest<void>(`/calendarentries/${id}`, { method: 'DELETE' });

    const cacheKey = `adzona_cache_calendar_entries_${clientId}`;
    const existing = localStorage.getItem(cacheKey);
    if (existing) {
      try {
        let list: CalendarEntryData[] = JSON.parse(existing);
        const filtered = list.filter(c => c.id !== id);
        localStorage.setItem(cacheKey, JSON.stringify(filtered));
        return true;
      } catch (e) {
        console.error(e);
      }
    }
    return false;
  },

  getShootDaysForClient(clientId: string, clientName: string): ShootDay[] {
    const cachedShoots = localStorage.getItem("adzona_shooting_days");
    const mapped: ShootDay[] = [];
    if (cachedShoots) {
      try {
        const list = JSON.parse(cachedShoots);
        const clientShoots = list.filter((s: any) => s.clientId === clientId);
        clientShoots.forEach((s: any) => {
          const dates = s.dates || [s.date];
          dates.forEach((d: string) => {
            const loc = s.locations?.[d] || s.location || '';
            mapped.push({
              id: `${s.id}_${d}`,
              date: d,
              title: s.notes || `جلسة تصوير - ${clientName}`,
              details: loc ? `مكان التصوير: ${loc}` : '',
              addedBy: s.addedBy || 'مدير الحسابات',
              assigneeIds: s.assigneeIds || []
            });
          });
        });
      } catch (e) {
        console.error(e);
      }
    }
    return mapped;
  },

  // === Timeframe API ===
  getTimeframeSync(clientId: string): TimeframeData | null {
    const cacheKey = `adzona_cache_timeframe_${clientId}`;
    const cached = localStorage.getItem(cacheKey);

    // Determine type (standard/identity) based on briefs assigned to client
    const clients = this.getClientsSync();
    const client = clients.find(c => c.id === clientId);
    if (!client) return null;

    const clientName = client.name;
    const mappedShootDays = this.getShootDaysForClient(clientId, clientName);

    // Check if client has a logo or identity brief
    const briefs = this.getBriefsSync();
    const hasLogoBrief = client.assignedBriefs?.some(briefId => {
      const b = briefs.find(x => x.id === briefId);
      if (!b) return false;
      const titleLower = b.title.toLowerCase();
      return titleLower.includes('لوجو') || titleLower.includes('logo') || titleLower.includes('identity') || titleLower.includes('هوية');
    }) || false;

    const timeframeType = hasLogoBrief ? 'identity' : 'standard';
    const configSteps = timeframeType === 'identity' ? IDENTITY_TIMELINE_STEPS : STANDARD_TIMELINE_STEPS;

    if (cached) {
      try {
        const tf = JSON.parse(cached) as TimeframeData;
        
        // Respect the cached type if it exists, or fall back to hasLogoBrief
        const currentType = tf.type || timeframeType;
        const currentConfigSteps = currentType === 'identity' ? IDENTITY_TIMELINE_STEPS : STANDARD_TIMELINE_STEPS;
        
        // Smart Sync: Reconcile cached steps with configSteps to avoid losing user-edited dates.
        const syncedSteps: TimelineStep[] = currentConfigSteps.map(configStep => {
          const existingStep = tf.steps.find(s => s.key === configStep.key);
          if (existingStep) {
            // Retain the cached step (which has custom date, amounts, completed status)
            // but refresh configuration labels to match active standard/identity choices.
            return {
              ...existingStep,
              labelAR: configStep.labelAR,
              labelEN: configStep.labelEN,
              isAutoCalculated: configStep.isAutoCalculated,
              daysOffset: configStep.daysOffset,
              offsetFrom: configStep.offsetFrom,
              isIdentityOnly: configStep.isIdentityOnly
            };
          } else {
            // New step (like 3rd_payment for existing cached timeframes)
            return {
              id: `step_${configStep.key}`,
              key: configStep.key,
              labelAR: configStep.labelAR,
              labelEN: configStep.labelEN,
              date: null,
              isAutoCalculated: configStep.isAutoCalculated,
              daysOffset: configStep.daysOffset,
              offsetFrom: configStep.offsetFrom,
              isCompleted: false,
              isIdentityOnly: configStep.isIdentityOnly
            };
          }
        });

        // Initialize default dates if they are missing
        const today = new Date();
        const groupCreatedDate = new Date(today.getTime() - 8 * 24 * 3600 * 1000).toISOString().split('T')[0];
        const downPaymentDate = new Date(today.getTime() - 7 * 24 * 3600 * 1000).toISOString().split('T')[0];
        const briefAnswersDate = new Date(today.getTime() - 5 * 24 * 3600 * 1000).toISOString().split('T')[0];

        for (const step of syncedSteps) {
          if (!step.date) {
            if (step.key === 'group_created') {
              step.date = groupCreatedDate;
              step.isCompleted = true;
            } else if (step.key === 'down_payment') {
              step.date = downPaymentDate;
              step.isCompleted = true;
            } else if (step.key === 'brief_answers') {
              step.date = briefAnswersDate;
              step.isCompleted = true;
            }
          }
        }

        // Solve for missing auto-calculated step dates sequentially
        for (let i = 0; i < syncedSteps.length; i++) {
          const step = syncedSteps[i];
          if (step.isAutoCalculated && !step.date && step.offsetFrom) {
            const parent = syncedSteps.find(s => s.key === step.offsetFrom);
            if (parent && parent.date) {
              if (step.key === '2nd_month_starts' || step.key === '3rd_month_starts') {
                const pDate = new Date(parent.date);
                pDate.setMonth(pDate.getMonth() + 1);
                step.date = pDate.toISOString().split('T')[0];
              } else if (step.key === 'new_quarter_prep') {
                const pDate = new Date(parent.date);
                pDate.setDate(pDate.getDate() + 14);
                step.date = pDate.toISOString().split('T')[0];
              } else if (step.daysOffset !== undefined) {
                step.date = addBusinessDays(parent.date, step.daysOffset);
              }
            }
          }
        }

        tf.steps = syncedSteps;
        tf.type = currentType;
        tf.shootDays = mappedShootDays;
        if (tf.paymentCount === undefined) {
          tf.paymentCount = 2; // Default to 2 payments
        }
        localStorage.setItem(cacheKey, JSON.stringify(tf));
        return tf;
      } catch (e) {
        console.error("Failed to parse cached timeframe, rebuilding", e);
      }
    }

    // Setup initial dates
    // Let's assume group was created 5 business days ago
    const today = new Date();
    const groupCreatedDate = new Date(today.getTime() - 8 * 24 * 3600 * 1000).toISOString().split('T')[0];
    const downPaymentDate = new Date(today.getTime() - 7 * 24 * 3600 * 1000).toISOString().split('T')[0];
    const briefAnswersDate = new Date(today.getTime() - 5 * 24 * 3600 * 1000).toISOString().split('T')[0];

    // Build the steps and resolve auto-calculated dates
    const steps: TimelineStep[] = configSteps.map(step => {
      let stepDate: string | null = null;
      let isCompleted = false;

      if (step.key === 'group_created') {
        stepDate = groupCreatedDate;
        isCompleted = true;
      } else if (step.key === 'down_payment') {
        stepDate = downPaymentDate;
        isCompleted = true;
      } else if (step.key === 'brief_answers') {
        stepDate = briefAnswersDate;
        isCompleted = true;
      }

      return {
        id: `step_${step.key}`,
        key: step.key,
        labelAR: step.labelAR,
        labelEN: step.labelEN,
        date: stepDate,
        isAutoCalculated: step.isAutoCalculated,
        daysOffset: step.daysOffset,
        offsetFrom: step.offsetFrom,
        isCompleted,
        isIdentityOnly: step.isIdentityOnly
      };
    });

    // Solve for auto-calculated steps sequentially
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      if (step.isAutoCalculated && step.offsetFrom) {
        const parent = steps.find(s => s.key === step.offsetFrom);
        if (parent && parent.date) {
          if (step.key === '2nd_month_starts' || step.key === '3rd_month_starts') {
            // Calendar month
            const pDate = new Date(parent.date);
            pDate.setMonth(pDate.getMonth() + 1);
            step.date = pDate.toISOString().split('T')[0];
          } else if (step.key === 'new_quarter_prep') {
            // Calendar weeks (14 days)
            const pDate = new Date(parent.date);
            pDate.setDate(pDate.getDate() + 14);
            step.date = pDate.toISOString().split('T')[0];
          } else if (step.daysOffset !== undefined) {
            // Business days
            step.date = addBusinessDays(parent.date, step.daysOffset);
          }
        }
      }
    }

    const timeframe: TimeframeData = {
      id: `tf_${clientId}`,
      clientId,
      companyId: client.companyId,
      type: timeframeType,
      steps,
      shootDays: mappedShootDays,
      isApprovedByAM: false,
      isSentToClient: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      paymentCount: 2 // Default to 2 payments
    };

    localStorage.setItem(cacheKey, JSON.stringify(timeframe));
    return timeframe;
  },

  async getTimeframe(clientId: string): Promise<TimeframeData | null> {
    try {
      const tf = await apiRequest<any>(`/timeframes/${clientId}`);
      if (tf) {
        const timeframe: TimeframeData = {
          ...tf,
          steps: tf.stepsJson ? JSON.parse(tf.stepsJson) : tf.steps || [],
          shootDays: tf.shootDaysJson ? JSON.parse(tf.shootDaysJson) : tf.shootDays || [],
        };
        const cacheKey = `adzona_cache_timeframe_${clientId}`;
        localStorage.setItem(cacheKey, JSON.stringify(timeframe));
        return timeframe;
      }
    } catch {
      // Offline reads use the local timeframe cache below.
    }
    return this.getTimeframeSync(clientId);
  },

  async saveTimeframe(timeframe: TimeframeData): Promise<boolean> {
    const payload = {
      ...timeframe,
      stepsJson: JSON.stringify(timeframe.steps),
      shootDaysJson: JSON.stringify(timeframe.shootDays),
    };
    await apiRequest('/timeframes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    const cacheKey = `adzona_cache_timeframe_${timeframe.clientId}`;
    localStorage.setItem(cacheKey, JSON.stringify({ ...timeframe, updatedAt: new Date().toISOString() }));
    return true;
  },

  async updateTimeframeStep(clientId: string, stepKey: string, date: string): Promise<boolean> {
    const timeframe = await this.getTimeframe(clientId);
    if (!timeframe) return false;

    const stepIndex = timeframe.steps.findIndex(s => s.key === stepKey);
    if (stepIndex === -1) return false;

    timeframe.steps[stepIndex].date = date;
    timeframe.steps[stepIndex].isCompleted = true;

    // Recalculate auto-calculated steps
    for (let i = 0; i < timeframe.steps.length; i++) {
      const step = timeframe.steps[i];
      if (step.isAutoCalculated && step.offsetFrom) {
        const parent = timeframe.steps.find(s => s.key === step.offsetFrom);
        if (parent && parent.date) {
          if (step.key === '2nd_month_starts' || step.key === '3rd_month_starts') {
            const pDate = new Date(parent.date);
            pDate.setMonth(pDate.getMonth() + 1);
            step.date = pDate.toISOString().split('T')[0];
          } else if (step.key === 'new_quarter_prep') {
            const pDate = new Date(parent.date);
            pDate.setDate(pDate.getDate() + 14);
            step.date = pDate.toISOString().split('T')[0];
          } else if (step.daysOffset !== undefined) {
            step.date = addBusinessDays(parent.date, step.daysOffset);
          }
        }
      }
    }

    return this.saveTimeframe(timeframe);
  },

  async addShootDay(clientId: string, shoot: Omit<ShootDay, 'id'>): Promise<boolean> {
    const clients = await this.getClients();
    const client = clients.find(c => c.id === clientId);
    if (!client) return false;

    const shootId = `shoot_${Date.now()}`;
    const newShootRecord = {
      id: shootId,
      clientId,
      companyId: client.companyId,
      date: shoot.date,
      title: shoot.title || 'جلسة تصوير',
      details: shoot.details || '',
      addedBy: shoot.addedBy || 'مدير الحسابات',
      assigneeIdsJson: shoot.assigneeIds ? JSON.stringify(shoot.assigneeIds) : null,
    };

    await apiRequest('/shootdays', {
      method: 'POST',
      body: JSON.stringify(newShootRecord),
    });

    // Load existing shooting days
    const cached = localStorage.getItem("adzona_shooting_days");
    let list: any[] = [];
    if (cached) {
      try { list = JSON.parse(cached); } catch (error) {
        console.error('Failed to parse cached shooting days', error);
      }
    }

    const newShoot = {
      id: shootId,
      clientId,
      companyId: client.companyId,
      locations: { [shoot.date]: shoot.details || '' },
      dates: [shoot.date],
      assigneeIds: shoot.assigneeIds || [],
      notes: shoot.title || 'جلسة تصوير',
      createdAt: new Date().toISOString(),
      addedBy: shoot.addedBy || 'مدير الحسابات'
    };

    list.unshift(newShoot);
    localStorage.setItem("adzona_shooting_days", JSON.stringify(list));

    return true;
  },

  async deleteShootDay(clientId: string, shootId: string): Promise<boolean> {
    const rawShootId = shootId.startsWith('shoot_') ? shootId.split('_').slice(0, 2).join('_') : shootId;

    await apiRequest<void>(`/shootdays/${rawShootId}`, { method: 'DELETE' });

    const cached = localStorage.getItem("adzona_shooting_days");
    if (cached) {
      try {
        let list: any[] = JSON.parse(cached);
        const updated = list.filter(s => s.id !== rawShootId);
        localStorage.setItem("adzona_shooting_days", JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
    }

    // Clean up companion task
    const cachedTasks = localStorage.getItem("adzona_team_tasks");
    if (cachedTasks) {
      try {
        let tasks: any[] = JSON.parse(cachedTasks);
        const updatedTasks = tasks.filter(t => t.shootId !== rawShootId);
        saveTasksCache(updatedTasks);
      } catch (error) {
        console.error('Failed to clean cached shooting tasks', error);
      }
    }

    return true;
  },

  async approveTimeframe(clientId: string): Promise<boolean> {
    const timeframe = await this.getTimeframe(clientId);
    if (!timeframe) return false;

    timeframe.isApprovedByAM = true;
    timeframe.isSentToClient = true;
    return this.saveTimeframe(timeframe);
  },

  async sendTimeframeToClient(clientId: string): Promise<boolean> {
    const timeframe = await this.getTimeframe(clientId);
    if (!timeframe) return false;

    timeframe.isSentToClient = true;
    return this.saveTimeframe(timeframe);
  },

  // === Brief Submissions API ===
  async getBriefSubmissions(clientId?: string): Promise<BriefSubmissionData[]> {
    try {
      const endpoint = clientId ? `/briefsubmissions?clientId=${clientId}` : '/briefsubmissions';
      const raw = await apiRequest<any[]>(endpoint);
      const list: BriefSubmissionData[] = raw.map(s => ({
        ...s,
        answers: s.answersJson ? JSON.parse(s.answersJson) : s.answers || {},
        forwardedTo: s.forwardedToJson ? JSON.parse(s.forwardedToJson) : s.forwardedTo || [],
      }));
      const cacheKey = 'adzona_cache_brief_submissions';
      localStorage.setItem(cacheKey, JSON.stringify(list));
      return list;
    } catch {
      const cacheKey = 'adzona_cache_brief_submissions';
      const cached = localStorage.getItem(cacheKey);
      let list: BriefSubmissionData[] = [];
      if (cached) {
        try { list = JSON.parse(cached); } catch { list = []; }
      }
      if (clientId) {
        return list.filter(s => s.clientId === clientId);
      }
      return list;
    }
  },

  async addBriefSubmission(submission: Omit<BriefSubmissionData, 'id' | 'submittedAt'>): Promise<BriefSubmissionData> {
    const newSubmission: BriefSubmissionData = {
      ...submission,
      id: `sub_${Date.now()}`,
      submittedAt: new Date().toISOString()
    };

    await apiRequest('/briefsubmissions', {
      method: 'POST',
      body: JSON.stringify({
        ...newSubmission,
        answersJson: JSON.stringify(newSubmission.answers),
        forwardedToJson: newSubmission.forwardedTo ? JSON.stringify(newSubmission.forwardedTo) : null,
      }),
    });

    const cacheKey = 'adzona_cache_brief_submissions';
    const cached = localStorage.getItem(cacheKey);
    let list: BriefSubmissionData[] = [];
    if (cached) {
      try { list = JSON.parse(cached); } catch { list = []; }
    }
    list.unshift(newSubmission);
    localStorage.setItem(cacheKey, JSON.stringify(list));
    return newSubmission;
  },

  async updateBriefSubmission(submission: BriefSubmissionData): Promise<boolean> {
    await apiRequest(`/briefsubmissions/${submission.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...submission,
        answersJson: JSON.stringify(submission.answers),
        forwardedToJson: submission.forwardedTo ? JSON.stringify(submission.forwardedTo) : null,
      }),
    });

    const cacheKey = 'adzona_cache_brief_submissions';
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      try {
        let list: BriefSubmissionData[] = JSON.parse(cached);
        const idx = list.findIndex(s => s.id === submission.id);
        if (idx !== -1) {
          list[idx] = submission;
          localStorage.setItem(cacheKey, JSON.stringify(list));
          return true;
        }
      } catch (e) {
        console.error(e);
      }
    }
    return false;
  }
};
