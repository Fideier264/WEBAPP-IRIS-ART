/**
 * Email the purchased digital artwork (JPEG attachment + download link).
 * Provider: Resend (https://resend.com) — set RESEND_API_KEY + RESEND_FROM_EMAIL.
 */

const RESEND_API = "https://api.resend.com/emails";
/** Resend attachment soft limit; above this we send link-only. */
const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;

export type SendDigitalArtworkEmailInput = {
  to: string;
  firstName?: string;
  printFileUrl: string;
  productLabel?: string;
  orderRef?: string;
};

function resendConfig(): { apiKey: string; from: string } | null {
  const apiKey = Deno.env.get("RESEND_API_KEY")?.trim() ?? "";
  const from =
    Deno.env.get("RESEND_FROM_EMAIL")?.trim() ||
    Deno.env.get("DIGITAL_ARTWORK_FROM_EMAIL")?.trim() ||
    "";
  if (!apiKey || !from) return null;
  return { apiKey, from };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function guessFilename(contentType: string, url: string): string {
  const lower = contentType.toLowerCase();
  if (lower.includes("png")) return "IrisArt-digital.png";
  if (lower.includes("webp")) return "IrisArt-digital.webp";
  if (/\.png(\?|$)/i.test(url)) return "IrisArt-digital.png";
  return "IrisArt-digital.jpg";
}

function buildHtml(opts: {
  firstName: string;
  productLabel: string;
  printFileUrl: string;
  orderRef: string;
  hasAttachment: boolean;
}): string {
  const name = opts.firstName || "du";
  const attachLine = opts.hasAttachment
    ? `<p>Dein digitales Motiv liegt als Datei im Anhang.</p>`
    : `<p>Die Datei war für den E-Mail-Anhang zu groß — bitte lade sie über den Link herunter.</p>`;
  return `<!DOCTYPE html>
<html lang="de">
<body style="font-family:system-ui,-apple-system,sans-serif;line-height:1.5;color:#111;max-width:560px;margin:0 auto;padding:24px;">
  <h1 style="font-size:1.35rem;margin:0 0 12px;">Dein IrisArt digitales Motiv</h1>
  <p>Hallo ${escapeHtml(name)},</p>
  <p>vielen Dank für deinen Kauf${opts.productLabel ? ` (${escapeHtml(opts.productLabel)})` : ""}. Die Leinwand geht in Produktion — hier ist dein digitales Bild in hoher Qualität.</p>
  ${attachLine}
  <p><a href="${escapeAttr(opts.printFileUrl)}" style="display:inline-block;margin:12px 0;padding:12px 18px;background:#111;color:#fff;text-decoration:none;border-radius:8px;">Digitales Bild öffnen</a></p>
  <p style="font-size:0.9rem;color:#555;">Falls der Button nicht funktioniert, diesen Link kopieren:<br/><a href="${escapeAttr(opts.printFileUrl)}">${escapeHtml(opts.printFileUrl)}</a></p>
  ${opts.orderRef ? `<p style="font-size:0.85rem;color:#777;">Referenz: ${escapeHtml(opts.orderRef)}</p>` : ""}
  <p style="margin-top:28px;">Liebe Grüße<br/>IrisArt</p>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/'/g, "&#39;");
}

/**
 * Sends digital artwork email. Returns ok:false with reason if misconfigured or provider error.
 * Does not throw.
 */
export async function sendDigitalArtworkEmail(
  input: SendDigitalArtworkEmailInput,
): Promise<{ ok: true; id?: string; attached: boolean } | { ok: false; error: string }> {
  const cfg = resendConfig();
  if (!cfg) {
    return {
      ok: false,
      error: "RESEND_API_KEY / RESEND_FROM_EMAIL not configured — digital email skipped",
    };
  }

  const to = input.to.trim();
  if (!to || !to.includes("@")) {
    return { ok: false, error: "invalid recipient email" };
  }

  const printFileUrl = input.printFileUrl.trim();
  if (!printFileUrl.startsWith("https://")) {
    return { ok: false, error: "printFileUrl must be https" };
  }

  let attached = false;
  let attachment:
    | { filename: string; content: string; content_type?: string }
    | undefined;

  try {
    const imgResp = await fetch(printFileUrl);
    if (imgResp.ok) {
      const buf = new Uint8Array(await imgResp.arrayBuffer());
      const contentType = imgResp.headers.get("content-type")?.split(";")[0]?.trim() ||
        "image/jpeg";
      if (buf.byteLength > 0 && buf.byteLength <= MAX_ATTACHMENT_BYTES) {
        attachment = {
          filename: guessFilename(contentType, printFileUrl),
          content: bytesToBase64(buf),
          content_type: contentType,
        };
        attached = true;
      } else if (buf.byteLength > MAX_ATTACHMENT_BYTES) {
        console.warn("sendDigitalArtworkEmail: file too large for attachment", {
          bytes: buf.byteLength,
        });
      }
    } else {
      console.warn("sendDigitalArtworkEmail: could not download print file", {
        status: imgResp.status,
      });
    }
  } catch (e) {
    console.warn("sendDigitalArtworkEmail: download failed", e);
  }

  const firstName = String(input.firstName ?? "").trim();
  const productLabel = String(input.productLabel ?? "").trim();
  const orderRef = String(input.orderRef ?? "").trim();
  const subject = productLabel
    ? `Dein IrisArt digitales Motiv — ${productLabel}`
    : "Dein IrisArt digitales Motiv";

  const body: Record<string, unknown> = {
    from: cfg.from,
    to: [to],
    subject,
    html: buildHtml({
      firstName,
      productLabel,
      printFileUrl,
      orderRef,
      hasAttachment: attached,
    }),
  };
  if (attachment) body.attachments = [attachment];

  try {
    const resp = await fetch(RESEND_API, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const raw = await resp.text();
    let parsed: { id?: string; message?: string } = {};
    try {
      parsed = JSON.parse(raw) as { id?: string; message?: string };
    } catch {
      /* ignore */
    }
    if (!resp.ok) {
      console.error("sendDigitalArtworkEmail: Resend error", resp.status, raw.slice(0, 500));
      return {
        ok: false,
        error: parsed.message || `Resend HTTP ${resp.status}`,
      };
    }
    return { ok: true, id: parsed.id, attached };
  } catch (e) {
    console.error("sendDigitalArtworkEmail: network error", e);
    return { ok: false, error: e instanceof Error ? e.message : "network error" };
  }
}
