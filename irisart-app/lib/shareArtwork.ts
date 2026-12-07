import { Alert, Platform, Share } from 'react-native';

import type { ArtTemplate } from '@/lib/artTemplates';
import * as FileSystem from '@/lib/platformFileSystem';
import { renderArtCompositeToLocalUri } from '@/lib/renderArtComposite';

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

function base64ToBlob(base64: string, mime: string): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function downloadOnWeb(localUri: string, filename: string): Promise<void> {
  let blob: Blob | null = null;

  // Prefer reading our own cache file as base64 (fetch(file://) is unreliable on web).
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
    // Keep object URL briefly so the download can start.
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}

/**
 * Renders the selected motif and opens the system share sheet (save / AirDrop / Files).
 * On web, triggers a JPEG download.
 */
export async function shareArtwork(input: ShareArtworkInput): Promise<void> {
  const uri = await renderArtCompositeToLocalUri({
    textureUri: input.textureUri,
    textureUri2: input.textureUri2,
    textureUri3: input.textureUri3,
    textureUri4: input.textureUri4,
    textureUri5: input.textureUri5,
    textureUris: input.textureUris,
    template: input.template,
    secondaryColorTint: input.secondaryColorTint,
    outputWidth: 1536,
  });

  const filename = `irisart-${input.template.id}.jpg`;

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
      await Sharing.shareAsync(uri, {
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
    url: uri,
    title: input.title ?? 'IrisArt',
    message: Platform.OS === 'android' ? uri : undefined,
  });
}
