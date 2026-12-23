import { apiRequest } from '#/lib/api-client';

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
