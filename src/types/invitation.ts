export type ThemeId = 'lua-son' | 'dong-duong' | 'vuon-mo' | 'trang-bac';

export type TonePreset = 'original' | 'warm' | 'soft' | 'crystal';

export type AudioQuality = 'mobile' | 'studio';

export interface LoveMilestone {
  id: string;
  date: string;
  title: string;
  story: string;
}

export interface GalleryPhoto {
  id: string;
  url: string;
  caption: string;
}

export interface MusicConfig {
  enabled: boolean;
  title: string;
  artist: string;
  audioUrl: string; // persisted /api/audio/... or blob: URL while editing
  duration: number; // rendered clip duration in seconds
  originalDuration: number;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  gain: number; // 0.2 - 1.8
  normalize: boolean;
  tonePreset: TonePreset;
  loop: boolean;
  autoPlayOnOpen: boolean;
  sourceType: 'uploaded' | 'sample' | 'none';
  sizeBytes?: number;
}

export interface GiftAccount {
  enabled: boolean;
  label: string; // Nhà Trai / Nhà Gái
  bankCode: string; // VCB, TCB, MB, ACB, BIDV, VPB, TPB, ICB
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export interface RsvpEntry {
  id: string;
  guestName: string;
  phone: string;
  status: 'attending' | 'declined' | 'maybe';
  side: 'groom' | 'bride' | 'both';
  guestCount: number;
  note: string;
  createdAt: string;
}

export interface GuestWish {
  id: string;
  author: string;
  relation: string;
  message: string;
  createdAt: string;
}

export interface WeddingInvitation {
  slug: string;
  themeId: ThemeId;
  envelopeEnabled: boolean;
  petalsEnabled: boolean;
  ceremonyType: 'Lễ Thành Hôn' | 'Lễ Vu Quy' | 'Tiệc Báo Hỷ';
  groomName: string;
  groomShort: string;
  groomParents: string;
  groomOrder: string;
  brideName: string;
  brideShort: string;
  brideParents: string;
  brideOrder: string;
  openingQuote: string;
  coupleNote: string;
  eventDate: string; // YYYY-MM-DD
  lunarDate: string;
  ceremonyTime: string;
  banquetTime: string;
  venueName: string;
  venueHall: string;
  venueAddress: string;
  mapUrl: string;
  dressCodeNote: string;
  dressCodeColors: string[];
  heroPhoto: string;
  gallery: GalleryPhoto[];
  story: LoveMilestone[];
  music: MusicConfig;
  giftEnabled: boolean;
  giftTitle: string;
  giftNote: string;
  groomGift: GiftAccount;
  brideGift: GiftAccount;
  rsvpEnabled: boolean;
  guestbookEnabled: boolean;
  rsvps: RsvpEntry[];
  wishes: GuestWish[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SavedInvitationSummary {
  slug: string;
  groomName: string;
  brideName: string;
  eventDate: string;
  themeId: ThemeId;
  updatedAt: string;
  createdAt: string;
  hasCustomAudio: boolean;
  musicTitle: string;
  rsvpCount: number;
  attendingGuests: number;
  wishCount: number;
}
