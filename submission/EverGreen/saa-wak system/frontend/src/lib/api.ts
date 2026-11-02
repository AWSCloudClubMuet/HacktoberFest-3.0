// ============================================================
// Frontend API service — connects to saa-wak Express backend.
//
// When VITE_API_BASE_URL is configured the backend (PostgreSQL)
// is the SINGLE SOURCE OF TRUTH: requests never fall back to
// localStorage. Network failures surface as global toasts, and
// a 401 clears the session and dispatches a global auth-expired
// event instead of silently dropping state.
//
// The localStorage adapter below only runs in offline demo mode
// (no VITE_API_BASE_URL configured).
// ============================================================
import { User, Crop, Market, PriceRecord, Listing, Alert, StockItem } from '../types';
import {
  loadUsers,
  saveUsers,
  loadCrops,
  loadMarkets,
  loadPrices,
  loadListings,
  saveListings,
  loadAlerts,
  saveAlerts,
  loadStockItems,
  saveStockItems,
  getActiveUserId,
  setActiveUserId,
  resetAllToSeedData,
} from './storage';
import { buildLatestPriceMap, evaluateAlert } from './alertEvaluation';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const USE_BACKEND = Boolean(API_BASE_URL);

// ── Global toast bus (network failures → banner, never silent) ──
export type ToastType = 'success' | 'error' | 'info';
let toastListener: ((type: ToastType, text: string) => void) | null = null;

export function registerToastListener(fn: ((type: ToastType, text: string) => void) | null) {
  toastListener = fn;
}

function notifyToast(type: ToastType, text: string) {
  if (toastListener) toastListener(type, text);
}

let lastNetworkToastAt = 0;
function notifyNetworkFailure() {
  const now = Date.now();
  if (now - lastNetworkToastAt < 8000) return; // debounce repeated failures
  lastNetworkToastAt = now;
  notifyToast('error', 'Cannot reach the saa-wak server. Check your connection and retry.');
}

// ── Global auth-expired event (consumed by App.tsx) ──────────
export const AUTH_EXPIRED_EVENT = 'saawak:auth-expired';

function emitAuthExpired() {
  window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
}

// ── Auth token management ─────────────────────────────────────
let _authToken: string | null = null;

export function setAuthToken(token: string | null) {
  _authToken = token;
  if (token) {
    localStorage.setItem('saawak_token', token);
  } else {
    localStorage.removeItem('saawak_token');
  }
}

export function getAuthToken(): string | null {
  if (_authToken) return _authToken;
  _authToken = localStorage.getItem('saawak_token');
  return _authToken;
}

// ── Error class ───────────────────────────────────────────────
export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status = 500, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

// ── Core fetch wrapper ────────────────────────────────────────
async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getAuthToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, { ...options, headers, credentials: 'include' });
  } catch (err) {
    // Network-level failure: surface globally, never fall back to localStorage
    notifyNetworkFailure();
    throw new ApiError('Network request failed — backend unreachable', 0, err);
  }

  // 401 on any authenticated call: clear the stale session and let the
  // app re-open onboarding instead of silently desyncing state.
  const isAuthEndpoint = endpoint.startsWith('/auth/login') || endpoint.startsWith('/auth/register');
  if (response.status === 401 && !isAuthEndpoint) {
    setAuthToken(null);
    emitAuthExpired();
  }

  if (!response.ok) {
    let errorBody: { message?: string } | string | null = null;
    try { errorBody = await response.json(); } catch { errorBody = await response.text(); }
    const msg = (typeof errorBody === 'object' && errorBody?.message) || `HTTP ${response.status}`;
    throw new ApiError(msg, response.status, errorBody);
  }

  // Handle 204 No Content
  if (response.status === 204) return undefined as T;

  const data = await response.json();
  // Backend wraps in { success, data } — unwrap automatically
  return (data?.data !== undefined ? data.data : data) as T;
}

