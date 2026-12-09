import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * In-memory (+ AsyncStorage) shop iris list.
 * Expo Router query params truncate long file:// URIs — multi-eye must not rely on them alone.
 */

const STORAGE_KEY = 'irisart_shop_textures_v1';

let mem: string[] = [];
let hydrated = false;

function clean(uris: Array<string | null | undefined> | null | undefined): string[] {
  if (!Array.isArray(uris)) return [];
  return uris.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 5);
}

export function getShopTextures(): string[] {
  return mem.slice();
}

export function setShopTextures(uris: Array<string | null | undefined>): string[] {
  mem = clean(uris);
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mem)).catch(() => {
    /* ignore */
  });
  return mem.slice();
}

export function clearShopTextures() {
  mem = [];
  void AsyncStorage.removeItem(STORAGE_KEY).catch(() => {
    /* ignore */
  });
}

/**
 * Prefer session store when route params were truncated (common with long file:// URIs).
 * `expectedCount` comes from eyeCount navigation param when available.
 */
export function mergeShopTextures(routeUris: string[], expectedCount?: number): string[] {
  const fromRoute = clean(routeUris);
  const fromStore = getShopTextures();
  const want =
    typeof expectedCount === 'number' && Number.isFinite(expectedCount) && expectedCount > 0
      ? Math.min(5, Math.floor(expectedCount))
      : undefined;

  if (want != null) {
    if (fromStore.length === want) return fromStore.slice();
    if (fromRoute.length === want) return setShopTextures(fromRoute);
    if (fromStore.length > fromRoute.length) return fromStore.slice();
  }

  if (fromStore.length > fromRoute.length && fromStore.length > 0) return fromStore.slice();
  if (fromRoute.length > 0) return setShopTextures(fromRoute);
  return fromStore.slice();
}

export async function hydrateShopTextures(): Promise<string[]> {
  if (hydrated) return mem.slice();
  hydrated = true;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) mem = clean(parsed);
    }
  } catch {
    /* ignore */
  }
  return mem.slice();
}

export function moveShopTexture(
  index: number,
  direction: -1 | 1,
  list?: Array<string | null | undefined>
): string[] {
  const next = clean(list ?? mem);
  const to = index + direction;
  if (index < 0 || index >= next.length || to < 0 || to >= next.length) return next;
  const tmp = next[index]!;
  next[index] = next[to]!;
  next[to] = tmp;
  return setShopTextures(next);
}
