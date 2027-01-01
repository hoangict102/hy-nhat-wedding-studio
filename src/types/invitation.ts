export type ThemeId =
  | 'nhat-binh-do'
  | 'song-hy-do'
  | 'vuon-kinh-xanh'
  | 'tem-thu-lua-nang'
  | 'lua-son'
  | 'dong-duong'
  | 'vuon-mo'
  | 'trang-bac'
  | 'hoa-anh-dao'
  | 'vogue-minimal'
  | 'pho-co-film'
  | 'bien-xanh';

export type HeroLayoutStyle =
  | 'nhat-binh-imperial'
  | 'song-hy-crimson'
  | 'glass-garden'
  | 'postage-silk'
  | 'arch-classic'
  | 'indochine-frame'
  | 'magazine-cover'
  | 'cinema-nocturne'
  | 'oval-cameo'
  | 'vogue-poster'
  | 'polaroid-scrapbook'
  | 'coastal-window';

export type PhotoFrameStyle =
  | 'arch'
  | 'oval'
  | 'editorial-rect'
  | 'polaroid'
  | 'postage-stamp'
  | 'full-bleed';

export type PhotoEffectStyle =
  | 'ken-burns'
  | 'shimmer-glow'
  | 'tilt-float'
  | 'curtain-unveil'
  | 'polaroid-sway'
  | 'bloom-reveal';

export type PhotoFilterStyle =
  | 'natural'
  | 'kodak-warm'
  | 'pastel-dream'
  | 'bw-editorial'
  | 'vintage-sepia'
  | 'moody-gold';

export type GalleryLayoutStyle =
  | 'coverflow-3d'
  | 'editorial-masonry'
  | 'polaroid-scatter'
  | 'filmstrip-carousel'
  | 'stack-deck';

export type AtmosphereStyle = 'song-hy' | 'petals' | 'gold-dust' | 'sakura' | 'none';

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
  audioUrl: string;
  duration: number;
  originalDuration: number;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  gain: number;
  normalize: boolean;
  tonePreset: TonePreset;
  loop: boolean;
  autoPlayOnOpen: boolean;
  sourceType: 'uploaded' | 'sample' | 'none';
  sizeBytes?: number;
}

export interface GiftAccount {
  enabled: boolean;
  label: string;
  bankCode: string;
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
  photoFrame: PhotoFrameStyle;
  photoEffect: PhotoEffectStyle;
  photoFilter: PhotoFilterStyle;
  galleryLayout: GalleryLayoutStyle;
  atmosphere: AtmosphereStyle;
  guestSalutation?: string;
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
  eventDate: string;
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
