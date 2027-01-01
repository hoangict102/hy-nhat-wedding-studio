import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Disc3,
  ExternalLink,
  Gift,
  Heart,
  MapPin,
  MessageCircleHeart,
  Music,
  Pause,
  Play,
  Send,
  Sparkles,
  VolumeX,
  X,
} from 'lucide-react';
import { encodeWavBuffer } from '../audio/audioEngine';
import { synthesizeSampleMelody } from '../audio/sampleMelodies';
import { WEDDING_THEMES } from '../data/themes';
import type { GuestWish, WeddingInvitation } from '../types/invitation';
import { formatVietnameseDate } from '../utils/imageUtils';
import { buildVietQrPayload, generateQrDataUrl } from '../utils/qrUtils';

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
}

export const InvitationPreview: React.FC<InvitationPreviewProps> = ({
  invitation,
  isPublicView = false,
  startSealed = false,
  onAddWish,
  onSubmitRsvp,
  envelopeTriggerKey = 0,
}) => {
  const theme = WEDDING_THEMES[invitation.themeId] || WEDDING_THEMES['lua-son'];
  const dateInfo = useMemo(() => formatVietnameseDate(invitation.eventDate), [invitation.eventDate]);

  const [isSealed, setIsSealed] = useState(startSealed && invitation.envelopeEnabled);
  const [isOpening, setIsOpening] = useState(false);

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
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, past: false });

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

  // Re-trigger wax-seal envelope when user clicks "Thử mở phong bì"
  useEffect(() => {
    if (envelopeTriggerKey > 0) {
      setIsSealed(true);
      setIsOpening(false);
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlayingMusic(false);
      }
    }
  }, [envelopeTriggerKey]);

  // Countdown timer tick
  useEffect(() => {
    const updateCountdown = () => {
      const target = new Date(`${invitation.eventDate || '2027-05-16'}T${invitation.ceremonyTime || '10:30'}:00`);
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
      if (invitation.groomGift.enabled && invitation.groomGift.accountNumber) {
        const qr = await generateQrDataUrl(
          buildVietQrPayload(
            invitation.groomGift.bankName,
            invitation.groomGift.accountNumber,
            invitation.groomGift.accountHolder
          ),
          theme.vars.ink === '#F3ECE2' ? '#1E1A18' : theme.vars.accent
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
          theme.vars.ink === '#F3ECE2' ? '#1E1A18' : theme.vars.accent
        );
        if (active) setBrideQr(qr);
      }
    };
    void build();
    return () => {
      active = false;
    };
  }, [showGiftModal, invitation.groomGift, invitation.brideGift, theme.vars.accent, theme.vars.ink]);

  // Ensure playable audio URL (uses couple's rendered clip, or synthesizes default sample on demand)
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

  // Sync audio src when invitation.music.audioUrl changes
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (invitation.music.audioUrl && el.src !== new URL(invitation.music.audioUrl, window.location.origin).href) {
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
        // Browser may still restrict autoplay in non-user contexts
      }
    }
    window.setTimeout(() => {
      setIsSealed(false);
      setIsOpening(false);
    }, 680);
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

  const initials = `${(invitation.groomShort || 'Q').trim().charAt(0).toUpperCase()} & ${(invitation.brideShort || 'V').trim().charAt(0).toUpperCase()}`;

  const themeStyle = {
    '--inv-bg': theme.vars.bg,
    '--inv-surface': theme.vars.surface,
    '--inv-surface-alt': theme.vars.surfaceAlt,
    '--inv-ink': theme.vars.ink,
    '--inv-muted': theme.vars.muted,
    '--inv-accent': theme.vars.accent,
    '--inv-accent-soft': theme.vars.accentSoft,
    '--inv-gold': theme.vars.gold,
    '--inv-border': theme.vars.border,
    '--inv-env-bg': theme.vars.envelopeBg,
    '--inv-env-flap': theme.vars.envelopeFlap,
    '--inv-env-text': theme.vars.envelopeText,
    '--inv-seal': theme.vars.sealBg,
  } as React.CSSProperties;

  return (
    <div
      className={`invitation-canvas ${isPublicView ? 'is-public-page' : 'is-embedded-preview'}`}
      style={themeStyle}
    >
      <audio
        ref={audioRef}
        preload="none"
        onEnded={() => {
          if (!invitation.music.loop) setIsPlayingMusic(false);
        }}
      />

      {/* Subtle drifting petals atmosphere */}
      {invitation.petalsEnabled && !isSealed && (
        <div className="petals-layer" aria-hidden="true">
          {Array.from({ length: 8 }).map((_, idx) => (
            <span
              key={idx}
              className="petal-dot"
              style={{
                left: `${10 + idx * 11.5}%`,
                animationDelay: `${idx * 1.4}s`,
                animationDuration: `${11 + (idx % 4) * 2.5}s`,
              }}
            />
          ))}
        </div>
      )}

      {/* Wax-Seal Envelope Opening Overlay */}
      {isSealed && (
        <div className={`envelope-overlay ${isOpening ? 'is-opening' : ''}`}>
          <div className="envelope-card">
            <div className="envelope-flap-top" />
            <div className="envelope-inner-border">
              <p className="envelope-kicker">THIỆP MỜI {invitation.ceremonyType.toUpperCase()}</p>
              <h2 className="envelope-names">
                {invitation.groomShort} <em>&amp;</em> {invitation.brideShort}
              </h2>
              <p className="envelope-date-line">
                {dateInfo.day} · {dateInfo.month} · {dateInfo.year}
              </p>

              <button
                type="button"
                id="open-envelope-btn"
                className="wax-seal-button"
                onClick={() => void handleOpenEnvelope()}
                aria-label="Mở phong bì thiệp cưới"
              >
                <span className="wax-seal-ring">{initials}</span>
                <span className="wax-seal-caption">Chạm dấu sáp để mở thiệp</span>
              </button>

              {invitation.music.enabled && (
                <p className="envelope-music-hint">
                  <Music size={13} />
                  <span>Kèm bản nhạc: {invitation.music.title}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Floating Vinyl Music Player */}
      {invitation.music.enabled && !isSealed && (
        <div className={`inv-music-pill ${isPlayingMusic ? 'is-playing' : ''}`}>
          <button
            type="button"
            className="inv-music-toggle"
            onClick={() => void toggleMusic()}
            aria-label={isPlayingMusic ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
          >
            <span className={`vinyl-disc ${isPlayingMusic ? 'spin-slow' : ''}`}>
              <Disc3 size={18} />
            </span>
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
          </button>
        </div>
      )}

      {/* 1. HERO COVER */}
      <header className="inv-hero">
        <div className="inv-monogram-badge">{initials}</div>
        <p className="inv-ceremony-tag">{invitation.ceremonyType}</p>
        <h1 className="inv-couple-heading">
          <span>{invitation.groomShort}</span>
          <em className="inv-amp">&amp;</em>
          <span>{invitation.brideShort}</span>
        </h1>
        <div className="inv-date-ribbon">
          <span>{dateInfo.weekday}</span>
          <span className="inv-ribbon-dot" />
          <strong>
            {dateInfo.day} . {dateInfo.month} . {dateInfo.year}
          </strong>
        </div>

        <div className="inv-arch-frame">
          <img
            src={invitation.heroPhoto || `${import.meta.env.BASE_URL}images/hero-couple.jpg`}
            alt={`${invitation.groomName} và ${invitation.brideName}`}
            className="inv-arch-img"
          />
        </div>

        {invitation.openingQuote && (
          <blockquote className="inv-quote">“{invitation.openingQuote}”</blockquote>
        )}
      </header>

      {/* 2. FAMILY & FORMAL INVITATION */}
      <section className="inv-section inv-family-section">
        <div className="inv-ornament-line">
          <span />
          <Heart size={14} />
          <span />
        </div>
        <p className="inv-section-kicker">TRÂN TRỌNG KÍNH MỜI</p>
        <h2 className="inv-section-title">Hai Họ Trăm Năm</h2>

        <div className="inv-parents-grid">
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

        {invitation.coupleNote && <p className="inv-couple-note">{invitation.coupleNote}</p>}
      </section>

      {/* 3. SCHEDULE, COUNTDOWN & VENUE */}
      <section className="inv-section inv-event-section">
        <p className="inv-section-kicker">THỜI GIAN &amp; ĐỊA ĐIỂM</p>
        <h2 className="inv-section-title">Ngày Chung Đôi</h2>

        <div className="inv-date-card">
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

        <div className="inv-venue-card">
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
          <div className="inv-dresscode">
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
        <section className="inv-section inv-story-section">
          <p className="inv-section-kicker">HÀNH TRÌNH YÊU THƯƠNG</p>
          <h2 className="inv-section-title">Chuyện Tình Chúng Mình</h2>
          <div className="inv-timeline">
            {invitation.story.map((item) => (
              <article key={item.id} className="inv-timeline-item">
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

      {/* 5. PHOTO GALLERY */}
      {invitation.gallery.length > 0 && (
        <section className="inv-section inv-gallery-section">
          <p className="inv-section-kicker">KHOẢNH KHẮC ĐÁNG NHỚ</p>
          <h2 className="inv-section-title">Album Ảnh Cưới</h2>
          <div className="inv-gallery-grid">
            {invitation.gallery.map((photo, index) => (
              <figure
                key={photo.id}
                className={`inv-gallery-card ${index === 0 ? 'is-featured' : ''}`}
                onClick={() => setLightboxPhoto({ url: photo.url, caption: photo.caption })}
              >
                <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} />
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {/* 6. WEDDING GIFT BOX */}
      {invitation.giftEnabled && (invitation.groomGift.enabled || invitation.brideGift.enabled) && (
        <section className="inv-section inv-gift-section">
          <div className="inv-gift-box">
            <Gift size={22} className="inv-gift-icon" />
            <h2 className="inv-section-title">{invitation.giftTitle || 'Hộp Mừng Cưới'}</h2>
            <p>{invitation.giftNote}</p>
            <button
              type="button"
              className="inv-solid-btn"
              onClick={() => setShowGiftModal(true)}
            >
              <Sparkles size={15} />
              <span>Mở thông tin mừng cưới</span>
            </button>
          </div>
        </section>
      )}

      {/* 7. RSVP FORM */}
      {invitation.rsvpEnabled && (
        <section className="inv-section inv-rsvp-section">
          <p className="inv-section-kicker">PHÚC ĐÁP THAM DỰ</p>
          <h2 className="inv-section-title">Xác Nhận Tham Dự</h2>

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
        <section className="inv-section inv-wishes-section">
          <p className="inv-section-kicker">SỔ LƯU BÚT</p>
          <h2 className="inv-section-title">Gửi Lời Chúc Phúc</h2>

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
              <article key={w.id} className="inv-wish-card">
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

      {/* FOOTER */}
      <footer className="inv-footer">
        <div className="inv-monogram-badge small">{initials}</div>
        <p className="inv-footer-names">
          {invitation.groomShort} &amp; {invitation.brideShort}
        </p>
        <p className="inv-footer-sub">Xin trân trọng cảm ơn và hẹn gặp lại trong ngày vui!</p>
      </footer>

      {/* LIGHTBOX */}
      {lightboxPhoto && (
        <div className="inv-modal-backdrop" onClick={() => setLightboxPhoto(null)}>
          <div className="inv-lightbox" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="inv-modal-close"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Đóng ảnh"
            >
              <X size={20} />
            </button>
            <img src={lightboxPhoto.url} alt={lightboxPhoto.caption} />
            {lightboxPhoto.caption && <p>{lightboxPhoto.caption}</p>}
          </div>
        </div>
      )}

      {/* GIFT QR MODAL */}
      {showGiftModal && (
        <div className="inv-modal-backdrop" onClick={() => setShowGiftModal(false)}>
          <div className="inv-gift-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="inv-modal-close"
              onClick={() => setShowGiftModal(false)}
              aria-label="Đóng hộp mừng cưới"
            >
              <X size={18} />
            </button>
            <h3>{invitation.giftTitle || 'Hộp Mừng Cưới'}</h3>
            <p className="inv-gift-modal-sub">{invitation.giftNote}</p>

            <div className="inv-gift-cards">
              {invitation.groomGift.enabled && (
                <div className="inv-bank-card">
                  <span className="inv-bank-label">{invitation.groomGift.label}</span>
                  {groomQr && <img src={groomQr} alt="QR Mừng cưới Chú Rể" className="inv-qr-img" />}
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
                  {brideQr && <img src={brideQr} alt="QR Mừng cưới Cô Dâu" className="inv-qr-img" />}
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
          </div>
        </div>
      )}

      {!invitation.music.enabled && (
        <span className="sr-only">
          <VolumeX size={12} />
        </span>
      )}
    </div>
  );
};
