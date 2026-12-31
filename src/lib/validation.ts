import { TipCategory } from '../types';

// Exact constants mirrored verbatim from firebase-blueprint.json & firestore.rules
export const OWNER_EMAIL = 'donwinastattiogbe@gmail.com';

export const LIMITS = {
  groupName: { min: 2, max: 80 },
  tagline: { min: 0, max: 180 },
  description: { min: 0, max: 1000 },
  groupLink: { min: 0, max: 500 },
  groupLinkLabel: { min: 0, max: 100 },
  platformName: { min: 0, max: 60 },
  welcomeNote: { min: 0, max: 600 },
  contactLabel: { min: 2, max: 80 },
  phoneNumber: { min: 6, max: 32 },
  contactRole: { min: 0, max: 100 },
  tipTitle: { min: 3, max: 140 },
  tipTradition: { min: 0, max: 100 },
  tipExcerpt: { min: 10, max: 320 },
  tipContent: { min: 20, max: 5000 },
  tipClosingQuote: { min: 0, max: 300 },
  arrayMax: 12,
  arrayItemMax: 400,
  readMinutes: { min: 1, max: 60 },
  sortOrder: { min: 0, max: 1000 },
  editorEmail: { min: 5, max: 120 },
  editorDisplayName: { min: 2, max: 80 },
  editorRoleLabel: { min: 0, max: 60 },
  voiceTitle: { min: 3, max: 120 },
  voiceSpeaker: { min: 0, max: 80 },
  voiceDescription: { min: 0, max: 400 },
  voiceAudioUrl: { min: 8, max: 600 },
  voiceDurationLabel: { min: 0, max: 20 },
} as const;

export const PATTERNS = {
  httpsUrl: /^(https:\/\/[^\s]+)?$/,
  httpsRequired: /^https:\/\/[^\s]+$/,
  phone: /^[+0-9 ()\-\.]+$/,
  email: /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/,
  docId: /^[a-zA-Z0-9_\-]+$/,
} as const;

export const CATEGORY_LABELS: Record<TipCategory, string> = {
  purification: 'Purification',
  protection: 'Protection',
  paix: 'Paix intérieure',
  prosperite: 'Prospérité',
  rituels: 'Prières & Rituels',
  sagesse: 'Sagesse ancienne',
};

export const CATEGORY_ORDER: TipCategory[] = [
  'purification',
  'protection',
  'paix',
  'prosperite',
  'rituels',
  'sagesse',
];

export function emailToKey(email: string): string {
  return email
    .trim()
    .toLowerCase()
    .replace(/@/g, '_at_')
    .replace(/\./g, '_dot_')
    .replace(/\+/g, '_plus_');
}

export function isSafeHttpsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (!PATTERNS.httpsUrl.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function resolvePlayableAudioUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!isSafeHttpsUrl(trimmed)) return '';
  try {
    const u = new URL(trimmed);
    // Google Drive sharing link -> direct media stream
    const driveMatch = u.pathname.match(/\/file\/d\/([^/]+)/);
    if (u.hostname.includes('drive.google.com') && driveMatch?.[1]) {
      return `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
    }
    if (u.hostname.includes('drive.google.com') && u.searchParams.get('id')) {
      return `https://drive.google.com/uc?export=download&id=${u.searchParams.get('id')}`;
    }
    // Dropbox share link -> raw stream
    if (u.hostname.includes('dropbox.com')) {
      u.searchParams.set('raw', '1');
      u.searchParams.delete('dl');
      return u.toString();
    }
    // Vocaroo short link -> direct mp3 stream
    const vocarooMatch = u.pathname.match(/^\/([a-zA-Z0-9]+)$/);
    if (
      (u.hostname === 'voca.ro' || u.hostname === 'vocaroo.com' || u.hostname === 'www.vocaroo.com') &&
      vocarooMatch?.[1]
    ) {
      return `https://media1.vocaroo.com/mp3/${vocarooMatch[1]}`;
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export function extractGoogleDriveFileId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!isSafeHttpsUrl(trimmed)) return null;
  try {
    const u = new URL(trimmed);
    if (!u.hostname.includes('drive.google.com') && !u.hostname.includes('docs.google.com')) {
      return null;
    }
    const pathMatch = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_\-]+)/);
    if (pathMatch?.[1]) return pathMatch[1];
    const openMatch = u.pathname.match(/\/d\/([a-zA-Z0-9_\-]+)/);
    if (openMatch?.[1]) return openMatch[1];
    const idParam = u.searchParams.get('id');
    if (idParam && /^[a-zA-Z0-9_\-]+$/.test(idParam)) return idParam;
    return null;
  } catch {
    return null;
  }
}

export function getGoogleDrivePreviewUrl(rawUrl: string): string | null {
  const fileId = extractGoogleDriveFileId(rawUrl);
  return fileId ? `https://drive.google.com/file/d/${fileId}/preview` : null;
}

export function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${String(rem).padStart(2, '0')}`;
}

export function toTelHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function toWhatsappHref(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : 'https://wa.me/';
}

export function clampText(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function sanitizeList(raw: string): string[] {
  return raw
    .split('\n')
    .map((line) => line.trim().slice(0, LIMITS.arrayItemMax))
    .filter(Boolean)
    .slice(0, LIMITS.arrayMax);
}

export function slugifyId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${rand}`.replace(/[^a-zA-Z0-9_\-]/g, '').slice(0, 64);
}

export function formatShortDate(date?: Date | null): string {
  if (!date) return '';
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}