const LOCAL_DELAY_MS = 80;
const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface ListingFilterParams {
  cropId?: string;
  marketId?: string;
  district?: string;
  status?: string;
  minPrice?: number;
  maxPrice?: number;
  searchQuery?: string;
}

// ============================================================
// AUTH
// ============================================================

export interface AuthResult {
  token: string;
  user: User & { email: string };
}

export async function register(data: {
  email: string;
  displayName: string;
  password: string;
  role: 'farmer' | 'buyer';
  district: string;
  phone?: string;
}): Promise<AuthResult> {
  if (USE_BACKEND) {
    const result = await request<AuthResult>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    setAuthToken(result.token);
    return result;
  }

  // Local-only path (offline demo mode)
  await delay(LOCAL_DELAY_MS);
  const localUser: User = {
    id: `usr_${Date.now()}`,
    displayName: data.displayName,
    role: data.role,
    district: data.district,
    phone: data.phone || '0300-0000000',
    createdAt: new Date().toISOString(),
    joinedDate: new Date().toISOString().split('T')[0],
  };
  const existing = loadUsers();
  saveUsers([localUser, ...existing]);
  return {
    token: `local_token_${Date.now()}`,
    user: { ...localUser, email: data.email },
  };
}

export async function login(email: string, password: string): Promise<AuthResult> {
  if (USE_BACKEND) {
    const raw = await request<{ token: string; user: User & { email: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(raw.token);
    return raw;
  }

  // Local-only path (offline demo mode)
  await delay(LOCAL_DELAY_MS);
  const existing = loadUsers();
  const found = existing.find(
    (u) => (u as any).email === email || u.displayName.toLowerCase().includes(email.split('@')[0].toLowerCase())
  ) || existing[0];

  return {
    token: `local_token_${Date.now()}`,
    user: { ...found, email: (found as any).email || email },
  };
}

/**
 * Bootstraps a valid backend JWT when the app starts in backend mode:
 * signs in as the primary demo farmer so all subsequent reads are
 * server-authenticated. Never falls back to localStorage.
 */
export async function ensureDemoAuth(): Promise<boolean> {
  if (!USE_BACKEND || getAuthToken()) return true;
  try {
    await login('farmer.ali@demo.saawak', 'Demo@1234');
    return true;
  } catch (err) {
    console.warn('Auto demo auth warning:', err);
    notifyToast('info', 'Automatic demo sign-in failed — pick a demo profile to continue.');
    return false;
  }
}

export async function logout(): Promise<void> {
  if (USE_BACKEND && getAuthToken()) {
    try { await request<void>('/auth/logout', { method: 'POST' }); } catch { /* ignore */ }
  }
  setAuthToken(null);
}

export async function getMe(): Promise<(User & { email: string }) | null> {
  if (!USE_BACKEND || !getAuthToken()) return null;
  return request<User & { email: string }>('/auth/me');
}

// ============================================================
// USERS
// ============================================================

export async function getUsers(): Promise<User[]> {
  if (USE_BACKEND) {
    return request<User[]>('/users');
  }
  await delay(LOCAL_DELAY_MS);
  return loadUsers();
}

export async function getCurrentUser(): Promise<User> {
  if (USE_BACKEND) {
    const me = await getMe();
    if (me && (me as any).displayName) return me as unknown as User;
    if (me && (me as any).user) return (me as any).user;
    throw new ApiError('Not authenticated', 401);
  }
  const users = loadUsers();
  const activeId = getActiveUserId();
  return users.find((u) => u.id === activeId) || users[0];
}

export function setCurrentUserId(userId: string): void {
  setActiveUserId(userId);
}

// ============================================================
// CROPS
// ============================================================

export async function getCrops(): Promise<Crop[]> {
  if (USE_BACKEND) {
    const list = await request<Crop[]>('/crops');
    return list.filter((c) => c.isActive);
  }
  await delay(LOCAL_DELAY_MS);
  return loadCrops().filter((c) => c.isActive);
}

// ============================================================
// MARKETS
// ============================================================

export async function getMarkets(): Promise<Market[]> {
  if (USE_BACKEND) {
    const list = await request<Market[]>('/markets');
    return list.filter((m) => m.isActive);
  }
  await delay(LOCAL_DELAY_MS);
  return loadMarkets().filter((m) => m.isActive);
}

// ============================================================
// PRICES
// ============================================================

export async function getPrices(cropId?: string, marketId?: string): Promise<PriceRecord[]> {
  if (USE_BACKEND) {
    const params = new URLSearchParams();
    if (cropId) params.append('cropId', cropId);
    if (marketId) params.append('marketId', marketId);
    params.append('limit', '350');
    return request<PriceRecord[]>(`/prices?${params}`);
  }
  await delay(LOCAL_DELAY_MS);
  let prices = loadPrices();
  if (cropId) prices = prices.filter((p) => p.cropId === cropId);
  if (marketId) prices = prices.filter((p) => p.marketId === marketId);
  return prices;
}

export async function getPriceHistory(cropId: string, marketId: string): Promise<PriceRecord[]> {
  if (USE_BACKEND) {
    return request<PriceRecord[]>(`/prices/history?cropId=${encodeURIComponent(cropId)}&marketId=${encodeURIComponent(marketId)}`);
  }
  await delay(LOCAL_DELAY_MS);
  return loadPrices()
    .filter((p) => p.cropId === cropId && p.marketId === marketId)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// ============================================================
// LISTINGS
// ============================================================

export async function getListings(filters?: ListingFilterParams): Promise<Listing[]> {
  if (USE_BACKEND) {
    const params = new URLSearchParams();
    if (filters?.cropId && filters.cropId !== 'all') params.append('cropId', filters.cropId);
    if (filters?.marketId && filters.marketId !== 'all') params.append('marketId', filters.marketId);
    if (filters?.district && filters.district !== 'all') params.append('district', filters.district);
    if (filters?.status && filters.status !== 'all') params.append('status', filters.status);
    const qs = params.toString() ? `?${params}` : '';
    let list = await request<Listing[]>(`/listings${qs}`);
    // Client-side price / search filters
    if (filters?.minPrice !== undefined && !isNaN(filters.minPrice))
      list = list.filter((l) => l.askingPricePerUnit >= filters.minPrice!);
    if (filters?.maxPrice !== undefined && !isNaN(filters.maxPrice))
      list = list.filter((l) => l.askingPricePerUnit <= filters.maxPrice!);
    if (filters?.searchQuery?.trim()) {
      const q = filters.searchQuery.toLowerCase();
      list = list.filter(
        (l) => l.description?.toLowerCase().includes(q) || l.grade.toLowerCase().includes(q) || l.district.toLowerCase().includes(q)
      );
    }
    return list;
  }
  await delay(LOCAL_DELAY_MS);
  let list = loadListings();
  if (filters) {
    if (filters.cropId && filters.cropId !== 'all') list = list.filter((l) => l.cropId === filters.cropId);
    if (filters.marketId && filters.marketId !== 'all') list = list.filter((l) => l.marketId === filters.marketId);
    if (filters.district && filters.district !== 'all') list = list.filter((l) => l.district.toLowerCase() === filters.district?.toLowerCase());
    if (filters.status && filters.status !== 'all') list = list.filter((l) => l.status === filters.status);
    if (filters.minPrice !== undefined && !isNaN(filters.minPrice)) list = list.filter((l) => l.askingPricePerUnit >= filters.minPrice!);
    if (filters.maxPrice !== undefined && !isNaN(filters.maxPrice)) list = list.filter((l) => l.askingPricePerUnit <= filters.maxPrice!);
    if (filters.searchQuery?.trim()) {
      const q = filters.searchQuery.toLowerCase();
      list = list.filter((l) => l.description?.toLowerCase().includes(q) || l.grade.toLowerCase().includes(q) || l.district.toLowerCase().includes(q));
    }
  }
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getListingById(id: string): Promise<Listing | null> {
  if (USE_BACKEND) {
    return request<Listing>(`/listings/${encodeURIComponent(id)}`);
  }
  await delay(LOCAL_DELAY_MS);
  return loadListings().find((l) => l.id === id) || null;
}

export async function createListing(payload: Omit<Listing, 'id' | 'createdAt' | 'updatedAt'>): Promise<Listing> {
  if (USE_BACKEND) {
    return request<Listing>('/listings', { method: 'POST', body: JSON.stringify(payload) });
  }
  await delay(LOCAL_DELAY_MS);
  const now = new Date().toISOString();
  const newListing: Listing = { ...payload, id: `listing-${Date.now()}`, createdAt: now, updatedAt: now };
  saveListings([newListing, ...loadListings()]);
  return newListing;
}

export async function updateListing(id: string, updates: Partial<Omit<Listing, 'id' | 'createdAt'>>): Promise<Listing> {
  if (USE_BACKEND) {
    return request<Listing>(`/listings/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) });
  }
  await delay(LOCAL_DELAY_MS);
  const list = loadListings();
  const idx = list.findIndex((l) => l.id === id);
  if (idx === -1) throw new ApiError(`Listing ${id} not found`, 404);
  list[idx] = { ...list[idx], ...updates, updatedAt: new Date().toISOString() };
  saveListings(list);
  return list[idx];
}

export async function deleteListing(id: string): Promise<boolean> {
  if (USE_BACKEND) {
    await request<void>(`/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  }
  await delay(LOCAL_DELAY_MS);
  saveListings(loadListings().filter((l) => l.id !== id));
  return true;
}

// ============================================================
// ALERTS
// ============================================================

export async function getAlerts(_userId?: string): Promise<Alert[]> {
  if (USE_BACKEND) {
    if (!getAuthToken()) return [];
    return request<Alert[]>('/alerts');
  }
  await delay(LOCAL_DELAY_MS);
  let list = loadAlerts();
  if (_userId) list = list.filter((a) => a.userId === _userId);
  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createAlert(payload: Omit<Alert, 'id' | 'createdAt' | 'lastEvaluatedPrice' | 'lastTriggeredAt'>): Promise<Alert> {
  if (USE_BACKEND) {
    return request<Alert>('/alerts', { method: 'POST', body: JSON.stringify(payload) });
  }
  await delay(LOCAL_DELAY_MS);
  const now = new Date().toISOString();
  const newAlert: Alert = { ...payload, id: `alert-${Date.now()}`, createdAt: now, lastEvaluatedPrice: null, lastTriggeredAt: null };
  saveAlerts([newAlert, ...loadAlerts()]);
  return newAlert;
}

export async function updateAlert(id: string, updates: Partial<Omit<Alert, 'id' | 'createdAt'>>): Promise<Alert> {
  if (USE_BACKEND) {
    return request<Alert>(`/alerts/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(updates) });
  }
  await delay(LOCAL_DELAY_MS);
  const list = loadAlerts();
  const idx = list.findIndex((a) => a.id === id);
  if (idx === -1) throw new ApiError(`Alert ${id} not found`, 404);
  list[idx] = { ...list[idx], ...updates };
  saveAlerts(list);
  return list[idx];
}

export async function deleteAlert(id: string): Promise<boolean> {
  if (USE_BACKEND) {
    await request<void>(`/alerts/${encodeURIComponent(id)}`, { method: 'DELETE' });
    return true;
  }
  await delay(LOCAL_DELAY_MS);
  saveAlerts(loadAlerts().filter((a) => a.id !== id));
  return true;
}

/**
 * FR-04 evaluation engine.
 * Dedup via lastTriggeredAt: a continuously-met condition notifies once;
 * it only re-notifies after the condition cleared and is met again.
 * In backend mode the evaluation state is persisted per-alert via PATCH.
 */
export async function evaluateAlerts(
  _userId?: string,
  existingAlerts?: Alert[],
  existingPrices?: PriceRecord[]
): Promise<{ alerts: Alert[]; triggeredCount: number }> {
  const alerts = existingAlerts || (await getAlerts());
  const prices = existingPrices || (await getPrices());

  const latestPriceMap = buildLatestPriceMap(prices);
  const now = new Date().toISOString();

  const results = alerts.map((alert) => evaluateAlert(alert, latestPriceMap, now));
  const evaluated = results.map((r) => r.alert);
  const triggeredCount = results.filter((r) => r.newlyTriggered).length;

  if (!USE_BACKEND) {
    saveAlerts(evaluated);
    return { alerts: evaluated, triggeredCount };
  }

  // Persist changed evaluation state (dedup markers) to PostgreSQL.
  await Promise.all(
    results
      .filter((r) => r.changed)
      .map((r) =>
        updateAlert(r.alert.id, {
          lastEvaluatedPrice: r.alert.lastEvaluatedPrice ?? null,
          lastTriggeredAt: r.alert.lastTriggeredAt ?? null,
        }).catch((err) => {
          // Network failures already surface via the global toast in request()
          console.warn('Alert evaluation persistence failed:', err);
          return r.alert;
        })
      )
  );

  return { alerts: evaluated, triggeredCount };
}

// ============================================================
// AI ASSISTANT
// ============================================================

export async function askAI(
  message: string,
  context?: { cropId?: string; marketId?: string; listingId?: string },
  language: 'en' | 'ur' = 'en'
): Promise<string> {
  if (!USE_BACKEND) {
    return 'AI assistant requires the backend to be running. Please configure VITE_API_BASE_URL in your .env file.';
  }
  const result = await request<{ response: string; disclaimer: string }>('/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message, context, language }),
  });
  return result.response;
}

// ============================================================
// CONVERSATIONS (Messaging)
// ============================================================

export interface ConversationSummary {
  id: string;
  user1Id: string;
  user2Id: string;
  listingId: string | null;
  createdAt: string;
  updatedAt: string;
  unreadCount: number;
  messages?: MessageData[];
  user1?: { id: string; displayName: string; role: string };
  user2?: { id: string; displayName: string; role: string };
}

export interface MessageData {
  id: string;
  senderId: string;
  text: string;
  createdAt: string;
  readAt: string | null;
}

export async function getConversations(): Promise<ConversationSummary[]> {
  if (!USE_BACKEND) return [];
  return request<ConversationSummary[]>('/conversations');
}

export async function getConversation(id: string): Promise<ConversationSummary | null> {
  if (!USE_BACKEND) return null;
  try { return await request<ConversationSummary>(`/conversations/${id}`); }
  catch { return null; }
}

export async function createConversation(recipientId: string, listingId?: string, initialMessage?: string): Promise<ConversationSummary> {
  return request<ConversationSummary>('/conversations', {
    method: 'POST',
    body: JSON.stringify({ recipientId, listingId, initialMessage }),
  });
}

export async function sendMessage(conversationId: string, text: string): Promise<MessageData> {
  return request<MessageData>(`/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

export async function markConversationRead(conversationId: string): Promise<void> {
  if (!USE_BACKEND) return;
  await request<void>(`/conversations/${conversationId}/read`, { method: 'PATCH' });
}

// ============================================================
// STOCK & INVENTORY (Farmer-managed; buyers are view-only)
// ============================================================

export async function getStockItems(_userId?: string): Promise<StockItem[]> {
  if (USE_BACKEND) {
    // Backend scopes stock to the authenticated user — no userId query
    return request<StockItem[]>('/stock');
  }
  await delay(LOCAL_DELAY_MS);
  const items = loadStockItems();
  return _userId ? items.filter((s) => s.userId === _userId) : items;
}

export async function createStockItem(
  data: Omit<StockItem, 'id' | 'createdAt' | 'updatedAt'>
): Promise<StockItem> {
  if (USE_BACKEND) {
    return request<StockItem>('/stock', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
  await delay(LOCAL_DELAY_MS);
  const now = new Date().toISOString();
  const newItem: StockItem = {
    ...data,
    id: `stock-${Date.now()}`,
    status: (data.minThreshold && data.quantity <= data.minThreshold) ? 'low_stock' : (data.status || 'in_storage'),
    createdAt: now,
    updatedAt: now,
  };
  const items = loadStockItems();
  saveStockItems([newItem, ...items]);
  return newItem;
}

export async function updateStockItem(
  id: string,
  updates: Partial<Omit<StockItem, 'id' | 'createdAt'>>
): Promise<StockItem> {
  if (USE_BACKEND) {
    return request<StockItem>(`/stock/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  }
  await delay(LOCAL_DELAY_MS);
  const items = loadStockItems();
  const existing = items.find((s) => s.id === id);
  if (!existing) throw new ApiError(`Stock item not found: ${id}`, 404);

  const updatedQty = updates.quantity !== undefined ? updates.quantity : existing.quantity;
  const threshold = updates.minThreshold !== undefined ? updates.minThreshold : existing.minThreshold;
  let status = updates.status || existing.status;
  if (threshold !== undefined && threshold !== null) {
    if (updatedQty <= threshold) status = 'low_stock';
    else if (status === 'low_stock' && updatedQty > threshold) status = 'in_storage';
  }

  const updated: StockItem = {
    ...existing,
    ...updates,
    status,
    updatedAt: new Date().toISOString(),
  };
  saveStockItems(items.map((s) => (s.id === id ? updated : s)));
  return updated;
}

export async function adjustStockQuantity(
  id: string,
  delta: number,
  reason: string,
  notes?: string
): Promise<StockItem> {
  if (USE_BACKEND) {
    return request<StockItem>(`/stock/${id}/adjust`, {
      method: 'POST',
      body: JSON.stringify({ delta, reason, notes }),
    });
  }
  await delay(LOCAL_DELAY_MS);
  const items = loadStockItems();
  const existing = items.find((s) => s.id === id);
  if (!existing) throw new ApiError(`Stock item not found: ${id}`, 404);

  const newQty = Math.max(0, existing.quantity + delta);
  const threshold = existing.minThreshold;
  let newStatus = existing.status;
  if (threshold !== undefined && threshold !== null && newQty <= threshold) {
    newStatus = 'low_stock';
  } else if (existing.status === 'low_stock' && threshold !== undefined && threshold !== null && newQty > threshold) {
    newStatus = 'in_storage';
  } else if (newQty === 0) {
    newStatus = 'dispatched';
  }

  const appendNote = notes || reason ? `[Adjust ${delta > 0 ? '+' : ''}${delta}: ${reason}${notes ? ` - ${notes}` : ''}]` : undefined;
  const finalNotes = appendNote ? (existing.notes ? `${existing.notes}\n${appendNote}` : appendNote) : existing.notes;

  const updated: StockItem = {
    ...existing,
    quantity: newQty,
    status: newStatus,
    notes: finalNotes,
    updatedAt: new Date().toISOString(),
  };
  saveStockItems(items.map((s) => (s.id === id ? updated : s)));
  return updated;
}

export async function deleteStockItem(id: string): Promise<void> {
  if (USE_BACKEND) {
    await request<void>(`/stock/${id}`, { method: 'DELETE' });
    return;
  }
  await delay(LOCAL_DELAY_MS);
  const items = loadStockItems();
  saveStockItems(items.filter((s) => s.id !== id));
}

// ============================================================
// MISC
// ============================================================

export async function resetDatabase(): Promise<void> {
  if (USE_BACKEND) {
    throw new ApiError('Reset Seed is only available in offline demo mode.', 400);
  }
  await delay(LOCAL_DELAY_MS);
  resetAllToSeedData();
}
