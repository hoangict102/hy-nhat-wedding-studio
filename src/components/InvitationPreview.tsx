import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Copy,
  Disc3,
  ExternalLink,
  Heart,
  MapPin,
  MessageCircleHeart,
  Music,
  Pause,
  Play,
  Send,
  Sparkles,
  Square,
  VolumeX,
  X,
} from 'lucide-react';
import { encodeWavBuffer } from '../audio/audioEngine';
import { synthesizeSampleMelody } from '../audio/sampleMelodies';
import {
  FONT_PAIR_OPTIONS,
  normalizeAnimationTiming,
  normalizePhotoFrame,
  normalizeTypography,
  WEDDING_THEMES,
} from '../data/themes';
import type { GuestWish, WeddingInvitation } from '../types/invitation';
import { formatVietnameseDate } from '../utils/imageUtils';
import { buildVietQrPayload, generateQrDataUrl } from '../utils/qrUtils';
import {
  AuspiciousCloudSvg,
  BlossomBranchSvg,
  BotanicalSprigSvg,
  FoldingFanSvg,
  LatticeCorners,
  MonogramSeal,
  RedLanternSvg,
  WeddingMonthCalendar,
} from './HeritageOrnaments';
import { ClosingFinale } from './ClosingFinale';
import { OpeningCeremony } from './OpeningCeremony';
import { PhotoGallerySection } from './PhotoGallerySection';

export type PreviewFocusSection =
  | 'hero'
  | 'opening'
  | 'family'
  | 'event'
  | 'story'
  | 'gallery'
  | 'gift'
  | 'rsvp'
  | 'closing';

interface InvitationPreviewProps {
  invitation: WeddingInvitation;
  isPublicView?: boolean;
  startSealed?: boolean;
  onAddWish?: (wish: { author: string; relation: string; message: string }) => Promise<void>;
  onSubmitRsvp?: (rsvp: {
    guestName: string;
    phone: string;
    status: 'attending' | 'declined' | 'maybe';
    side: 'groom' | 'bride' | 'both';
    guestCount: number;
    note: string;
  }) => Promise<void>;
  envelopeTriggerKey?: number;
  replayTriggerKey?: number;
  focusRequest?: { section: PreviewFocusSection; nonce: number } | null;
}

