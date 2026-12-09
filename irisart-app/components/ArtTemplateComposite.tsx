import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, PixelRatio, StyleSheet, Text, View } from 'react-native';

import type { ArtTemplate } from '@/lib/artTemplates';
import { getArtTemplateHoles, getTemplateCanvasBackground } from '@/lib/artTemplates';
import { paintArtComposite } from '@/lib/artCompositeTint.native';
import { persistJpegDataUri, toImageDisplayUri } from '@/lib/artRgba.native';
import { enqueuePaint } from '@/lib/paintQueue';
import { textureIdentity } from '@/lib/shopTextures';
import { stringHash } from '@/lib/stringHash';

type Props = {
  textureUri: string;
  textureUri2?: string;
  textureUri3?: string;
  textureUri4?: string;
  textureUri5?: string;
  textureUris?: string[];
  template: ArtTemplate;
  /** Layout-Breite; Höhe = width / aspectRatio */
  width: number;
  secondaryColorTint?: boolean;
  /** thumb = fast low-res grid cell; preview = selected large view */
  quality?: 'thumb' | 'preview';
};

const memoryCache = new Map<string, string>();

/** Stable per iris file — never use signed-URL token tails (they collide / ignore path). */
function textureCacheKey(uri: string): string {
  const id = textureIdentity(uri);
  return `${stringHash(id)}_${id.replace(/[^a-zA-Z0-9]/g, '').slice(-16)}`;
}

/** Exact cache hit only — soft reuse mixed up multi-iris composites on iOS. */
function lookupCachedUri(cachePrefix: string, quality: 'thumb' | 'preview', pw: number, ph: number): string | null {
  return memoryCache.get(`${cachePrefix}_${pw}x${ph}_${quality}`) ?? null;
}

/**
 * Native preview: same dynamic iris-color tinting as web preview and print export.
 */
export function ArtTemplateComposite({
  textureUri,
  textureUri2,
  textureUri3,
  textureUri4,
  textureUri5,
  textureUris,
  template,
  width,
  secondaryColorTint = true,
  quality = 'preview',
}: Props) {
  const height = width / template.aspectRatio;
  const canvasBg = getTemplateCanvasBackground(template);
  const [displayUri, setDisplayUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);

  const textureKey = useMemo(
    () =>
      [textureUri, textureUri2, textureUri3, textureUri4, textureUri5, ...(textureUris ?? [])]
        .filter(Boolean)
        .map((u) => textureCacheKey(u!))
        .join('_'),
    [textureUri, textureUri2, textureUri3, textureUri4, textureUri5, textureUris]
  );

  useEffect(() => {
    let cancelled = false;
    if (width <= 0) return;

    const dprCap = quality === 'thumb' ? 1 : Math.min(1.5, PixelRatio.get());
    const maxEdge = quality === 'thumb' ? 140 : 480;
    const layoutLong = Math.max(width, height);
    const scale = Math.min(dprCap, maxEdge / Math.max(1, layoutLong));
    const pw = Math.max(1, Math.round(width * scale));
    const ph = Math.max(1, Math.round(height * scale));
    const holes = getArtTemplateHoles(template);
    const holeSig = holes.map((h) => `${h.x},${h.y},${h.w},${h.h}`).join(';');
    const fitKey = `s${template.irisScale ?? 1}_m${template.irisResizeMode ?? 'contain'}_H${stringHash(holeSig)}`;
    const cachePrefix = `${template.id}_${textureKey}_${secondaryColorTint ? '1' : '0'}_${fitKey}`;
    const cacheKey = `${cachePrefix}_${pw}x${ph}_${quality}`;

    const cached = lookupCachedUri(cachePrefix, quality, pw, ph);
    if (cached) {
      memoryCache.set(cacheKey, cached);
      setDisplayUri(cached);
      setBusy(false);
      setFailed(false);
      return;
    }

    const run = async () => {
      setBusy(true);
      setFailed(false);
      try {
        const { dataUri: painted } = await enqueuePaint(
          () =>
            paintArtComposite({
              textureUri,
              textureUri2,
              textureUri3,
              textureUri4,
              textureUri5,
              textureUris,
              template,
              width: pw,
              height: ph,
              secondaryColorTint,
              jpegQuality: quality === 'thumb' ? 78 : 88,
            }),
          quality === 'preview' ? 'high' : 'normal'
        );
        if (cancelled) return;
        const fileUri = await persistJpegDataUri(painted, cacheKey);
        memoryCache.set(cacheKey, fileUri);
        if (!cancelled) {
          setDisplayUri(fileUri);
          setBusy(false);
        }
      } catch (e) {
        console.warn(
          'ArtTemplateComposite preview failed',
          e instanceof Error ? e.message : String(e)
        );
        if (!cancelled) {
          setFailed(true);
          setBusy(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [
    textureUri,
    textureUri2,
    textureUri3,
    textureUri4,
    textureUri5,
    textureUris,
    template,
    template.id,
    textureKey,
    width,
    height,
    secondaryColorTint,
    quality,
  ]);

  return (
    <View style={[styles.root, { width, height, backgroundColor: canvasBg }]}>
      {displayUri ? (
        <Image
          source={{ uri: displayUri }}
          style={{ width, height, borderRadius: quality === 'thumb' ? 10 : 14 }}
          resizeMode="stretch"
          onError={() => {
            setDisplayUri((cur) => {
              if (!cur) return cur;
              if (cur.startsWith('file://')) return cur.slice(7);
              return toImageDisplayUri(cur);
            });
          }}
        />
      ) : null}
      {busy ? (
        <View style={styles.loading}>
          <ActivityIndicator color="#7c5cff" size={quality === 'thumb' ? 'small' : 'large'} />
        </View>
      ) : null}
      {failed && !busy ? (
        <View style={styles.failed}>
          <Text style={styles.failedText}>!</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'relative',
    borderRadius: 14,
    overflow: 'hidden',
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(7,6,12,0.35)',
  },
  failed: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(220,80,80,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  failedText: { color: '#ffb4b4', fontSize: 18, fontWeight: '900' },
});
