/** Up to 5 iris textures for classic multi-eye templates. */

export type TextureUriBag = {
  textureUri: string;
  textureUri2?: string;
  textureUri3?: string;
  textureUri4?: string;
  textureUri5?: string;
};

export function unpackTextureUris(input: {
  textureUri?: string | null;
  textureUri2?: string | null;
  textureUri3?: string | null;
  textureUri4?: string | null;
  textureUri5?: string | null;
  textureUris?: Array<string | null | undefined> | null;
}): string[] {
  if (Array.isArray(input.textureUris) && input.textureUris.length > 0) {
    return input.textureUris.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 5);
  }
  return [input.textureUri, input.textureUri2, input.textureUri3, input.textureUri4, input.textureUri5]
    .filter((u): u is string => typeof u === 'string' && u.length > 0)
    .slice(0, 5);
}

export function packTextureUris(uris: string[]): TextureUriBag {
  const list = uris.filter((u) => typeof u === 'string' && u.length > 0).slice(0, 5);
  if (list.length === 0) {
    throw new Error('At least one textureUri required');
  }
  return {
    textureUri: list[0]!,
    ...(list[1] ? { textureUri2: list[1] } : {}),
    ...(list[2] ? { textureUri3: list[2] } : {}),
    ...(list[3] ? { textureUri4: list[3] } : {}),
    ...(list[4] ? { textureUri5: list[4] } : {}),
  };
}

export function textureUrisAsRouteParams(uris: string[]): Record<string, string> {
  const packed = packTextureUris(uris);
  const out: Record<string, string> = { textureUri: packed.textureUri };
  if (packed.textureUri2) out.textureUri2 = packed.textureUri2;
  if (packed.textureUri3) out.textureUri3 = packed.textureUri3;
  if (packed.textureUri4) out.textureUri4 = packed.textureUri4;
  if (packed.textureUri5) out.textureUri5 = packed.textureUri5;
  return out;
}

export function hasEnoughTextures(uris: string[], needed: number): boolean {
  return uris.length >= Math.max(1, needed);
}
