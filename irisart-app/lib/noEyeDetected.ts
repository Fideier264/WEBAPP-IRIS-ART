/** Thrown when the server rejects a photo that does not show a human eye/iris. */
export class NoEyeDetectedError extends Error {
  readonly code = 'NO_EYE_DETECTED' as const;
  constructor(message = 'NO_EYE_DETECTED') {
    super(message);
    this.name = 'NoEyeDetectedError';
  }
}

export function isNoEyeDetectedError(e: unknown): e is NoEyeDetectedError {
  if (e instanceof NoEyeDetectedError) return true;
  if (e && typeof e === 'object' && (e as { code?: string }).code === 'NO_EYE_DETECTED') return true;
  const msg = e instanceof Error ? e.message : String(e ?? '');
  return msg.includes('NO_EYE_DETECTED');
}

export function throwIfNoEyeDetectedPayload(data: unknown): void {
  if (!data || typeof data !== 'object') return;
  const d = data as { ok?: boolean; error?: string; code?: string };
  if (d.ok === false && (d.code === 'NO_EYE_DETECTED' || d.error === 'NO_EYE_DETECTED' || String(d.error ?? '').includes('NO_EYE_DETECTED'))) {
    throw new NoEyeDetectedError(typeof d.error === 'string' ? d.error : 'NO_EYE_DETECTED');
  }
}
