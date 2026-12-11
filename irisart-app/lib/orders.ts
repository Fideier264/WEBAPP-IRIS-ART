import { extractStatus } from './invokeEdgeFunction';
import { supabase, supabaseAnonKey } from './supabase';

export type AppOrder = {
  id: string;
  stripeSessionId: string;
  email: string;
  productSku: string;
  productLabel: string;
  templateId: string;
  amountCents: number | null;
  currency: string;
  status: string;
  printFileUrl: string | null;
  merchoneOrderId: string | null;
  createdAt: string;
  hasDigital: boolean;
  /** Server hint: eta_eu | shipped | null */
  deliveryHint?: string | null;
};

export type ListMyOrdersResult =
  | { ok: true; orders: AppOrder[] }
  | { ok: false; error: string };

async function messageFromInvokeError(error: unknown, data: unknown): Promise<string> {
  if (data && typeof data === 'object' && data !== null && 'error' in data) {
    const e = (data as { error?: unknown }).error;
    if (typeof e === 'string' && e.trim()) return e.trim();
  }
  const status = extractStatus(error);
  if (status === 404) return 'Edge Function list-my-orders nicht gefunden. Bitte deployen.';
  const anyErr = error as { message?: string } | null;
  if (typeof anyErr?.message === 'string' && anyErr.message.trim()) return anyErr.message.trim();
  return 'Bestellungen konnten nicht geladen werden.';
}

/**
 * Load orders for the signed-in user (claims guest rows with matching email).
 */
export async function requestListMyOrders(): Promise<ListMyOrdersResult> {
  if (!supabaseAnonKey) {
    return { ok: false, error: 'Missing Supabase anon key.' };
  }

  const { data: sessionData } = await supabase.auth.getSession();
  let token = sessionData.session?.access_token;
  if (!token) {
    const refreshed = await supabase.auth.refreshSession();
    token = refreshed.data.session?.access_token;
  }
  if (!token) {
    return { ok: false, error: 'AUTH_REQUIRED' };
  }

  const invokeOnce = (accessToken: string) =>
    supabase.functions.invoke<{ ok?: boolean; orders?: AppOrder[]; error?: string }>('list-my-orders', {
      body: {},
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: supabaseAnonKey,
      },
    });

  let result = await invokeOnce(token);
  if (result.error && extractStatus(result.error) === 401) {
    const refreshed = await supabase.auth.refreshSession();
    const next = refreshed.data.session?.access_token;
    if (next) result = await invokeOnce(next);
  }

  if (result.error) {
    return { ok: false, error: await messageFromInvokeError(result.error, result.data) };
  }
  if (!result.data?.ok || !Array.isArray(result.data.orders)) {
    return { ok: false, error: result.data?.error ?? 'Bestellungen konnten nicht geladen werden.' };
  }
  return { ok: true, orders: result.data.orders };
}
