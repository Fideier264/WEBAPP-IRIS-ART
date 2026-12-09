import type { ImageSourcePropType } from 'react-native';

import type { ArtTemplate } from './artTemplates';
import { getArtTemplateHoles, getTemplateCanvasBackground } from './artTemplates';
import { loadRgba, resolveImageUrl, encodeRgbaToJpegDataUri } from './artRgba.native';
import {
  blitRgbaOver,
  createRgba,
  drawIrisInSlot,
  extractAverageIrisColor,
  tintGrayscaleTemplateDual,
  tintGrayscaleTemplateDualAsync,
  type RgbaImage,
  type RgbColor,
} from './artTintShared';
import { unpackTextureUris } from './textureUris';
import { yieldToUi } from './paintQueue';

export type { RgbColor };

export async function paintArtComposite(opts: {
  textureUri: string;
  textureUri2?: string;
  textureUri3?: string;
  textureUri4?: string;
  textureUri5?: string;
  textureUris?: string[];
  template: ArtTemplate;
  width: number;
  height: number;
  background?: string;
  secondaryColorTint?: boolean;
  /** JPEG quality for dataUri (thumb previews can use ~78). */
  jpegQuality?: number;
  /** When false, skip JPEG encode (checkout print uses rgba directly). */
  encodeJpeg?: boolean;
}): Promise<{ dataUri: string; rgba: RgbaImage; primaryColor: RgbColor | null }> {
  const {
    textureUri,
    textureUri2,
    textureUri3,
    textureUri4,
    textureUri5,
    textureUris: textureUrisOpt,
    template,
    width,
    height,
    background: backgroundOpt,
    secondaryColorTint = true,
    jpegQuality = 90,
    encodeJpeg = true,
  } = opts;

  const background = backgroundOpt ?? getTemplateCanvasBackground(template);
  const holes = getArtTemplateHoles(template);
  const textureUris = unpackTextureUris({
    textureUri,
    textureUri2,
    textureUri3,
    textureUri4,
    textureUri5,
    textureUris: textureUrisOpt,
  });

  // Decode iris large enough to cover the slot without upscaling blur; keep aspect ratio.
  const irisEdge = Math.max(256, Math.min(1280, Math.ceil(Math.max(width, height) * 1.25)));

  // One texture per hole — do NOT repeat the last URI (that caused duplicate irises in Classic multi).
  const irisImages = await Promise.all(
    holes.map((_, i) => {
      const uri = textureUris[i];
      if (!uri) return Promise.resolve(null);
      return loadRgba(uri, irisEdge);
    })
  );

  await yieldToUi(width * height > 700_000 ? 48 : 0);

  const canvas = createRgba(width, height, background);

  const holeCenters = holes.map((h) => ({
    cx: (h.x + h.w / 2) * width,
    cy: (h.y + h.h / 2) * height,
  }));

  for (let i = 0; i < holes.length; i++) {
    const iris = irisImages[i];
    if (!iris) continue;
    const others = holeCenters.filter((_, j) => j !== i && irisImages[j]);
    drawIrisInSlot(canvas, iris, holes[i]!, template, width, height, {
      skipSlotFill: holes.length > 1,
      otherCenters: holes.length > 1 ? others : undefined,
    });
  }

  let primaryColor: RgbColor | null = null;

  if (template.overlayImage) {
    await yieldToUi(width * height > 700_000 ? 48 : 0);
    const overlayUri = await resolveImageUrl(template.overlayImage as string | ImageSourcePropType);
    const overlay = await loadRgba(overlayUri, width, height);

    if (template.tintWithIrisColor) {
      await yieldToUi(24);
      const slots = holes
        .map((hole, i) => {
          const iris = irisImages[i];
          const key = textureUris[i];
          if (!iris || !key) return null;
          return {
            iris,
            hole,
            cacheKey: key,
            color: extractAverageIrisColor(iris, key),
          };
        })
        .filter((s): s is NonNullable<typeof s> => s != null);
      const tinted =
        width * height > 480 * 480
          ? await tintGrayscaleTemplateDualAsync(
              overlay,
              slots,
              width,
              height,
              Boolean(template.multiColorTint),
              secondaryColorTint
            )
          : tintGrayscaleTemplateDual(
              overlay,
              slots,
              width,
              height,
              Boolean(template.multiColorTint),
              secondaryColorTint
            );
      blitRgbaOver(canvas, tinted, 0, 0, width, height);
      primaryColor = slots[0]?.color ?? null;
    } else {
      blitRgbaOver(canvas, overlay, 0, 0, width, height);
    }
  }

  return {
    dataUri: encodeJpeg ? encodeRgbaToJpegDataUri(canvas, jpegQuality) : '',
    rgba: canvas,
    primaryColor,
  };
}
