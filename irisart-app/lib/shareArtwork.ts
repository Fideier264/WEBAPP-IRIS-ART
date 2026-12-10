import { Alert, Platform, Share } from 'react-native';

import type { ArtTemplate } from '@/lib/artTemplates';
import * as FileSystem from '@/lib/platformFileSystem';
import { renderArtCompositeToLocalUri } from '@/lib/renderArtComposite';
import { yieldToUi } from '@/lib/paintQueue';

type ShareArtworkInput = {
  textureUri: string;
  textureUri2?: string;
  textureUri3?: string;
  textureUri4?: string;
  textureUri5?: string;
  textureUris?: string[];
  template: ArtTemplate;
  secondaryColorTint?: boolean;
  /** Dialog / share title */
  title?: string;
};

/** Free digital download — keep lighter than print so TestFlight doesn't hang. */
const FREE_DOWNLOAD_EDGE = 1024;
const DOWNLOAD_TIMEOUT_MS = 55_000;

function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(label)), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

function toShareableUri(uri: string): string {
  if (uri.startsWith('file://') || uri.startsWith('content://') || uri.startsWith('http')) return uri;
  return `file://${uri}`;
}

async function downloadOnWeb(localUri: string, filename: string): Promise<void> {
  let blob: Blob | null = null;

  try {
    const base64 = await FileSystem.readAsStringAsync(localUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    if (base64) blob = base64ToBlob(base64, 'image/jpeg');
  } catch {
    /* try fetch fallback */
  }

  if (!blob) {
    const res = await fetch(localUri);
    blob = await res.blob();
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

/**
 * Download a remote print JPEG and open share / save (Orders digital delivery).
 */
export async function shareRemoteImage(remoteUrl: string, title?: string): Promise<void> {
  if (!remoteUrl.startsWith('https://') && !remoteUrl.startsWith('http://')) {
    throw new Error('Invalid image URL');
  }

  await yieldToUi(32);
  const filename = `irisart-order-${Date.now()}.jpg`;

  if (Platform.OS === 'web') {
    const res = await withTimeout(fetch(remoteUrl), DOWNLOAD_TIMEOUT_MS, 'Download timed out');
    if (!res.ok) throw new Error(`Download failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }
    return;
  }

  const base = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
  const target = `${base}${filename}`;
  const dl = await withTimeout(
    FileSystem.downloadAsync(remoteUrl, target),
    DOWNLOAD_TIMEOUT_MS,
    'Download timed out'
  );
  const shareUri = toShareableUri(dl.uri);

  try {
    const Sharing = await import('expo-sharing');
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(shareUri, {
        mimeType: 'image/jpeg',
        dialogTitle: title ?? 'IrisArt',
        UTI: 'public.jpeg',
      });
      return;
    }
  } catch {
    /* fall through */
  }

  await Share.share({
    url: shareUri,
    title: title ?? 'IrisArt',
    message: Platform.OS === 'android' ? shareUri : undefined,
  });
}

/**
 * Renders the selected motif and opens the system share sheet (save / AirDrop / Files).
 * On web, triggers a JPEG download.
 */
export async function shareArtwork(input: ShareArtworkInput): Promise<void> {
  await yieldToUi(64);

  const uri = await withTimeout(
    renderArtCompositeToLocalUri({
      textureUri: input.textureUri,
      textureUri2: input.textureUri2,
      textureUri3: input.textureUri3,
      textureUri4: input.textureUri4,
      textureUri5: input.textureUri5,
      textureUris: input.textureUris,
      template: input.template,
      secondaryColorTint: input.secondaryColorTint,
      outputWidth: FREE_DOWNLOAD_EDGE,
    }),
    DOWNLOAD_TIMEOUT_MS,
    'Download took too long. Try again or order canvas for high-res print.'
  );

  const filename = `irisart-${input.template.id}.jpg`;
  const shareUri = toShareableUri(uri);

  if (Platform.OS === 'web') {
    try {
      await downloadOnWeb(uri, filename);
      return;
    } catch (e) {
      Alert.alert('Download', e instanceof Error ? e.message : 'Could not download the image in this browser.');
      return;
    }
  }

  try {
    const Sharing = await import('expo-sharing');
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(shareUri, {
        mimeType: 'image/jpeg',
        dialogTitle: input.title ?? 'IrisArt',
        UTI: 'public.jpeg',
      });
      return;
    }
  } catch {
    // fall through
  }

  await Share.share({
    url: shareUri,
    title: input.title ?? 'IrisArt',
    message: Platform.OS === 'android' ? shareUri : undefined,
  });
}
