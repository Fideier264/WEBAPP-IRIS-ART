import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * In-memory (+ AsyncStorage) shop iris list.
 * Expo Router query params truncate long file:// URIs — multi-eye must not rely on them alone.
 */

const STORAGE_KEY = 'irisart_shop_textures_v1';

let mem: string[] = [];
let hydrated = false;
/** Bumps on every set — hydrate must not clobber a newer in-memory selection. */
let memGeneration = 0;

function clean(uris: Array<string | null | undefined> | null | undefined): string[] {
  if (!Array.isArray(uris)) return [];
  return uris.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 5);
}

export function getShopTextures(): string[] {
  return mem.slice();
}

export function setShopTextures(uris: Array<string | null | undefined>): string[] {
  mem = clean(uris);
  memGeneration += 1;
  hydrated = true; // memory is authoritative until next cold start
  void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(mem)).catch(() => {
    /* ignore */
  });
  return mem.slice();
}

/** Await disk write before navigating (avoids race with hydrate on next screen). */
export async function setShopTexturesAsync(
  uris: Array<string | null | undefined>
): Promise<string[]> {
  const list = setShopTextures(uris);
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  return list;
}

export function clearShopTextures() {
  mem = [];
  memGeneration += 1;
  hydrated = true;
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
  const genBefore = memGeneration;
  const memBefore = mem.slice();
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    // Another setShopTextures won while we awaited — keep memory.
    if (memGeneration !== genBefore) return mem.slice();
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        const fromDisk = clean(parsed);
        // Never shrink / replace a fresher in-memory multi selection.
        if (fromDisk.length >= memBefore.length) {
          mem = fromDisk;
        }
      }
    }
  } catch {
    /* ignore */
  } finally {
    hydrated = true;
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

/** Stable identity for comparing “same iris” across signed URL query changes. */
export function textureIdentity(uri: string): string {
  try {
    const noQuery = uri.split('?')[0] ?? uri;
    // Prefer storage object path segment when present.
    const marker = '/user-irises/';
    const idx = noQuery.indexOf(marker);
    if (idx >= 0) return noQuery.slice(idx + marker.length);
    const parts = noQuery.split('/');
    return parts[parts.length - 1] || noQuery;
  } catch {
    return uri;
  }
}

export function uniqueTextureCount(uris: string[]): number {
  const seen = new Set(uris.map(textureIdentity));
  return seen.size;
}
