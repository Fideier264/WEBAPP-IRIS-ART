import { Alert, Platform, Share } from 'react-native';

import type { ArtTemplate } from '@/lib/artTemplates';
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

  if (Platform.OS === 'web') {
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `irisart-${input.template.id}.jpg`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    } catch {
      Alert.alert('Download', 'Could not download the image in this browser.');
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