export const InvitationPreview: React.FC<InvitationPreviewProps> = ({
  invitation,
  isPublicView = false,
  startSealed = false,
  onAddWish,
  onSubmitRsvp,
  envelopeTriggerKey = 0,
  replayTriggerKey = 0,
  focusRequest = null,
}) => {
  const theme = WEDDING_THEMES[invitation.themeId] || WEDDING_THEMES['nhat-binh-do'];
  const dateInfo = useMemo(() => formatVietnameseDate(invitation.eventDate), [invitation.eventDate]);
  const timing = useMemo(
    () => normalizeAnimationTiming(invitation.animationTiming),
    [invitation.animationTiming]
  );

  const photoFrame = normalizePhotoFrame(invitation.photoFrame, theme.defaultFrame);
  const photoEffect = invitation.photoEffect || theme.defaultPhotoEffect;
  const photoFilter = invitation.photoFilter || theme.defaultPhotoFilter;
  const galleryLayout = invitation.galleryLayout || theme.defaultGalleryLayout;
  const openingAnimation = invitation.openingAnimation || theme.defaultOpening;
  const closingEffect = invitation.closingEffect || theme.defaultClosing;
  const autoScrollEnabled = invitation.autoScrollOnOpen !== false;
  const atmosphere =
    invitation.atmosphere || (invitation.petalsEnabled ? theme.defaultAtmosphere : 'none');

  const guestLabel = useMemo(() => {
    try {
      const searchGuest = new URLSearchParams(window.location.search).get('guest');
      if (searchGuest && searchGuest.trim()) return searchGuest.trim();
      const hashQIdx = window.location.hash.indexOf('?');
      if (hashQIdx !== -1) {
        const hashGuest = new URLSearchParams(window.location.hash.slice(hashQIdx + 1)).get(
          'guest'
        );
        if (hashGuest && hashGuest.trim()) return hashGuest.trim();
      }
    } catch {
      // ignore
    }
    return invitation.guestSalutation?.trim() || 'Quý Khách & Gia Đình';
  }, [invitation.guestSalutation]);

  const isHeritageTheme =
    theme.id === 'nhat-binh-do' ||
    theme.id === 'song-hy-do' ||
    theme.id === 'song-phung-hoang-gia' ||
    theme.id === 'vu-quy-ao-dai' ||
    theme.id === 'lua-son';

  const canvasRootRef = useRef<HTMLDivElement | null>(null);
  const autoScrollTimerRef = useRef<number | null>(null);
  const [isSealed, setIsSealed] = useState(startSealed && invitation.envelopeEnabled);
  const [isOpening, setIsOpening] = useState(false);
  const [autoScrolling, setAutoScrolling] = useState(false);
  const [localReplayCount, setLocalReplayCount] = useState(0);

  // Interactive 3D tilt state
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  // Audio playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [fallbackAudioUrl, setFallbackAudioUrl] = useState<string>('');
  const [isPlayingMusic, setIsPlayingMusic] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);

  // Lightbox & Gift Modal
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; caption: string } | null>(null);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [groomQr, setGroomQr] = useState('');
  const [brideQr, setBrideQr] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  // Countdown
  const [countdown, setCountdown] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    past: false,
  });

  // RSVP form
  const [rsvpName, setRsvpName] = useState('');
  const [rsvpPhone, setRsvpPhone] = useState('');
  const [rsvpStatus, setRsvpStatus] = useState<'attending' | 'declined' | 'maybe'>('attending');
  const [rsvpSide, setRsvpSide] = useState<'groom' | 'bride' | 'both'>('both');
  const [rsvpCount, setRsvpCount] = useState(2);
  const [rsvpNote, setRsvpNote] = useState('');
  const [rsvpSubmitted, setRsvpSubmitted] = useState(false);
  const [rsvpBusy, setRsvpBusy] = useState(false);

  // Wish form
  const [wishAuthor, setWishAuthor] = useState('');
  const [wishRelation, setWishRelation] = useState('');
  const [wishMessage, setWishMessage] = useState('');
  const [wishBusy, setWishBusy] = useState(false);
  const [wishSent, setWishSent] = useState(false);

  // Escape key closes QR Gift Modal or Lightbox cleanly
  useEffect(() => {
    if (!showGiftModal && !lightboxPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowGiftModal(false);
        setLightboxPhoto(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGiftModal, lightboxPhoto]);

  // Clean up audio & timers on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) audioRef.current.pause();
      if (autoScrollTimerRef.current) window.clearTimeout(autoScrollTimerRef.current);
    };
  }, []);

  // Re-trigger opening ceremony when clicking "Thử mở thiệp"
  useEffect(() => {
    if (envelopeTriggerKey > 0) {
      if (autoScrollTimerRef.current) window.clearTimeout(autoScrollTimerRef.current);
      setIsSealed(true);
      setIsOpening(false);
      setAutoScrolling(false);
      setShowGiftModal(false);
      setLightboxPhoto(null);
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlayingMusic(false);
      }
    }
  }, [envelopeTriggerKey]);

  // Live Edit-to-Preview Sync: calmly scrolls & reveals the target section ONLY when needed
  useEffect(() => {
    if (!focusRequest || isPublicView) return;
    const { section } = focusRequest;
    const rootEl = canvasRootRef.current;
    if (!rootEl) return;

    if (autoScrollTimerRef.current) window.clearTimeout(autoScrollTimerRef.current);
    setAutoScrolling(false);

    const vp = rootEl.closest('.preview-viewport-scroll') as HTMLElement | null;

    if (section === 'opening') {
      setIsSealed(true);
      setIsOpening(false);
      if (vp && vp.scrollTop > 8) vp.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // Ensure invitation is unsealed so the edited section is immediately visible
    setIsSealed((prev) => (prev ? false : prev));
    setIsOpening(false);

    let clearTimer: number | null = null;
    let settleTimer: number | null = null;
    const revealTarget = (target: HTMLElement) => {
      if (target.hasAttribute('data-scroll-reveal') || target.hasAttribute('data-text-reveal')) {
        target.setAttribute('data-revealed', 'true');
      }
      target
        .querySelectorAll<HTMLElement>('[data-scroll-reveal], [data-text-reveal]')
        .forEach((child) => child.setAttribute('data-revealed', 'true'));
    };

    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (!vp || !canvasRootRef.current) return;
        if (section === 'hero') {
          if (vp.scrollTop > 24) {
            vp.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        const target = canvasRootRef.current.querySelector(
          `[data-preview-section="${section}"]`
        ) as HTMLElement | null;
        if (!target) return;

        revealTarget(target);

        const vpRect = vp.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const isAlreadyVisible =
          targetRect.top >= vpRect.top - 16 && targetRect.top <= vpRect.top + vpRect.height * 0.48;

        if (!isAlreadyVisible) {
          const nextTop = Math.max(0, targetRect.top - vpRect.top + vp.scrollTop - 10);
          if (Math.abs(nextTop - vp.scrollTop) > 18) {
            vp.scrollTo({ top: nextTop, behavior: 'smooth' });
          }
        }

        target.classList.remove('is-preview-focused');
        target.classList.add('is-preview-focused');
        settleTimer = window.setTimeout(() => revealTarget(target), 140);
        clearTimer = window.setTimeout(() => {
          target.classList.remove('is-preview-focused');
        }, 1250);
      });
    });

    return () => {
      cancelAnimationFrame(raf1);
      if (settleTimer) window.clearTimeout(settleTimer);
      if (clearTimer) window.clearTimeout(clearTimer);
    };
  }, [focusRequest, isPublicView]);

  // Scroll-Triggered Reveal Engine: resets ONLY on theme/layout/replay/seal changes (never on typing or list edits!)
  useEffect(() => {
    const rootEl = canvasRootRef.current;
    if (!rootEl || isSealed) return;

    const targets = Array.from(
      rootEl.querySelectorAll<HTMLElement>('[data-scroll-reveal], [data-text-reveal]')
    );
    if (targets.length === 0) return;

    targets.forEach((el) => el.removeAttribute('data-revealed'));

    const scrollParent = isPublicView
      ? null
      : (rootEl.closest('.preview-viewport-scroll') as HTMLElement | null);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-revealed', 'true');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        root: scrollParent,
        rootMargin: '0px 0px -12% 0px',
        threshold: 0.1,
      }
    );

    const rafId = requestAnimationFrame(() => {
      targets.forEach((el) => observer.observe(el));
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [
    theme.id,
    isSealed,
    isPublicView,
    galleryLayout,
    replayTriggerKey,
    localReplayCount,
  ]);

  // Incremental Reveal Observer: when adding new gallery photos or story milestones, reveal ONLY the newly added nodes
  useEffect(() => {
    const rootEl = canvasRootRef.current;
    if (!rootEl || isSealed) return;

    const pending = Array.from(
      rootEl.querySelectorAll<HTMLElement>(
        '[data-scroll-reveal]:not([data-revealed="true"]), [data-text-reveal]:not([data-revealed="true"])'
      )
    );
    if (pending.length === 0) return;

    const scrollParent = isPublicView
      ? null
      : (rootEl.closest('.preview-viewport-scroll') as HTMLElement | null);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-revealed', 'true');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        root: scrollParent,
        rootMargin: '0px 0px -8% 0px',
        threshold: 0.08,
      }
    );

    const rafId = requestAnimationFrame(() => {
      pending.forEach((el) => observer.observe(el));
    });

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [invitation.gallery.length, invitation.story.length, invitation.wishes.length, isSealed, isPublicView]);

  // Gentle cinematic auto-scroll (starts automatically after opening, pauses immediately on manual touch/wheel!)
  useEffect(() => {
    if (!autoScrolling || isSealed || showGiftModal || Boolean(lightboxPhoto)) return;
    let rafId = 0;
    const scrollTarget: HTMLElement | Window = isPublicView
      ? window
      : (canvasRootRef.current?.closest('.preview-viewport-scroll') as HTMLElement | null) ||
        window;

    let acc = 0;
    const step = () => {
      acc += timing.autoScrollSpeed;
      const move = Math.floor(acc);
      if (move >= 1) {
        acc -= move;
        if (scrollTarget === window) {
          const maxY = document.documentElement.scrollHeight - window.innerHeight;
          if (window.scrollY >= maxY - 2) {
            setAutoScrolling(false);
            return;
          }
          window.scrollBy(0, move);
        } else {
          const el = scrollTarget as HTMLElement;
          if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
            setAutoScrolling(false);
            return;
          }
          el.scrollTop += move;
        }
      }
      rafId = requestAnimationFrame(step);
    };

    const stopOnManualScroll = () => setAutoScrolling(false);
    window.addEventListener('wheel', stopOnManualScroll, { passive: true });
    window.addEventListener('touchstart', stopOnManualScroll, { passive: true });
    window.addEventListener('pointerdown', stopOnManualScroll, { passive: true });
    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('wheel', stopOnManualScroll);
      window.removeEventListener('touchstart', stopOnManualScroll);
      window.removeEventListener('pointerdown', stopOnManualScroll);
    };
  }, [autoScrolling, isSealed, isPublicView, showGiftModal, lightboxPhoto, timing.autoScrollSpeed]);

  // Countdown timer tick
  useEffect(() => {
    const updateCountdown = () => {
      const target = new Date(
        `${invitation.eventDate || '2027-05-16'}T${invitation.ceremonyTime || '10:30'}:00`
      );
      const diff = target.getTime() - Date.now();
      if (Number.isNaN(diff) || diff <= 0) {
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, past: true });
        return;
      }
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / (1000 * 60)) % 60);
      const seconds = Math.floor((diff / 1000) % 60);
      setCountdown({ days, hours, minutes, seconds, past: false });
    };
    updateCountdown();
    const id = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(id);
  }, [invitation.eventDate, invitation.ceremonyTime]);

  // Generate QR codes when Gift modal opens
  useEffect(() => {
    if (!showGiftModal) return;
    let active = true;
    const build = async () => {
      const qrColor =
        theme.id === 'trang-bac' || theme.id === 'song-hy-do' ? '#1E1A18' : theme.vars.accent;
      if (invitation.groomGift.enabled && invitation.groomGift.accountNumber) {
        const qr = await generateQrDataUrl(
          buildVietQrPayload(
            invitation.groomGift.bankName,
            invitation.groomGift.accountNumber,
            invitation.groomGift.accountHolder
          ),
          qrColor
        );
        if (active) setGroomQr(qr);
      }
      if (invitation.brideGift.enabled && invitation.brideGift.accountNumber) {
        const qr = await generateQrDataUrl(
          buildVietQrPayload(
            invitation.brideGift.bankName,
            invitation.brideGift.accountNumber,
            invitation.brideGift.accountHolder
          ),
          qrColor
        );
        if (active) setBrideQr(qr);
      }
    };
    void build();
    return () => {
      active = false;
    };
  }, [showGiftModal, invitation.groomGift, invitation.brideGift, theme.id, theme.vars.accent]);

  const ensurePlayableUrl = async (): Promise<string> => {
    if (invitation.music.audioUrl) return invitation.music.audioUrl;
    if (fallbackAudioUrl) return fallbackAudioUrl;
    setAudioLoading(true);
    try {
      const buf = await synthesizeSampleMelody('piano-sunrise');
      const wav = encodeWavBuffer(buf);
      const url = URL.createObjectURL(new Blob([wav], { type: 'audio/wav' }));
      setFallbackAudioUrl(url);
      return url;
    } finally {
      setAudioLoading(false);
    }
  };

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (
      invitation.music.audioUrl &&
      el.src !== new URL(invitation.music.audioUrl, window.location.origin).href
    ) {
      const wasPlaying = !el.paused;
      el.src = invitation.music.audioUrl;
      el.loop = invitation.music.loop;
      if (wasPlaying) {
        void el.play().catch(() => setIsPlayingMusic(false));
      }
    }
  }, [invitation.music.audioUrl, invitation.music.loop]);

  const toggleMusic = async () => {
    if (!invitation.music.enabled) return;
    const el = audioRef.current;
    if (!el) return;

    if (!el.paused) {
      el.pause();
      setIsPlayingMusic(false);
      return;
    }

    try {
      const url = await ensurePlayableUrl();
      if (!el.src || el.src === window.location.href) {
        el.src = url;
      }
      el.loop = invitation.music.loop;
      await el.play();
      setIsPlayingMusic(true);
    } catch {
      setIsPlayingMusic(false);
    }
  };

  const handleOpenEnvelope = async () => {
    setIsOpening(true);
    if (invitation.music.enabled && invitation.music.autoPlayOnOpen) {
      try {
        const el = audioRef.current;
        const url = await ensurePlayableUrl();
        if (el) {
          el.src = url;
          el.loop = invitation.music.loop;
          await el.play();
          setIsPlayingMusic(true);
        }
      } catch {
        // autoplay may be restricted
      }
    }
    window.setTimeout(() => {
      setIsSealed(false);
      setIsOpening(false);
      // Automatically start smooth scrolling after hero entrance finishes (manual swipe pauses it anytime!)
      if (autoScrollEnabled) {
        if (autoScrollTimerRef.current) window.clearTimeout(autoScrollTimerRef.current);
        autoScrollTimerRef.current = window.setTimeout(() => {
          setAutoScrolling(true);
        }, Math.round(timing.autoScrollDelaySec * 1000));
      }
    }, Math.round(timing.openingSec * 1000));
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 1800);
    } catch {
      // ignore
    }
  };

  const handleRsvpFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rsvpName.trim()) return;
    setRsvpBusy(true);
    try {
      if (onSubmitRsvp) {
        await onSubmitRsvp({
          guestName: rsvpName.trim(),
          phone: rsvpPhone.trim(),
          status: rsvpStatus,
          side: rsvpSide,
          guestCount: rsvpCount,
          note: rsvpNote.trim(),
        });
      }
      setRsvpSubmitted(true);
    } finally {
      setRsvpBusy(false);
    }
  };

  const handleWishFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wishAuthor.trim() || !wishMessage.trim()) return;
    setWishBusy(true);
    try {
      if (onAddWish) {
        await onAddWish({
          author: wishAuthor.trim(),
          relation: wishRelation.trim() || 'Khách mời',
          message: wishMessage.trim(),
        });
      }
      setWishAuthor('');
      setWishRelation('');
      setWishMessage('');
      setWishSent(true);
      window.setTimeout(() => setWishSent(false), 3000);
    } finally {
      setWishBusy(false);
    }
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (photoEffect !== 'tilt-float') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const py = (e.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    setTilt({ rx: Number((-py * 10).toFixed(2)), ry: Number((px * 10).toFixed(2)) });
  };

  const handleHeroPointerLeave = () => {
    if (tilt.rx !== 0 || tilt.ry !== 0) setTilt({ rx: 0, ry: 0 });
  };

  const handleScrollToTop = () => {
    setAutoScrolling(false);
    if (isPublicView) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const vp = canvasRootRef.current?.closest('.preview-viewport-scroll');
      if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const initials = `${(invitation.groomShort || 'Q').trim().charAt(0).toUpperCase()} & ${(invitation.brideShort || 'V').trim().charAt(0).toUpperCase()}`;
  const heroSrc = invitation.heroPhoto || `${import.meta.env.BASE_URL}images/hero-couple.jpg`;
  const animKey = `${theme.id}-${replayTriggerKey}-${localReplayCount}`;

  const typo = normalizeTypography(invitation.typography);
  const selectedFontPair =
    FONT_PAIR_OPTIONS.find((f) => f.id === typo.fontPair) || FONT_PAIR_OPTIONS[0];
  const resolvedDisplayFont = selectedFontPair.display || theme.fonts.display;
  const resolvedScriptFont = selectedFontPair.script || theme.fonts.script;
  const resolvedBodyFont = selectedFontPair.body || theme.fonts.body;

  const themeStyle = {
    '--inv-bg': theme.vars.bg,
    '--inv-surface': theme.vars.surface,
    '--inv-surface-alt': theme.vars.surfaceAlt,
    '--inv-ink': typo.bodyColor || theme.vars.ink,
    '--inv-muted': theme.vars.muted,
    '--inv-accent': typo.titleColor || theme.vars.accent,
    '--inv-accent-soft': theme.vars.accentSoft,
    '--inv-gold': theme.vars.gold,
    '--inv-border': theme.vars.border,
    '--inv-env-bg': theme.vars.envelopeBg,
    '--inv-env-flap': theme.vars.envelopeFlap,
    '--inv-env-text': theme.vars.envelopeText,
    '--inv-seal': theme.vars.sealBg,
    '--font-display': resolvedDisplayFont,
    '--font-script': resolvedScriptFont,
    '--font-ui': resolvedBodyFont,
    '--typo-scale': typo.fontScale.toFixed(2),
    '--anim-open-dur': `${timing.openingSec.toFixed(2)}s`,
    '--anim-open-flap-dur': `${Math.max(0.55, timing.openingSec * 0.72).toFixed(2)}s`,
    '--anim-reveal-dur': `${timing.revealSec.toFixed(2)}s`,
    '--anim-hero-delay-1': `${(timing.revealSec * 0.22).toFixed(2)}s`,
    '--anim-hero-delay-2': `${(timing.revealSec * 0.48).toFixed(2)}s`,
    '--anim-hero-delay-3': `${(timing.revealSec * 0.72).toFixed(2)}s`,
    '--anim-photo-dur': `${timing.photoSec.toFixed(1)}s`,
    '--anim-closing-dur': `${Math.max(2.4, timing.revealSec * 2.2).toFixed(2)}s`,
    ...(Math.abs(typo.fontScale - 1) > 0.01 ? { zoom: typo.fontScale } : {}),
  } as React.CSSProperties;

  const renderHeroPhotoElement = () => (
    <div
      key={`${animKey}-${photoFrame}-${photoEffect}-${photoFilter}`}
      className={`hero-photo-shell frame-${photoFrame} fx-${photoEffect} hero-photo-enter`}
      onPointerMove={handleHeroPointerMove}
      onPointerLeave={handleHeroPointerLeave}
      style={
        photoEffect === 'tilt-float'
          ? {
              transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            }
          : undefined
      }
      onClick={() =>
        setLightboxPhoto({
          url: heroSrc,
          caption: `${invitation.groomName} & ${invitation.brideName}`,
        })
      }
    >
      {photoFrame === 'split-diptych' && (
        <div className="diptych-side-rail mono" aria-hidden="true">
          <span>
            {dateInfo.day}.{dateInfo.month}.{dateInfo.year}
          </span>
          <i />
          <span>{initials}</span>
        </div>
      )}

      <div className="hero-photo-inner photo-stage-box">
        <img
          src={heroSrc}
          alt={`${invitation.groomName} và ${invitation.brideName}`}
          className={`hero-photo-img flt-${photoFilter}`}
        />
        <span className="photo-fx-sheen" aria-hidden="true" />
        {photoEffect === 'polaroid-sway' && <span className="film-grain-overlay" aria-hidden="true" />}
      </div>

      {photoFrame === 'polaroid-minimal' && (
        <div className="hero-polaroid-caption">
          <span>
            {invitation.groomShort} &amp; {invitation.brideShort}
          </span>
          <small className="mono">
            {dateInfo.day}.{dateInfo.month}.{dateInfo.year}
          </small>
        </div>
      )}

      {photoFrame === 'bottom-caption-bar' && (
        <div className="hero-editorial-bar mono">
          <span>{initials}</span>
          <span className="hero-editorial-bar-mid">{invitation.ceremonyType.toUpperCase()}</span>
          <span>{dateInfo.year}</span>
        </div>
      )}
    </div>
  );

  const renderHeroHeader = () => {
    // 1. NHẬT BÌNH ĐỎ — IMPERIAL HERITAGE
    if (theme.heroLayout === 'nhat-binh-imperial') {
      return (
        <header key={animKey} className="inv-hero hero-layout-nhat-binh">
          <BlossomBranchSvg className="nb-blossom-tl" />
          <RedLanternSvg className="nb-lantern-tr" />
          <AuspiciousCloudSvg className="nb-cloud-bg" />

          <div className="nb-top-names hero-text-enter">
            {invitation.groomShort.toUpperCase()} <span>&amp;</span>{' '}
            {invitation.brideShort.toUpperCase()}
          </div>

          <div className="nb-stage-wrap">
            <div className="nb-giant-songhy" aria-hidden="true">
              囍
            </div>
            <div className="nb-nha-co-hy" aria-hidden="true">
              <span>NHÀ</span>
              <span>CÓ</span>
              <span>HỶ</span>
            </div>
            <FoldingFanSvg className="nb-fan-br" />
            {renderHeroPhotoElement()}
          </div>

          <div className="inv-date-ribbon nb-date-ribbon hero-text-enter hero-delay-2">
            <span>{dateInfo.weekday}</span>
            <span className="inv-ribbon-dot" />
            <strong>
              {dateInfo.day} . {dateInfo.month} . {dateInfo.year}
            </strong>
          </div>

          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 2. SONG HỶ ĐỎ — ROYAL CRIMSON ARCH
    if (theme.heroLayout === 'song-hy-crimson') {
      return (
        <header key={animKey} className="inv-hero hero-layout-song-hy">
          <div className="songhy-glow-emblem hero-text-enter" aria-hidden="true">
            囍
          </div>
          <p className="inv-ceremony-tag hero-text-enter hero-delay-1">{invitation.ceremonyType}</p>
          <h1 className="inv-couple-heading songhy-heading hero-text-enter hero-delay-2">
            <span>{invitation.groomShort}</span>
            <em className="inv-amp">&amp;</em>
            <span>{invitation.brideShort}</span>
          </h1>
          <div className="songhy-arch-outer">{renderHeroPhotoElement()}</div>
          <div className="songhy-date-bar hero-text-enter hero-delay-3">
            <span>{dateInfo.weekday}</span>
            <span>✦</span>
            <strong>
              {dateInfo.day} · {dateInfo.month} · {dateInfo.year}
            </strong>
          </div>
          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 3. VƯỜN KÍNH XANH — FROSTED GLASS BOTANICAL ARCH
    if (theme.heroLayout === 'glass-garden') {
      return (
        <header key={animKey} className="inv-hero hero-layout-glass-garden">
          <BotanicalSprigSvg className="glass-sprig-tl" />
          <BotanicalSprigSvg className="glass-sprig-br" />

          <div className="glass-pavilion-card">
            <p className="inv-ceremony-tag hero-text-enter">{invitation.ceremonyType}</p>
            <h1 className="inv-couple-heading hero-text-enter hero-delay-1">
              <span>{invitation.groomShort}</span>
              <em className="inv-amp">&amp;</em>
              <span>{invitation.brideShort}</span>
            </h1>
            <div className="inv-date-ribbon hero-text-enter hero-delay-2">
              <span>{dateInfo.weekday}</span>
              <span className="inv-ribbon-dot" />
              <strong>
                {dateInfo.day} . {dateInfo.month} . {dateInfo.year}
              </strong>
            </div>
            {renderHeroPhotoElement()}
            {invitation.openingQuote && (
              <blockquote className="inv-quote hero-text-enter hero-delay-3">
                “{invitation.openingQuote}”
              </blockquote>
            )}
          </div>
        </header>
      );
    }

    // 4. LỤA NẮNG TEM THƯ — POSTAGE STAMP & SILK SUNLIGHT
    if (theme.heroLayout === 'postage-silk') {
      return (
        <header key={animKey} className="inv-hero hero-layout-postage">
          <div className="silk-sunlight-shadow" aria-hidden="true" />
          <p className="postage-airmail-tag mono hero-text-enter">PAR AVION · SAVE THE DATE</p>
          <h1 className="postage-script-heading hero-text-enter hero-delay-1">
            {invitation.groomShort} <em>&amp;</em> {invitation.brideShort}
          </h1>
          <p className="postage-sub-date hero-text-enter hero-delay-2">{dateInfo.fullText}</p>
          {renderHeroPhotoElement()}
          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 5. VOGUE POSTER EDITORIAL COVER
    if (theme.heroLayout === 'vogue-poster') {
      return (
        <header key={animKey} className="inv-hero hero-layout-vogue">
          <div className="vogue-masthead-bar mono hero-text-enter">
            <span>ISSUE NO. 01</span>
            <span>{invitation.ceremonyType.toUpperCase()}</span>
            <span>{dateInfo.year}</span>
          </div>
          <h1 className="vogue-title hero-text-enter hero-delay-1">
            <span>{invitation.groomShort}</span>
            <em>&amp;</em>
            <span>{invitation.brideShort}</span>
          </h1>
          <div className="vogue-sub-strip hero-text-enter hero-delay-2">
            <span>{dateInfo.fullText}</span>
          </div>
          {renderHeroPhotoElement()}
          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 6. MAGAZINE FULL-BLEED GARDEN COVER
    if (theme.heroLayout === 'magazine-cover' && photoFrame === 'full-bleed') {
      return (
        <header key={animKey} className="inv-hero hero-layout-magazine">
          <div
            key={`mag-${photoEffect}-${photoFilter}`}
            className={`magazine-cover-wrap fx-${photoEffect} hero-photo-enter`}
            onPointerMove={handleHeroPointerMove}
            onPointerLeave={handleHeroPointerLeave}
          >
            <img
              src={heroSrc}
              alt={`${invitation.groomName} và ${invitation.brideName}`}
              className={`magazine-cover-img flt-${photoFilter}`}
            />
            <span className="photo-fx-sheen" aria-hidden="true" />
            <div className="magazine-cover-scrim" />
            <div className="magazine-cover-content">
              <p className="magazine-kicker hero-text-enter">
                {invitation.ceremonyType.toUpperCase()}
              </p>
              <h1 className="magazine-couple hero-text-enter hero-delay-1">
                {invitation.groomShort} <em>&amp;</em> {invitation.brideShort}
              </h1>
              <p className="magazine-date hero-text-enter hero-delay-2">
                {dateInfo.weekday} · {dateInfo.day}.{dateInfo.month}.{dateInfo.year}
              </p>
            </div>
          </div>
          {invitation.openingQuote && (
            <blockquote className="inv-quote magazine-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 7. INDOCHINE HERITAGE FRAME
    if (theme.heroLayout === 'indochine-frame') {
      return (
        <header key={animKey} className="inv-hero hero-layout-indochine">
          <div className="indochine-banner">
            <div className="indochine-banner-inner">
              <p className="inv-ceremony-tag hero-text-enter">{invitation.ceremonyType}</p>
              <h1 className="inv-couple-heading indochine-names hero-text-enter hero-delay-1">
                <span>{invitation.groomShort}</span>
                <em className="inv-amp">&amp;</em>
                <span>{invitation.brideShort}</span>
              </h1>
              <div className="indochine-date-pill hero-text-enter hero-delay-2">
                {dateInfo.day} · {dateInfo.month} · {dateInfo.year}
              </div>
            </div>
          </div>
          <div className="indochine-photo-overlap">{renderHeroPhotoElement()}</div>
          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 8. CINEMA NOCTURNE
    if (theme.heroLayout === 'cinema-nocturne') {
      return (
        <header key={animKey} className="inv-hero hero-layout-nocturne">
          <div className="nocturne-star-crest hero-text-enter">
            <Sparkles size={15} />
            <span>{initials}</span>
            <Sparkles size={15} />
          </div>
          <p className="inv-ceremony-tag hero-text-enter hero-delay-1">{invitation.ceremonyType}</p>
          <h1 className="inv-couple-heading hero-text-enter hero-delay-2">
            <span>{invitation.groomShort}</span>
            <em className="inv-amp">&amp;</em>
            <span>{invitation.brideShort}</span>
          </h1>
          <div className="inv-date-ribbon hero-text-enter hero-delay-2">
            <span>{dateInfo.weekday}</span>
            <span className="inv-ribbon-dot" />
            <strong>
              {dateInfo.day} . {dateInfo.month} . {dateInfo.year}
            </strong>
          </div>
          {renderHeroPhotoElement()}
          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 9. POLAROID SCRAPBOOK
    if (theme.heroLayout === 'polaroid-scrapbook') {
      return (
        <header key={animKey} className="inv-hero hero-layout-scrapbook">
          <div className="film-top-tag mono hero-text-enter">
            <span>KODAK PORTRA 400</span>
            <span>
              EXP {dateInfo.day}/{dateInfo.month}
            </span>
          </div>
          <p className="inv-ceremony-tag hero-text-enter hero-delay-1">{invitation.ceremonyType}</p>
          <h1 className="inv-couple-heading scrapbook-heading hero-text-enter hero-delay-2">
            <span>{invitation.groomShort}</span>
            <em className="inv-amp">&amp;</em>
            <span>{invitation.brideShort}</span>
          </h1>
          {renderHeroPhotoElement()}
          {invitation.openingQuote && (
            <blockquote className="inv-quote hero-text-enter hero-delay-3">
              “{invitation.openingQuote}”
            </blockquote>
          )}
        </header>
      );
    }

    // 10. ARCH CLASSIC / OVAL CAMEO / COASTAL WINDOW
    return (
      <header key={animKey} className={`inv-hero hero-layout-${theme.heroLayout}`}>
        <div className="inv-monogram-badge is-monogram-host hero-text-enter">
          <MonogramSeal
            groomInitial={invitation.groomShort}
            brideInitial={invitation.brideShort}
            isHeritage={isHeritageTheme}
            size={62}
          />
        </div>
        <p className="inv-ceremony-tag hero-text-enter hero-delay-1">{invitation.ceremonyType}</p>
        <h1 className="inv-couple-heading hero-text-enter hero-delay-2">
          <span>{invitation.groomShort}</span>
          <em className="inv-amp">&amp;</em>
          <span>{invitation.brideShort}</span>
        </h1>
        <div className="inv-date-ribbon hero-text-enter hero-delay-2">
          <span>{dateInfo.weekday}</span>
          <span className="inv-ribbon-dot" />
          <strong>
            {dateInfo.day} . {dateInfo.month} . {dateInfo.year}
          </strong>
        </div>
        {renderHeroPhotoElement()}
        {invitation.openingQuote && (
          <blockquote className="inv-quote hero-text-enter hero-delay-3">
            “{invitation.openingQuote}”
          </blockquote>
        )}
      </header>
    );
  };

  return (
    <div
      ref={canvasRootRef}
      data-text-anim={theme.textAnim}
      data-scroll-anim={theme.scrollAnim}
      data-card-style={theme.cardStyle}
      className={`invitation-canvas theme-${theme.id} ${
        isPublicView ? 'is-public-page' : 'is-embedded-preview'
      } ${isSealed ? 'is-sealed-mode' : ''}`}
      style={themeStyle}
    >
      <audio
        ref={audioRef}
        preload="none"
        onEnded={() => {
          if (!invitation.music.loop) setIsPlayingMusic(false);
        }}
      />

      {/* Ambient Atmosphere Particles */}
      {atmosphere !== 'none' && !isSealed && (
        <div className={`petals-layer atmos-${atmosphere}`} aria-hidden="true">
          {Array.from({ length: atmosphere === 'gold-dust' ? 14 : 9 }).map((_, idx) => (
            <span
              key={idx}
              className="petal-dot"
              style={{
                left: `${6 + ((idx * 13.7) % 88)}%`,
                animationDelay: `${(idx * 1.4).toFixed(2)}s`,
                animationDuration: `${13.5 + (idx % 4) * 3.0}s`,
              }}
            >
              {atmosphere === 'song-hy' ? '囍' : ''}
            </span>
          ))}
        </div>
      )}

      {/* 6 Luxury Opening Ceremonies */}
      {isSealed && (
        <OpeningCeremony
          styleType={openingAnimation}
          isHeritageTheme={isHeritageTheme}
          isOpening={isOpening}
          ceremonyType={invitation.ceremonyType}
          groomShort={invitation.groomShort}
          brideShort={invitation.brideShort}
          initials={initials}
          dateText={`${dateInfo.day} tháng ${Number(dateInfo.month)}, ${dateInfo.year}`}
          guestLabel={guestLabel}
          musicEnabled={invitation.music.enabled}
          musicTitle={invitation.music.title}
          onOpen={() => void handleOpenEnvelope()}
        />
      )}

      {/* Floating Vinyl Music Player + Smooth Auto-Scroll Control */}
      {!isSealed && (
        <div
          className={`inv-music-pill ${isPlayingMusic ? 'is-playing' : ''} ${
            !isPublicView ? 'is-studio-mini-pill' : ''
          }`}
        >
          <button
            type="button"
            className={`inv-autoscroll-btn ${autoScrolling ? 'is-active' : ''}`}
            onClick={() => setAutoScrolling((s) => !s)}
            title={autoScrolling ? 'Tắt tự động cuộn' : 'Tự động cuộn mượt'}
            aria-label={autoScrolling ? 'Tắt tự động cuộn' : 'Tự động cuộn mượt'}
          >
            {autoScrolling ? <Square size={12} /> : <ArrowDown size={14} />}
          </button>

          {invitation.music.enabled && (
            <button
              type="button"
              className="inv-music-toggle"
              onClick={() => void toggleMusic()}
              aria-label={isPlayingMusic ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
              title={invitation.music.title}
            >
              <span className={`vinyl-disc ${isPlayingMusic ? 'spin-slow' : ''}`}>
                <Disc3 size={16} />
              </span>
              {isPublicView && (
                <>
                  <span className="inv-music-info">
                    <strong>{invitation.music.title}</strong>
                    <small>
                      {audioLoading
                        ? 'Đang tải giai điệu...'
                        : isPlayingMusic
                          ? 'Đang phát nhạc cưới'
                          : 'Chạm để nghe nhạc'}
                    </small>
                  </span>
                  <span className="inv-music-action">
                    {isPlayingMusic ? <Pause size={14} /> : <Play size={14} />}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      )}

      {/* 1. DYNAMIC TEMPLATE HERO COVER — only mounts once opening starts so ZERO premature flash! */}
      {(!isSealed || isOpening) && renderHeroHeader()}

      {/* 2. FAMILY & FORMAL INVITATION */}
      <section className="inv-section inv-family-section" data-preview-section="family" data-scroll-reveal>
        <div className="inv-ornament-line">
          <span />
          <Heart size={14} />
          <span />
        </div>
        <p className="inv-section-kicker" data-text-reveal>
          THÔNG TIN LỄ CƯỚI
        </p>
        <h2 className="inv-section-title" data-text-reveal>
          Hai Họ Trăm Năm
        </h2>

        <div className={`inv-parents-grid ${isHeritageTheme ? 'has-lattice' : ''}`} data-scroll-reveal>
          {isHeritageTheme && <LatticeCorners />}
          <div className="inv-parent-col">
            <span className="inv-family-label">NHÀ TRAI</span>
            <p className="inv-parent-names">{invitation.groomParents}</p>
            <div className="inv-child-role">{invitation.groomOrder}</div>
            <h3 className="inv-child-full">{invitation.groomName}</h3>
          </div>
          <div className="inv-parents-divider" aria-hidden="true" />
          <div className="inv-parent-col">
            <span className="inv-family-label">NHÀ GÁI</span>
            <p className="inv-parent-names">{invitation.brideParents}</p>
            <div className="inv-child-role">{invitation.brideOrder}</div>
            <h3 className="inv-child-full">{invitation.brideName}</h3>
          </div>
        </div>

        {invitation.coupleNote && (
          <p className="inv-couple-note" data-text-reveal>
            {invitation.coupleNote}
          </p>
        )}
      </section>

      {/* 3. SCHEDULE, REAL MONTHLY CALENDAR, COUNTDOWN & VENUE */}
      <section className="inv-section inv-event-section" data-preview-section="event" data-scroll-reveal>
        <p className="inv-section-kicker" data-text-reveal>
          THỜI GIAN &amp; ĐỊA ĐIỂM
        </p>
        <h2 className="inv-section-title" data-text-reveal>
          Thông Tin Tiệc Cưới
        </h2>

        <div className={`inv-date-card ${isHeritageTheme ? 'has-lattice' : ''}`} data-scroll-reveal>
          {isHeritageTheme && <LatticeCorners />}
          <div className="inv-date-big">
            <span className="inv-date-weekday">{dateInfo.weekday}</span>
            <div className="inv-date-number">{dateInfo.day}</div>
            <span className="inv-date-month-year">
              Tháng {dateInfo.month} · {dateInfo.year}
            </span>
            {invitation.lunarDate && <p className="inv-lunar-date">({invitation.lunarDate})</p>}
          </div>

          <div className="inv-times-row">
            <div className="inv-time-item">
              <Clock size={15} />
              <span>Nghi thức lễ</span>
              <strong>{invitation.ceremonyTime}</strong>
            </div>
            <div className="inv-time-item">
              <Calendar size={15} />
              <span>Khai tiệc mừng</span>
              <strong>{invitation.banquetTime}</strong>
            </div>
          </div>

          {!countdown.past && (
            <div className="inv-countdown" aria-label="Đếm ngược ngày cưới">
              <div>
                <strong>{countdown.days}</strong>
                <span>Ngày</span>
              </div>
              <div>
                <strong>{String(countdown.hours).padStart(2, '0')}</strong>
                <span>Giờ</span>
              </div>
              <div>
                <strong>{String(countdown.minutes).padStart(2, '0')}</strong>
                <span>Phút</span>
              </div>
              <div>
                <strong>{String(countdown.seconds).padStart(2, '0')}</strong>
                <span>Giây</span>
              </div>
            </div>
          )}
        </div>

        {/* Real Monthly Calendar with Heart Badge */}
        <div data-scroll-reveal>
          <WeddingMonthCalendar
            eventDate={invitation.eventDate}
            ceremonyTime={invitation.ceremonyTime}
            title={`${invitation.ceremonyType} ${invitation.groomShort} & ${invitation.brideShort}`}
            location={`${invitation.venueName}, ${invitation.venueAddress}`}
          />
        </div>

        <div className="inv-venue-card" data-scroll-reveal>
          <MapPin size={18} className="inv-venue-icon" />
          <h3>{invitation.venueName}</h3>
          {invitation.venueHall && <p className="inv-venue-hall">{invitation.venueHall}</p>}
          <p className="inv-venue-address">{invitation.venueAddress}</p>
          {invitation.mapUrl && (
            <a
              href={invitation.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inv-outline-btn"
            >
              <span>Xem chỉ đường bản đồ</span>
              <ExternalLink size={14} />
            </a>
          )}
        </div>

        {invitation.dressCodeColors.length > 0 && (
          <div className="inv-dresscode" data-scroll-reveal>
            <span className="inv-dresscode-title">DRESS CODE</span>
            <div className="inv-swatches">
              {invitation.dressCodeColors.map((hex, i) => (
                <span
                  key={`${hex}-${i}`}
                  className="inv-swatch-circle"
                  style={{ backgroundColor: hex }}
                  title={hex}
                />
              ))}
            </div>
            {invitation.dressCodeNote && <p>{invitation.dressCodeNote}</p>}
          </div>
        )}
      </section>

      {/* 4. LOVE STORY */}
      {invitation.story.length > 0 && (
        <section className="inv-section inv-story-section" data-preview-section="story" data-scroll-reveal>
          <p className="inv-section-kicker" data-text-reveal>
            HÀNH TRÌNH YÊU THƯƠNG
          </p>
          <h2 className="inv-section-title" data-text-reveal>
            Chuyện Tình Chúng Mình
          </h2>
          <div className="inv-timeline">
            {invitation.story.map((item, idx) => (
              <article
                key={item.id}
                className="inv-timeline-item"
                data-scroll-reveal
                style={{ '--reveal-delay': `${idx * 100}ms` } as React.CSSProperties}
              >
                <div className="inv-timeline-dot" />
                <div className="inv-timeline-body">
                  <span className="inv-timeline-date">{item.date}</span>
                  <h3>{item.title}</h3>
                  <p>{item.story}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 5. INTERACTIVE PHOTO GALLERY (5 MODES + PER-PHOTO ANIMATIONS) */}
      <div data-preview-section="gallery">
        <PhotoGallerySection
          photos={invitation.gallery}
          layout={galleryLayout}
          photoEffect={photoEffect}
          photoFilter={photoFilter}
          onSelectPhoto={(p) => setLightboxPhoto(p)}
        />
      </div>

      {/* 6. WEDDING GIFT BOX WITH OVERLAPPING TILTED LÌ XÌ ENVELOPES */}
      {invitation.giftEnabled && (invitation.groomGift.enabled || invitation.brideGift.enabled) && (
        <section className="inv-section inv-gift-section" data-preview-section="gift" data-scroll-reveal>
          <div className="inv-gift-box">
            <h2 className="inv-section-title" data-text-reveal>
              {invitation.giftTitle || 'Hộp Quà Mừng'}
            </h2>
            <p>{invitation.giftNote}</p>

            <button
              type="button"
              id="open-gift-lixi-btn"
              className="lixi-stack-btn"
              onClick={() => setShowGiftModal(true)}
              aria-label="Nhấn để mở Hộp Quà Mừng"
            >
              <span className="lixi-envelope back-left" aria-hidden="true">
                <span className="lixi-flap" />
                <span className="lixi-seal">囍</span>
                <small>Nhà Trai</small>
              </span>
              <span className="lixi-envelope front-right" aria-hidden="true">
                <span className="lixi-flap" />
                <span className="lixi-seal">囍</span>
                <small>Nhà Gái</small>
              </span>
              <span className="lixi-sparkle s1" aria-hidden="true">
                ✦
              </span>
              <span className="lixi-sparkle s2" aria-hidden="true">
                ✦
              </span>
            </button>

            <button
              type="button"
              id="open-gift-modal-btn"
              className="inv-solid-btn"
              onClick={() => setShowGiftModal(true)}
            >
              <Sparkles size={15} />
              <span>Nhấn để mở hộp quà mừng</span>
            </button>
          </div>
        </section>
      )}

      {/* 7. RSVP FORM */}
      {invitation.rsvpEnabled && (
        <section className="inv-section inv-rsvp-section" data-preview-section="rsvp" data-scroll-reveal>
          <p className="inv-section-kicker" data-text-reveal>
            PHÚC ĐÁP THAM DỰ
          </p>
          <h2 className="inv-section-title" data-text-reveal>
            Xác Nhận Tham Dự
          </h2>

          {rsvpSubmitted ? (
            <div className="inv-thankyou-card">
              <Check size={24} />
              <h3>Cảm ơn {rsvpName} đã xác nhận!</h3>
              <p>Chúng tôi vô cùng trân quý sự hiện diện và tình cảm của bạn trong ngày trọng đại.</p>
              <button
                type="button"
                className="inv-outline-btn"
                onClick={() => setRsvpSubmitted(false)}
              >
                Gửi phản hồi khác
              </button>
            </div>
          ) : (
            <form className="inv-form" onSubmit={(e) => void handleRsvpFormSubmit(e)}>
              <div className="inv-form-row">
                <input
                  type="text"
                  required
                  placeholder="Họ và tên của bạn *"
                  value={rsvpName}
                  onChange={(e) => setRsvpName(e.target.value)}
                />
                <input
                  type="tel"
                  placeholder="Số điện thoại (không bắt buộc)"
                  value={rsvpPhone}
                  onChange={(e) => setRsvpPhone(e.target.value)}
                />
              </div>

              <div className="inv-choice-group">
                {(
                  [
                    { id: 'attending', label: 'Chắc chắn tham dự' },
                    { id: 'maybe', label: 'Sẽ cố gắng sắp xếp' },
                    { id: 'declined', label: 'Tiếc quá, mình bận' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={rsvpStatus === opt.id ? 'is-selected' : ''}
                    onClick={() => setRsvpStatus(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="inv-form-row">
                <select
                  value={rsvpSide}
                  onChange={(e) => setRsvpSide(e.target.value as 'groom' | 'bride' | 'both')}
                  aria-label="Khách mời phía"
                >
                  <option value="both">Khách mời cả hai bạn</option>
                  <option value="groom">Khách mời Nhà Trai</option>
                  <option value="bride">Khách mời Nhà Gái</option>
                </select>
                <select
                  value={rsvpCount}
                  onChange={(e) => setRsvpCount(Number(e.target.value))}
                  aria-label="Số lượng người tham dự"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      Đi cùng: {n} người
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows={2}
                placeholder="Ghi chú ăn chay, yêu cầu chỗ ngồi hoặc nhắn nhủ nhỏ..."
                value={rsvpNote}
                onChange={(e) => setRsvpNote(e.target.value)}
              />

              <button type="submit" className="inv-solid-btn" disabled={rsvpBusy}>
                <Send size={15} />
                <span>{rsvpBusy ? 'Đang gửi xác nhận...' : 'Gửi xác nhận tham dự'}</span>
              </button>
            </form>
          )}
        </section>
      )}

      {/* 8. GUESTBOOK WISHES */}
      {invitation.guestbookEnabled && (
        <section className="inv-section inv-wishes-section" data-scroll-reveal>
          <p className="inv-section-kicker" data-text-reveal>
            SỔ LƯU BÚT
          </p>
          <h2 className="inv-section-title" data-text-reveal>
            Gửi Lời Chúc Phúc
          </h2>

          <form className="inv-form" onSubmit={(e) => void handleWishFormSubmit(e)}>
            <div className="inv-form-row">
              <input
                type="text"
                required
                placeholder="Tên của bạn *"
                value={wishAuthor}
                onChange={(e) => setWishAuthor(e.target.value)}
              />
              <input
                type="text"
                placeholder="Quan hệ (VD: Bạn đại học)"
                value={wishRelation}
                onChange={(e) => setWishRelation(e.target.value)}
              />
            </div>
            <textarea
              rows={3}
              required
              placeholder="Viết đôi dòng chúc phúc gửi đến cô dâu chú rể..."
              value={wishMessage}
              onChange={(e) => setWishMessage(e.target.value)}
            />
            <button type="submit" className="inv-outline-btn inv-outline-btn-full" disabled={wishBusy}>
              <MessageCircleHeart size={15} />
              <span>{wishBusy ? 'Đang gửi lời chúc...' : 'Gửi lời chúc vào sổ lưu bút'}</span>
            </button>
            {wishSent && <p className="inv-inline-ok">Đã lưu lời chúc của bạn!</p>}
          </form>

          <div className="inv-wishes-list">
            {(invitation.wishes || []).map((w: GuestWish) => (
              <article key={w.id} className="inv-wish-card" data-scroll-reveal>
                <div className="inv-wish-head">
                  <strong>{w.author}</strong>
                  <span>{w.relation}</span>
                </div>
                <p>{w.message}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* CELEBRATORY CLOSING FINALE */}
      <div data-preview-section="closing">
        <ClosingFinale
          effect={closingEffect}
          isHeritageTheme={isHeritageTheme}
          initials={initials}
          groomShort={invitation.groomShort}
          brideShort={invitation.brideShort}
          dateDisplay={`${dateInfo.day} · ${dateInfo.month} · ${dateInfo.year}`}
          onScrollTop={handleScrollToTop}
        />
      </div>

      {/* LIGHTBOX (PORTAL TO BODY — NEVER CLIPPED OR TRAPPED) */}
      {lightboxPhoto &&
        createPortal(
          <div
            className="inv-modal-backdrop"
            style={themeStyle}
            onClick={() => setLightboxPhoto(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Xem ảnh phóng to"
          >
            <div className="inv-lightbox" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                id="close-lightbox-btn"
                className="inv-modal-close"
                onClick={() => setLightboxPhoto(null)}
                aria-label="Đóng ảnh"
              >
                <X size={20} />
              </button>
              <img src={lightboxPhoto.url} alt={lightboxPhoto.caption} />
              {lightboxPhoto.caption && <p>{lightboxPhoto.caption}</p>}
              <div className="inv-lightbox-footer">
                <button
                  type="button"
                  className="inv-back-pill"
                  onClick={() => setLightboxPhoto(null)}
                >
                  <ArrowLeft size={14} />
                  <span>Quay lại thiệp</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* GIFT QR MODAL (PORTAL TO BODY WITH VISIBLE CLOSE + BACK BUTTON + ESC) */}
      {showGiftModal &&
        createPortal(
          <div
            className="inv-modal-backdrop"
            style={themeStyle}
            onClick={() => setShowGiftModal(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Hộp Quà Mừng & Mã QR"
          >
            <div className="inv-gift-modal" onClick={(e) => e.stopPropagation()}>
              <div className="inv-gift-modal-topbar">
                <button
                  type="button"
                  id="back-to-invite-top"
                  className="inv-gift-back-link"
                  onClick={() => setShowGiftModal(false)}
                >
                  <ArrowLeft size={15} />
                  <span>Quay lại thiệp</span>
                </button>
                <button
                  type="button"
                  id="close-gift-modal-btn"
                  className="inv-modal-close-inline"
                  onClick={() => setShowGiftModal(false)}
                  aria-label="Đóng hộp mừng cưới"
                >
                  <X size={18} />
                </button>
              </div>

              <h3>{invitation.giftTitle || 'Hộp Quà Mừng'}</h3>
              <p className="inv-gift-modal-sub">{invitation.giftNote}</p>

              <div className="inv-gift-cards">
                {invitation.groomGift.enabled && (
                  <div className="inv-bank-card">
                    <span className="inv-bank-label">{invitation.groomGift.label}</span>
                    {groomQr && (
                      <img src={groomQr} alt="QR Mừng cưới Chú Rể" className="inv-qr-img" />
                    )}
                    <strong>{invitation.groomGift.bankName}</strong>
                    <p className="mono">{invitation.groomGift.accountNumber}</p>
                    <small>{invitation.groomGift.accountHolder}</small>
                    <button
                      type="button"
                      className="inv-copy-btn"
                      onClick={() => void copyText(invitation.groomGift.accountNumber, 'groom')}
                    >
                      {copiedKey === 'groom' ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedKey === 'groom' ? 'Đã sao chép' : 'Sao chép STK'}</span>
                    </button>
                  </div>
                )}

                {invitation.brideGift.enabled && (
                  <div className="inv-bank-card">
                    <span className="inv-bank-label">{invitation.brideGift.label}</span>
                    {brideQr && (
                      <img src={brideQr} alt="QR Mừng cưới Cô Dâu" className="inv-qr-img" />
                    )}
                    <strong>{invitation.brideGift.bankName}</strong>
                    <p className="mono">{invitation.brideGift.accountNumber}</p>
                    <small>{invitation.brideGift.accountHolder}</small>
                    <button
                      type="button"
                      className="inv-copy-btn"
                      onClick={() => void copyText(invitation.brideGift.accountNumber, 'bride')}
                    >
                      {copiedKey === 'bride' ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedKey === 'bride' ? 'Đã sao chép' : 'Sao chép STK'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="inv-gift-modal-footer">
                <button
                  type="button"
                  id="back-to-invite-from-qr"
                  className="inv-solid-btn"
                  onClick={() => setShowGiftModal(false)}
                >
                  <ArrowLeft size={15} />
                  <span>Quay lại thiệp cưới</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {!invitation.music.enabled && (
        <span className="sr-only">
          <VolumeX size={12} />
        </span>
      )}
    </div>
  );
};
