import { DEFAULT_INVITATION } from '../data/themes';
import type { WeddingInvitation } from '../types/invitation';

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressString(text: string): Promise<string> {
  const raw = new TextEncoder().encode(text);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('deflate-raw');
      const writer = cs.writable.getWriter();
      void writer.write(raw);
      void writer.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return 'z' + bytesToBase64Url(new Uint8Array(buf));
    } catch {
      // fall back to uncompressed base64url
    }
  }
  return 'u' + bytesToBase64Url(raw);
}

async function decompressString(encoded: string): Promise<string> {
  const mode = encoded.charAt(0);
  const payload = encoded.slice(1);
  const bytes = base64UrlToBytes(payload);
  if (mode === 'z' && typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw');
    const writer = ds.writable.getWriter();
    void writer.write(bytes as unknown as BufferSource);
    void writer.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return new TextDecoder().decode(buf);
  }
  if (mode === 'u') {
    return new TextDecoder().decode(bytes);
  }
  // Legacy fallback
  return new TextDecoder().decode(base64UrlToBytes(encoded));
}

function isLocalDataUrl(url: string | undefined): boolean {
  return Boolean(url && (url.startsWith('data:') || url.startsWith('blob:')));
}

/**
 * Encodes an invitation as a compact, self-contained URL-safe token so ANYONE on ANY phone
 * can open the exact customized wedding invitation directly on GitHub Pages without needing a backend.
 */
export async function encodeInvitationToShareToken(
  inv: WeddingInvitation
): Promise<{ token: string; hadLocalMedia: boolean }> {
  let hadLocalMedia = false;

  const cleanHero = isLocalDataUrl(inv.heroPhoto)
    ? ((hadLocalMedia = true), DEFAULT_INVITATION.heroPhoto)
    : inv.heroPhoto;

  const cleanGallery = inv.gallery.map((g, i) => {
    if (isLocalDataUrl(g.url)) {
      hadLocalMedia = true;
      const fallback = DEFAULT_INVITATION.gallery[i % DEFAULT_INVITATION.gallery.length]?.url || DEFAULT_INVITATION.heroPhoto;
      return { ...g, url: fallback };
    }
    return g;
  });

  const cleanMusic = { ...inv.music };
  if (isLocalDataUrl(cleanMusic.audioUrl)) {
    hadLocalMedia = true;
    cleanMusic.audioUrl = '';
  }

  // Strip unchanged default fields to keep the share link super short & QR-scannable
  const candidate: Record<string, unknown> = {
    ...inv,
    heroPhoto: cleanHero,
    gallery: cleanGallery,
    music: cleanMusic,
    rsvps: [],
  };

  const diff: Record<string, unknown> = {};
  const defRecord = DEFAULT_INVITATION as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(candidate)) {
    if (k === 'createdAt' || k === 'updatedAt' || k === 'guestNames') continue;
    if (JSON.stringify(v) !== JSON.stringify(defRecord[k])) {
      diff[k] = v;
    }
  }
  // Always preserve themeId & couple names so shared invites are unmistakable
  diff.themeId = inv.themeId;
  diff.groomShort = inv.groomShort;
  diff.brideShort = inv.brideShort;
  if (inv.slug) diff.slug = inv.slug;

  const token = await compressString(JSON.stringify(diff));
  return { token, hadLocalMedia };
}

/**
 * Decodes a self-contained `#/s/<token>` share token back into a full WeddingInvitation.
 */
export async function decodeShareTokenToInvitation(token: string): Promise<WeddingInvitation> {
  const json = await decompressString(token);
  const partial = JSON.parse(json) as Partial<WeddingInvitation>;
  const base = import.meta.env.BASE_URL || '/';

  // Normalize default relative image paths cleanly for current host base
  const fixUrl = (url?: string) => {
    if (!url) return `${base}images/hero-couple.jpg`;
    if (url.startsWith('/hy-nhat-wedding-studio/images/') && base === '/') {
      return url.replace('/hy-nhat-wedding-studio/', '/');
    }
    if (url.startsWith('/images/') && base !== '/') {
      return `${base}images/${url.slice('/images/'.length)}`;
    }
    return url;
  };

  const merged: WeddingInvitation = {
    ...DEFAULT_INVITATION,
    ...partial,
    heroPhoto: fixUrl(partial.heroPhoto || DEFAULT_INVITATION.heroPhoto),
    gallery: (partial.gallery || DEFAULT_INVITATION.gallery).map((g) => ({
      ...g,
      url: fixUrl(g.url),
    })),
    animationTiming: {
      ...(DEFAULT_INVITATION.animationTiming || {
        openingSec: 2.0,
        revealSec: 1.8,
        photoSec: 18,
        autoScrollDelaySec: 2.2,
        autoScrollSpeed: 0.65,
      }),
      ...(partial.animationTiming || {}),
    },
    music: {
      ...DEFAULT_INVITATION.music,
      ...(partial.music || {}),
    },
    groomGift: {
      ...DEFAULT_INVITATION.groomGift,
      ...(partial.groomGift || {}),
    },
    brideGift: {
      ...DEFAULT_INVITATION.brideGift,
      ...(partial.brideGift || {}),
    },
  };

  return merged;
}
