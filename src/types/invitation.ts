export type ThemeId =
  | 'nhat-binh-do'
  | 'song-hy-do'
  | 'song-phung-hoang-gia'
  | 'hoa-sen-bach-ngoc'
  | 'vu-quy-ao-dai'
  | 'vuon-kinh-xanh'
  | 'tem-thu-lua-nang'
  | 'lua-son'
  | 'dong-duong'
  | 'vuon-mo'
  | 'trang-bac'
  | 'hoa-anh-dao'
  | 'vogue-minimal'
  | 'pho-co-film'
  | 'bien-xanh'
  | 'ngoc-trai-chanel'
  | 'hoa-baby-trang'
  | 'nang-chieu-da-lat'
  | 'cam-tu-cau-xanh'
  | 'ruou-vang-bordeaux'
  | 'voan-cuoi-minimal'
  | 'hoang-hon-phu-quoc'
  | 'dinh-hon-cam-dao'
  | 'khach-san-5-sao'
  | 'vuon-hoa-hong-phap'
  | 'chieu-thu-ha-noi'
  | 'le-duong-nha-tho'
  | 'tiem-tra-kyoto'
  | 'tap-chi-our-love'
  | 'phong-bi-kem-hoa-cuc'
  | 'hong-pastel-marry-me'
  | 'dong-co-fall-in-love'
  | 'bien-xanh-dai-phim'
  | 'trang-bac-khung-vom'
  | 'phong-bi-xanh-reu'
  | 'kem-be-vay-ren';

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

/**
 * 14 high-fashion, refined editorial photo frames (zero tacky clip-art frames!)
 */
export type PhotoFrameStyle =
  | 'full-bleed'
  | 'hairline-arch'
  | 'floating-editorial'
  | 'double-hairline'
  | 'polaroid-minimal'
  | 'soft-fade-vignette'
  | 'oval-atelier'
  | 'split-diptych'
  | 'curved-arch-shadow'
  | 'editorial-offset'
  | 'bottom-caption-bar'
  | 'rounded-capsule'
  | 'ribbon-matte'
  | 'panoramic-cinema';

export type OpeningAnimationStyle =
  | 'split-doors'
  | 'wax-envelope'
  | 'curtain-velvet'
  | 'petal-burst'
  | 'iris-bloom'
  | 'book-flip';

export type ClosingEffectStyle =
  | 'golden-sparks'
  | 'sakura-shower'
  | 'crimson-hearts'
  | 'starlight-glow';

export type PhotoEffectStyle =
  | 'ken-burns'
  | 'shimmer-glow'
  | 'tilt-float'
  | 'curtain-unveil'
  | 'polaroid-sway'
  | 'bloom-reveal';

export type PhotoItemAnimation =
  | 'inherit'
  | 'ken-burns'
  | 'zoom-fade'
  | 'slide-up-reveal'
  | 'curtain-unveil'
  | 'flip-3d'
  | 'polaroid-sway'
  | 'shimmer-glow'
  | 'bloom-reveal';

export type TextAnimationStyle =
  | 'imperial-scroll'
  | 'royal-gold-gleam'
  | 'mist-bloom-text'
  | 'typewriter-ink'
  | 'silk-fade-track'
  | 'artdeco-split'
  | 'breeze-float-text'
  | 'champagne-shimmer-text'
  | 'petal-whisper-text'
  | 'editorial-mask-up'
  | 'analog-flicker-text'
  | 'tide-glide-text';

export type ScrollRevealStyle =
  | 'scroll-unroll'
  | 'imperial-scale-rise'
  | 'glass-drift-up'
  | 'stamp-drop'
  | 'soft-silk-rise'
  | 'architectural-slide'
  | 'botanical-wave'
  | 'cinema-depth-zoom'
  | 'sakura-sway-in'
  | 'swiss-curtain'
  | 'polaroid-toss'
  | 'coastal-ripple';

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
  animation?: PhotoItemAnimation;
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

export interface AnimationTiming {
  openingSec: number;
  revealSec: number;
  photoSec: number;
  autoScrollDelaySec: number;
  autoScrollSpeed: number;
}

export type TypographyFontPair =
  | 'theme-default'
  | 'classic-serif'
  | 'romantic-script'
  | 'modern-editorial'
  | 'royal-vietnam'
  | 'minimal-sans';

export interface TypographySettings {
  fontPair: TypographyFontPair;
  fontScale: number; // 0.85 to 1.30
  titleColor?: string; // optional override for heading/accent color
  bodyColor?: string; // optional override for ink/body color
}

export interface WeddingInvitation {
  slug: string;
  themeId: ThemeId;
  photoFrame: PhotoFrameStyle;
  photoEffect: PhotoEffectStyle;
  photoFilter: PhotoFilterStyle;
  galleryLayout: GalleryLayoutStyle;
  atmosphere: AtmosphereStyle;
  openingAnimation?: OpeningAnimationStyle;
  closingEffect?: ClosingEffectStyle;
  autoScrollOnOpen?: boolean;
  animationTiming?: AnimationTiming;
  typography?: TypographySettings;
  guestSalutation?: string;
  guestNames?: string[];
  cloudSyncUrl?: string;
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
