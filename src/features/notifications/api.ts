import { apiRequest } from '#/lib/api-client';

const BASE = '/api/v1/notifications';

export const UNSUBSCRIBE_PATH = '/api/v1/notifications/unsubscribe';

export interface UnsubscribeResponse {
  category: string; // e.g. 'trading'
}

export function unsubscribe(token: string): Promise<UnsubscribeResponse> {
  return apiRequest<UnsubscribeResponse>(
    `${UNSUBSCRIBE_PATH}?token=${encodeURIComponent(token)}`,
    { method: 'POST' },
  );
}

/** One notification exactly as the api-gateway sends it. */
export interface AppNotification {
  id: string;
  type: string; // e.g. 'trade.sold'
  category: string; // e.g. 'trading'
  title: string;
  body: string;
  actionUrl?: string; // e.g. '/trades/123'
  data: Record<string, unknown>;
  occurredAt: string;
  readAt?: string; // missing while unread
}

export interface NotificationPage {
  notifications: Array<AppNotification>;
  nextCursor?: string; // missing on the last page
}

export interface UnreadCountResponse {
  unreadCount: number;
}

export interface ListParams {
  limit?: number;
  cursor?: string;
  unreadOnly?: boolean;
  category?: string;
}

export function listNotifications({
  limit = 20,
  cursor,
  unreadOnly,
  category,
}: ListParams): Promise<NotificationPage> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (cursor) query.set('cursor', cursor);
  if (unreadOnly) query.set('unreadOnly', 'true');
  if (category) query.set('category', category);

  return apiRequest<NotificationPage>(`${BASE}?${query.toString()}`);
}

export function getUnreadCount(): Promise<UnreadCountResponse> {
  return apiRequest<UnreadCountResponse>(`${BASE}/unread-count`);
}

export function markAsRead(
  notificationIds: Array<string>,
): Promise<UnreadCountResponse> {
  return apiRequest<UnreadCountResponse>(`${BASE}/read`, {
    method: 'POST',
    body: JSON.stringify({ notificationIds }),
  });
}

export function markAllAsRead(upTo: string): Promise<UnreadCountResponse> {
  return apiRequest<UnreadCountResponse>(`${BASE}/read-all`, {
    method: 'POST',
    body: JSON.stringify({ upTo }),
  });
}

export function archiveNotification(id: string): Promise<void> {
  return apiRequest<void>(`${BASE}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

const CATEGORY_LABELS: Record<string, string> = {
  trading: 'trading',
  device_alerts: 'device alert',
  market_alerts: 'market alert',
  product_news: 'product news',
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category.replaceAll('_', ' ');
}

export function categoryFromToken(token: string): string | undefined {
  try {
    const [payload = ''] = token.split('.'); // 'eyJjIjoidHJhZGluZyJ9.sig' -> 'eyJjIjoidHJhZGluZyJ9'
    const base64 = payload.replaceAll('-', '+').replaceAll('_', '/');
    const { c } = JSON.parse(atob(base64)) as { c?: unknown };
    return typeof c === 'string' && c in CATEGORY_LABELS ? c : undefined;
  } catch {
    return undefined;
  }
}
