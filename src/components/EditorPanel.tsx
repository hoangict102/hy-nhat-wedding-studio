import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Crop,
  Gift,
  Image as ImageIcon,
  Layers,
  MailOpen,
  Music,
  Palette,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  Trash2,
  Type,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { formatFileSize, formatTime, MEDIA_ACCEPT_ATTR } from '../audio/audioEngine';
import {
  ANIMATION_TIMING_PRESETS,
  ATMOSPHERE_STYLES,
  CLOSING_EFFECTS,
  FONT_PAIR_OPTIONS,
  GALLERY_LAYOUTS,
  getThemePreviewVisual,
  normalizeAnimationTiming,
  normalizeTypography,
  OPENING_ANIMATIONS,
  PHOTO_EFFECTS,
  PHOTO_FILTERS,
  PHOTO_FRAMES,
  PHOTO_ITEM_ANIMATIONS,
  TEXT_COLOR_PRESETS,
  VIET_BANKS,
  WEDDING_THEMES,
} from '../data/themes';
import type {
  AnimationTiming,
  GalleryPhoto,
  PhotoEffectStyle,
  PhotoItemAnimation,
  ThemeId,
  TypographySettings,
  WeddingInvitation,
} from '../types/invitation';
import { compressImageFile } from '../utils/imageUtils';
import { ImageCropModal } from './ImageCropModal';
import type { PreviewFocusSection } from './InvitationPreview';

export type EditorTab = 'style' | 'effects' | 'content' | 'gallery' | 'music' | 'gift';

interface EditorPanelProps {
  invitation: WeddingInvitation;
  activeTab: EditorTab;
  onTabChange: (tab: EditorTab) => void;
  onChange: (updater: (prev: WeddingInvitation) => WeddingInvitation) => void;
  onOpenAudioStudio: () => void;
  onQuickUploadAudio?: (file: File) => void;
  onTestOpenCeremony?: () => void;
  onReplayAnimations?: () => void;
  onFocusPreview?: (section: PreviewFocusSection, force?: boolean) => void;
  onOpenGuestDashboard?: () => void;
}

const TABS: { id: EditorTab; label: string; icon: React.ReactNode }[] = [
  { id: 'style', label: 'Mẫu cưới', icon: <Palette size={15} /> },
  { id: 'effects', label: 'Hiệu ứng', icon: <Sparkles size={15} /> },
  { id: 'content', label: 'Hai họ & Lễ', icon: <BookOpen size={15} /> },
  { id: 'gallery', label: 'Ảnh & Kể', icon: <ImageIcon size={15} /> },
  { id: 'music', label: 'Nhạc cưới', icon: <Music size={15} /> },
  { id: 'gift', label: 'Mừng & RSVP', icon: <Gift size={15} /> },
];

const THEME_CATEGORIES = [
  'Tất cả',
  'Truyền thống',
  'Cổ điển',
  'Lãng mạn',
  'Tạp chí',
  'Hiện đại',
] as const;

export const EditorPanel: React.FC<EditorPanelProps> = ({
  invitation,
  activeTab,
  onTabChange,
  onChange,
  onOpenAudioStudio,
  onQuickUploadAudio,
  onTestOpenCeremony,
  onReplayAnimations,
  onFocusPreview,
  onOpenGuestDashboard,
}) => {
  const heroUploadRef = useRef<HTMLInputElement | null>(null);
  const galleryUploadRef = useRef<HTMLInputElement | null>(null);
  const audioUploadRef = useRef<HTMLInputElement | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [themeCat, setThemeCat] = useState<(typeof THEME_CATEGORIES)[number]>('Tất cả');
  const [templateSearch, setTemplateSearch] = useState('');
  const [effectsSubTab, setEffectsSubTab] = useState<
    'frame' | 'typography' | 'ceremony' | 'timing' | 'album'
  >('frame');
  const [contentSection, setContentSection] = useState<'couple' | 'event'>('couple');
  const [newPhotoAnim, setNewPhotoAnim] = useState<PhotoItemAnimation>('zoom-fade');
  const [animPreviewTick, setAnimPreviewTick] = useState(0);
  const [addingMilestone, setAddingMilestone] = useState(false);
  const [draftDate, setDraftDate] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftStory, setDraftStory] = useState('');
  const [cropRequest, setCropRequest] = useState<{
    src: string;
    target: 'hero' | { galleryId: string };
    title: string;
    aspect: number;
    shape: 'arch' | 'oval' | 'rect';
  } | null>(null);

  const activeThemeSpec = WEDDING_THEMES[invitation.themeId] || WEDDING_THEMES['nhat-binh-do'];
  const activeFrameSpec =
    PHOTO_FRAMES.find((f) => f.id === invitation.photoFrame) || PHOTO_FRAMES[1];
  const timing = normalizeAnimationTiming(invitation.animationTiming);
  const typography = normalizeTypography(invitation.typography);

  const updateTiming = (patch: Partial<AnimationTiming>) => {
    onChange((prev) => ({
      ...prev,
      animationTiming: {
        ...normalizeAnimationTiming(prev.animationTiming),
        ...patch,
      },
    }));
  };

  const updateTypography = (patch: Partial<TypographySettings>) => {
    onChange((prev) => ({
      ...prev,
      typography: {
        ...normalizeTypography(prev.typography),
        ...patch,
      },
    }));
  };

  const handleSelectTheme = (tid: ThemeId) => {
    const spec = WEDDING_THEMES[tid];
    onChange((prev) => ({
      ...prev,
      themeId: tid,
      photoFrame: spec.defaultFrame,
      photoEffect: spec.defaultPhotoEffect,
      photoFilter: spec.defaultPhotoFilter,
      galleryLayout: spec.defaultGalleryLayout,
      atmosphere: spec.defaultAtmosphere,
      openingAnimation: spec.defaultOpening,
      closingEffect: spec.defaultClosing,
      petalsEnabled: spec.defaultAtmosphere !== 'none',
    }));
    setTemplatePickerOpen(false);
    onFocusPreview?.('hero');
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
      reader.readAsDataURL(file);
    });

  const handleHeroUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadBusy(true);
    try {
      const rawUrl = await readFileAsDataUrl(file);
      setCropRequest({
        src: rawUrl,
        target: 'hero',
        title: `Căn chỉnh ảnh bìa (${activeFrameSpec.label})`,
        aspect: activeFrameSpec.aspect,
        shape: activeFrameSpec.shape || 'rect',
      });
    } catch {
      const compressed = await compressImageFile(file, 1280, 0.84);
      onChange((prev) => ({ ...prev, heroPhoto: compressed }));
    } finally {
      setUploadBusy(false);
    }
  };

  const handleGalleryUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadBusy(true);
    try {
      const fileArr = Array.from(files).slice(0, 6);
      // If user uploads 1 single photo, open the cropper right away for effortless framing!
      if (fileArr.length === 1) {
        const rawUrl = await readFileAsDataUrl(fileArr[0]);
        const newId = `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const caption = fileArr[0].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
        onChange((prev) => ({
          ...prev,
          gallery: [
            ...prev.gallery,
            { id: newId, url: rawUrl, caption, animation: newPhotoAnim },
          ].slice(0, 12),
        }));
        setCropRequest({
          src: rawUrl,
          target: { galleryId: newId },
          title: 'Căn chỉnh & Cắt ảnh Album',
          aspect: 4 / 5,
          shape: 'rect',
        });
        return;
      }

      const newItems: GalleryPhoto[] = [];
      for (const file of fileArr) {
        const compressed = await compressImageFile(file, 1120, 0.8);
        newItems.push({
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          url: compressed,
          caption: file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' '),
          animation: newPhotoAnim,
        });
      }
      onChange((prev) => ({
        ...prev,
        gallery: [...prev.gallery, ...newItems].slice(0, 12),
      }));
    } finally {
      setUploadBusy(false);
    }
  };

  const allThemeIds = Object.keys(WEDDING_THEMES) as ThemeId[];
  const visibleThemes = allThemeIds.filter((tid) => {
    const t = WEDDING_THEMES[tid];
    if (themeCat !== 'Tất cả' && t.category !== themeCat) return false;
    const q = templateSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.subtitle.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q)
    );
  });

  return (
    <aside className="editor-panel" aria-label="Bảng tùy chỉnh thiệp cưới">
      <nav className="editor-tabs" aria-label="Các mục chỉnh sửa">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            id={`tab-${tab.id}`}
            className={`editor-tab-btn ${activeTab === tab.id ? 'is-active' : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      <div className="editor-scroll-body">
        {/* TAB 1: COLLAPSIBLE 36-TEMPLATE VISUAL GALLERY + QUICK COVER SETTINGS */}
        {activeTab === 'style' && (
          <div className="editor-section-stack compact-stack">
            <div className="editor-group template-dropdown-group">
              <button
                type="button"
                id="template-dropdown-trigger"
                className={`template-dropdown-trigger ${templatePickerOpen ? 'is-open' : ''}`}
                aria-expanded={templatePickerOpen}
                onClick={() => setTemplatePickerOpen((v) => !v)}
              >
                <div className="template-trigger-left">
                  <div className="theme-swatches">
                    {activeThemeSpec.swatches.map((hex, i) => (
                      <span key={i} style={{ backgroundColor: hex }} />
                    ))}
                  </div>
                  <div className="template-trigger-meta">
                    <small>Mẫu đang chọn • {activeThemeSpec.category}</small>
                    <strong>{activeThemeSpec.name}</strong>
                  </div>
                </div>
                <span className="template-trigger-cta">
                  <span>{templatePickerOpen ? 'Đóng' : `Đổi mẫu (${allThemeIds.length})`}</span>
                  {templatePickerOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </span>
              </button>
            </div>

            {templatePickerOpen &&
              createPortal(
                <div
                  className="template-sheet-backdrop"
                  onClick={() => setTemplatePickerOpen(false)}
                  role="dialog"
                  aria-modal="true"
                  aria-label="Chọn mẫu thiệp cưới"
                >
                  <div
                    className="template-sheet-modal template-gallery-modal"
                    id="template-dropdown-drawer"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="template-sheet-head">
                      <div>
                        <strong>Thư viện {allThemeIds.length} Mẫu Thiệp Cưới Dophin</strong>
                        <small>Xem trực quan từng mẫu thiệp — chạm vào mẫu để áp dụng ngay</small>
                      </div>
                      <button
                        type="button"
                        className="modal-close-btn"
                        style={{ position: 'static' }}
                        onClick={() => setTemplatePickerOpen(false)}
                        aria-label="Đóng danh sách mẫu"
                      >
                        <X size={17} />
                      </button>
                    </div>

                    <div className="template-gallery-toolbar">
                      <div className="template-search-box">
                        <Search size={14} />
                        <input
                          type="text"
                          id="template-search-input"
                          placeholder="Tìm theo tên mẫu hoặc phong cách (ví dụ: phong bì, biển, tạp chí)..."
                          value={templateSearch}
                          onChange={(e) => setTemplateSearch(e.target.value)}
                        />
                        {templateSearch && (
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 22, height: 22 }}
                            onClick={() => setTemplateSearch('')}
                            aria-label="Xóa tìm kiếm"
                          >
                            <X size={12} />
                          </button>
                        )}
                      </div>

                      <div className="category-filter-row template-sheet-cats">
                        {THEME_CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            className={`cat-pill ${themeCat === cat ? 'is-active' : ''}`}
                            onClick={() => setThemeCat(cat)}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="template-visual-grid template-sheet-grid">
                      {visibleThemes.map((tid) => {
                        const t = WEDDING_THEMES[tid];
                        const visual = getThemePreviewVisual(tid);
                        const isSelected = invitation.themeId === tid;
                        return (
                          <button
                            key={tid}
                            type="button"
                            id={`theme-card-${tid}`}
                            className={`tpl-poster-card ${isSelected ? 'is-active' : ''}`}
                            onClick={() => handleSelectTheme(tid)}
                          >
                            <div
                              className={`tpl-poster-stage is-${visual.kind}`}
                              style={{
                                background: t.vars.bg,
                                color: t.vars.ink,
                                ['--tpl-accent' as string]: t.vars.accent,
                                ['--tpl-env' as string]: t.vars.envelopeBg,
                                ['--tpl-seal' as string]: t.vars.sealBg,
                                ['--tpl-gold' as string]: t.vars.gold,
                              }}
                            >
                              <span className="tpl-poster-badge">{t.category}</span>
                              {isSelected && (
                                <span className="tpl-poster-selected-check" aria-label="Đang chọn">
                                  <Check size={12} />
                                </span>
                              )}

                              {visual.kind === 'magazine' ? (
                                <>
                                  <img
                                    src={visual.photo}
                                    alt={t.name}
                                    loading="lazy"
                                    className="tpl-poster-full-img"
                                  />
                                  <div className="tpl-poster-mag-overlay">
                                    <small>WEDDING INVITATION</small>
                                    <strong style={{ fontFamily: t.fonts.display }}>
                                      {invitation.groomShort} &amp; {invitation.brideShort}
                                    </strong>
                                  </div>
                                </>
                              ) : visual.kind === 'envelope' ? (
                                <div className="tpl-poster-env-wrap">
                                  <span
                                    className="tpl-poster-mini-title"
                                    style={{ fontFamily: t.fonts.script, color: t.vars.accent }}
                                  >
                                    Save the Date
                                  </span>
                                  <div className="tpl-poster-env-photo-peek">
                                    <img src={visual.photo} alt={t.name} loading="lazy" />
                                  </div>
                                  <div
                                    className="tpl-poster-env-body"
                                    style={{ background: t.vars.envelopeBg }}
                                  >
                                    <div
                                      className="tpl-poster-env-flap"
                                      style={{ borderTopColor: t.vars.envelopeFlap }}
                                    />
                                    <span
                                      className="tpl-poster-env-seal"
                                      style={{ background: t.vars.sealBg }}
                                    />
                                  </div>
                                  <span className="tpl-poster-mini-sub">
                                    {invitation.groomShort} &amp; {invitation.brideShort}
                                  </span>
                                </div>
                              ) : (
                                <div className="tpl-poster-framed-wrap">
                                  <span
                                    className="tpl-poster-mini-title"
                                    style={{ fontFamily: t.fonts.display, color: t.vars.accent }}
                                  >
                                    {invitation.groomShort} &amp; {invitation.brideShort}
                                  </span>
                                  <div
                                    className={`tpl-poster-photo-box is-${visual.kind}`}
                                    style={{ borderColor: t.vars.border }}
                                  >
                                    <img src={visual.photo} alt={t.name} loading="lazy" />
                                  </div>
                                  <div className="tpl-poster-swatches-mini">
                                    {t.swatches.map((hex, i) => (
                                      <span key={i} style={{ backgroundColor: hex }} />
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            <div className="tpl-poster-meta">
                              <strong>{t.name}</strong>
                              <small>{t.subtitle}</small>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>,
                document.body
              )}

            <div className="editor-group">
              <h2 className="editor-group-title">Cài đặt nhanh bìa thiệp</h2>
              <div className="form-grid-2">
                <label className="form-field">
                  <span>Nghi thức</span>
                  <select
                    value={invitation.ceremonyType}
                    onFocus={() => onFocusPreview?.('hero')}
                    onChange={(e) => {
                      onChange((prev) => ({
                        ...prev,
                        ceremonyType: e.target.value as WeddingInvitation['ceremonyType'],
                      }));
                      onFocusPreview?.('hero');
                    }}
                  >
                    <option value="Lễ Thành Hôn">Lễ Thành Hôn</option>
                    <option value="Lễ Vu Quy">Lễ Vu Quy</option>
                    <option value="Tiệc Báo Hỷ">Tiệc Báo Hỷ</option>
                  </select>
                </label>

                <label className="form-field">
                  <span>Thân mời (Bìa)</span>
                  <input
                    type="text"
                    placeholder="Gia đình Anh Tuấn..."
                    value={invitation.guestSalutation || ''}
                    onFocus={() => onFocusPreview?.('opening')}
                    onChange={(e) => {
                      onChange((prev) => ({ ...prev, guestSalutation: e.target.value }));
                    }}
                  />
                </label>
              </div>

              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={invitation.envelopeEnabled}
                  onChange={(e) => {
                    onChange((prev) => ({ ...prev, envelopeEnabled: e.target.checked }));
                    onFocusPreview?.(e.target.checked ? 'opening' : 'hero');
                  }}
                />
                <span>Bật hiệu ứng mở thiệp khi khách bấm link</span>
              </label>

              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={invitation.autoScrollOnOpen !== false}
                  onChange={(e) =>
                    onChange((prev) => ({ ...prev, autoScrollOnOpen: e.target.checked }))
                  }
                />
                <span>Tự động cuộn mượt sau khi mở thiệp (vẫn vuốt tay tự do)</span>
              </label>
            </div>
          </div>
        )}

        {/* TAB 2: COMPACT 5-PART EFFECTS, TYPOGRAPHY, LUXURY FRAMES & ANIMATION TIMING */}
        {activeTab === 'effects' && (
          <div className="editor-section-stack compact-stack">
            <div className="segmented-inline segmented-5">
              <button
                type="button"
                className={effectsSubTab === 'frame' ? 'is-active' : ''}
                onClick={() => {
                  setEffectsSubTab('frame');
                  onFocusPreview?.('hero');
                }}
              >
                Khung ảnh
              </button>
              <button
                type="button"
                id="effects-typography-tab-btn"
                className={effectsSubTab === 'typography' ? 'is-active' : ''}
                onClick={() => {
                  setEffectsSubTab('typography');
                  onFocusPreview?.('hero');
                }}
              >
                <Type size={12} style={{ marginRight: 2, verticalAlign: '-1px' }} />
                Chữ &amp; Màu
              </button>
              <button
                type="button"
                id="effects-ceremony-tab-btn"
                className={effectsSubTab === 'ceremony' ? 'is-active' : ''}
                onClick={() => {
                  setEffectsSubTab('ceremony');
                  onFocusPreview?.('opening');
                }}
              >
                Mở &amp; Kết
              </button>
              <button
                type="button"
                id="effects-timing-tab-btn"
                className={effectsSubTab === 'timing' ? 'is-active' : ''}
                onClick={() => {
                  setEffectsSubTab('timing');
                  onFocusPreview?.('hero');
                }}
              >
                <Clock size={12} style={{ marginRight: 2, verticalAlign: '-1px' }} />
                Thời gian
              </button>
              <button
                type="button"
                id="effects-album-tab-btn"
                className={effectsSubTab === 'album' ? 'is-active' : ''}
                onClick={() => {
                  setEffectsSubTab('album');
                  onFocusPreview?.('gallery');
                }}
              >
                Album
              </button>
            </div>

            {effectsSubTab === 'typography' && (
              <>
                <div className="editor-group">
                  <div className="editor-group-head">
                    <h2 className="editor-group-title">Kiểu chữ (Font Việt hóa)</h2>
                    <Type size={15} style={{ color: 'var(--crimson)' }} />
                  </div>
                  <div className="choice-card-grid">
                    {FONT_PAIR_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        id={`font-pair-${opt.id}`}
                        className={`choice-card ${typography.fontPair === opt.id ? 'is-active' : ''}`}
                        onClick={() => {
                          updateTypography({ fontPair: opt.id });
                          onFocusPreview?.('hero');
                        }}
                      >
                        <strong style={opt.display ? { fontFamily: opt.display } : undefined}>
                          {opt.label}
                        </strong>
                        <small>{opt.desc}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="editor-group">
                  <div className="timing-slider-head">
                    <h2 className="editor-group-title" style={{ margin: 0 }}>
                      Kích thước chữ toàn thiệp
                    </h2>
                    <strong className="mono">{Math.round(typography.fontScale * 100)}%</strong>
                  </div>
                  <input
                    type="range"
                    id="typography-scale-slider"
                    min={0.85}
                    max={1.3}
                    step={0.05}
                    value={typography.fontScale}
                    onChange={(e) => updateTypography({ fontScale: Number(e.target.value) })}
                    className="studio-range"
                  />
                  <div className="typo-size-pills">
                    {[
                      { label: 'Nhỏ (90%)', val: 0.9 },
                      { label: 'Chuẩn (100%)', val: 1.0 },
                      { label: 'Lớn (110%)', val: 1.1 },
                      { label: 'Rất lớn (120%)', val: 1.2 },
                    ].map((p) => (
                      <button
                        key={p.val}
                        type="button"
                        className={`cat-pill ${Math.abs(typography.fontScale - p.val) < 0.02 ? 'is-active' : ''}`}
                        onClick={() => updateTypography({ fontScale: p.val })}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="editor-group">
                  <div className="editor-group-head">
                    <h2 className="editor-group-title">Màu chữ tiêu đề &amp; nội dung</h2>
                    {(typography.titleColor || typography.bodyColor) && (
                      <button
                        type="button"
                        className="inline-link-btn"
                        onClick={() => updateTypography({ titleColor: '', bodyColor: '' })}
                      >
                        Khôi phục theo mẫu
                      </button>
                    )}
                  </div>

                  <div className="typo-color-presets">
                    {TEXT_COLOR_PRESETS.map((preset) => {
                      const active =
                        (typography.titleColor || '') === preset.title &&
                        (typography.bodyColor || '') === preset.body;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          className={`typo-preset-chip ${active ? 'is-active' : ''}`}
                          onClick={() =>
                            updateTypography({ titleColor: preset.title, bodyColor: preset.body })
                          }
                        >
                          <span
                            className="typo-preset-dot"
                            style={{ backgroundColor: preset.title || activeThemeSpec.vars.accent }}
                          />
                          <span>{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="form-grid-2" style={{ marginTop: 6 }}>
                    <label className="form-field">
                      <span>Màu tên &amp; tiêu đề</span>
                      <div className="color-picker-row">
                        <input
                          type="color"
                          id="typography-title-color"
                          value={typography.titleColor || activeThemeSpec.vars.accent}
                          onChange={(e) => updateTypography({ titleColor: e.target.value })}
                        />
                        <span className="mono">
                          {(typography.titleColor || activeThemeSpec.vars.accent).toUpperCase()}
                        </span>
                      </div>
                    </label>

                    <label className="form-field">
                      <span>Màu chữ nội dung</span>
                      <div className="color-picker-row">
                        <input
                          type="color"
                          id="typography-body-color"
                          value={typography.bodyColor || activeThemeSpec.vars.ink}
                          onChange={(e) => updateTypography({ bodyColor: e.target.value })}
                        />
                        <span className="mono">
                          {(typography.bodyColor || activeThemeSpec.vars.ink).toUpperCase()}
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              </>
            )}

            {effectsSubTab === 'frame' && (
              <>
                <div className="editor-group">
                  <h2 className="editor-group-title">14 Khung ảnh sang trọng</h2>
                  <div className="choice-card-grid">
                    {PHOTO_FRAMES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        id={`frame-${item.id}`}
                        className={`choice-card ${invitation.photoFrame === item.id ? 'is-active' : ''}`}
                        onClick={() => {
                          onChange((prev) => ({ ...prev, photoFrame: item.id }));
                          onFocusPreview?.('hero');
                        }}
                      >
                        <strong>{item.label}</strong>
                        <small>{item.desc}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Chuyển động ảnh &amp; Màu phim</h2>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Hiệu ứng ảnh</span>
                      <select
                        value={invitation.photoEffect}
                        onChange={(e) => {
                          onChange((prev) => ({
                            ...prev,
                            photoEffect: e.target.value as PhotoEffectStyle,
                          }));
                          onFocusPreview?.('hero');
                        }}
                      >
                        {PHOTO_EFFECTS.map((ef) => (
                          <option key={ef.id} value={ef.id}>
                            {ef.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="form-field">
                      <span>Bộ lọc màu</span>
                      <select
                        value={invitation.photoFilter}
                        onChange={(e) => {
                          onChange((prev) => ({
                            ...prev,
                            photoFilter: e.target.value as WeddingInvitation['photoFilter'],
                          }));
                          onFocusPreview?.('hero');
                        }}
                      >
                        {PHOTO_FILTERS.map((fl) => (
                          <option key={fl.id} value={fl.id}>
                            {fl.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              </>
            )}

            {effectsSubTab === 'ceremony' && (
              <>
                <div className="editor-group">
                  <h2 className="editor-group-title">Hiệu ứng mở thiệp (6 kiểu)</h2>
                  <div className="choice-card-grid">
                    {OPENING_ANIMATIONS.map((item) => {
                      const activeOpening =
                        invitation.openingAnimation ||
                        WEDDING_THEMES[invitation.themeId]?.defaultOpening ||
                        'petal-burst';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          id={`opening-${item.id}`}
                          className={`choice-card ${activeOpening === item.id ? 'is-active' : ''}`}
                          onClick={() => {
                            onChange((prev) => ({
                              ...prev,
                              envelopeEnabled: true,
                              openingAnimation: item.id,
                            }));
                            onFocusPreview?.('opening', true);
                          }}
                        >
                          <strong>{item.label}</strong>
                          <small>{item.desc}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Hiệu ứng kết thúc (4 kiểu)</h2>
                  <div className="choice-card-grid">
                    {CLOSING_EFFECTS.map((item) => {
                      const activeClosing =
                        invitation.closingEffect ||
                        WEDDING_THEMES[invitation.themeId]?.defaultClosing ||
                        'golden-sparks';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          id={`closing-${item.id}`}
                          className={`choice-card ${activeClosing === item.id ? 'is-active' : ''}`}
                          onClick={() => {
                            onChange((prev) => ({ ...prev, closingEffect: item.id }));
                            onFocusPreview?.('closing', true);
                          }}
                        >
                          <strong>{item.label}</strong>
                          <small>{item.desc}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {effectsSubTab === 'timing' && (
              <div className="editor-group">
                <div className="editor-group-head">
                  <h2 className="editor-group-title">Cài đặt thời gian Animation</h2>
                  <Clock size={15} style={{ color: 'var(--crimson)' }} />
                </div>

                <div className="timing-preset-row">
                  {ANIMATION_TIMING_PRESETS.map((preset) => {
                    const isMatch =
                      Math.abs(timing.openingSec - preset.timing.openingSec) < 0.05 &&
                      Math.abs(timing.revealSec - preset.timing.revealSec) < 0.05;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        id={`timing-preset-${preset.id}`}
                        className={`timing-preset-btn ${isMatch ? 'is-active' : ''}`}
                        onClick={() => updateTiming(preset.timing)}
                      >
                        <strong>{preset.label}</strong>
                        <small>{preset.desc}</small>
                      </button>
                    );
                  })}
                </div>

                <div className="timing-sliders-stack">
                  <label className="timing-slider-field">
                    <div className="timing-slider-head">
                      <span>Thời gian mở thiệp</span>
                      <strong className="mono">{timing.openingSec.toFixed(1)}s</strong>
                    </div>
                    <input
                      type="range"
                      id="slider-opening-sec"
                      min={0.8}
                      max={4.5}
                      step={0.1}
                      value={timing.openingSec}
                      onChange={(e) => updateTiming({ openingSec: Number(e.target.value) })}
                    />
                  </label>

                  <label className="timing-slider-field">
                    <div className="timing-slider-head">
                      <span>Thời gian hiện chữ &amp; cuộn mục</span>
                      <strong className="mono">{timing.revealSec.toFixed(1)}s</strong>
                    </div>
                    <input
                      type="range"
                      id="slider-reveal-sec"
                      min={0.5}
                      max={3.5}
                      step={0.1}
                      value={timing.revealSec}
                      onChange={(e) => updateTiming({ revealSec: Number(e.target.value) })}
                    />
                  </label>

                  <label className="timing-slider-field">
                    <div className="timing-slider-head">
                      <span>Chu kỳ chuyển động ảnh</span>
                      <strong className="mono">{Math.round(timing.photoSec)}s</strong>
                    </div>
                    <input
                      type="range"
                      id="slider-photo-sec"
                      min={6}
                      max={30}
                      step={1}
                      value={timing.photoSec}
                      onChange={(e) => updateTiming({ photoSec: Number(e.target.value) })}
                    />
                  </label>

                  <label className="timing-slider-field">
                    <div className="timing-slider-head">
                      <span>Độ trễ trước khi tự động cuộn</span>
                      <strong className="mono">{timing.autoScrollDelaySec.toFixed(1)}s</strong>
                    </div>
                    <input
                      type="range"
                      id="slider-scroll-delay-sec"
                      min={0.5}
                      max={6.0}
                      step={0.5}
                      value={timing.autoScrollDelaySec}
                      onChange={(e) => updateTiming({ autoScrollDelaySec: Number(e.target.value) })}
                    />
                  </label>

                  <label className="timing-slider-field">
                    <div className="timing-slider-head">
                      <span>Tốc độ tự động cuộn</span>
                      <strong className="mono">
                        {timing.autoScrollSpeed <= 0.5
                          ? 'Chậm dịu'
                          : timing.autoScrollSpeed >= 1.05
                            ? 'Nhanh'
                            : 'Vừa êm'}{' '}
                        ({timing.autoScrollSpeed.toFixed(2)}x)
                      </strong>
                    </div>
                    <input
                      type="range"
                      id="slider-scroll-speed"
                      min={0.25}
                      max={1.8}
                      step={0.05}
                      value={timing.autoScrollSpeed}
                      onChange={(e) => updateTiming({ autoScrollSpeed: Number(e.target.value) })}
                    />
                  </label>
                </div>

                <div className="timing-test-actions">
                  {onTestOpenCeremony && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={onTestOpenCeremony}
                    >
                      <MailOpen size={14} />
                      <span>Thử mở thiệp</span>
                    </button>
                  )}
                  {onReplayAnimations && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={onReplayAnimations}
                    >
                      <RotateCcw size={14} />
                      <span>Phát lại hiệu ứng</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {effectsSubTab === 'album' && (
              <>
                <div className="editor-group">
                  <div className="editor-group-head">
                    <h2 className="editor-group-title">Kiểu hiển thị Album ảnh</h2>
                    <Layers size={16} style={{ color: 'var(--crimson)' }} />
                  </div>
                  <div className="choice-card-grid">
                    {GALLERY_LAYOUTS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        id={`gallery-mode-${item.id}`}
                        className={`choice-card ${
                          invitation.galleryLayout === item.id ? 'is-active' : ''
                        }`}
                        onClick={() => {
                          onChange((prev) => ({ ...prev, galleryLayout: item.id }));
                          onFocusPreview?.('gallery');
                        }}
                      >
                        <strong>{item.label}</strong>
                        <small>{item.desc}</small>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Hiệu ứng không gian nền</h2>
                  <div className="atmos-pill-row">
                    {ATMOSPHERE_STYLES.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`cat-pill ${invitation.atmosphere === item.id ? 'is-active' : ''}`}
                        onClick={() => {
                          onChange((prev) => ({
                            ...prev,
                            atmosphere: item.id,
                            petalsEnabled: item.id !== 'none',
                          }));
                          onFocusPreview?.('hero');
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: COUPLE & EVENT CONTENT */}
        {activeTab === 'content' && (
          <div className="editor-section-stack">
            <div className="segmented-inline">
              <button
                type="button"
                id="content-couple-subtab"
                className={contentSection === 'couple' ? 'is-active' : ''}
                onClick={() => {
                  setContentSection('couple');
                  onFocusPreview?.('family');
                }}
              >
                Cô dâu &amp; Chú rể
              </button>
              <button
                type="button"
                id="content-event-subtab"
                className={contentSection === 'event' ? 'is-active' : ''}
                onClick={() => {
                  setContentSection('event');
                  onFocusPreview?.('event');
                }}
              >
                Thời gian &amp; Địa điểm
              </button>
            </div>

            {contentSection === 'couple' ? (
              <>
                <div className="editor-group">
                  <h2 className="editor-group-title">Thông tin Chú Rể &amp; Nhà Trai</h2>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Họ tên đầy đủ Chú Rể</span>
                      <input
                        type="text"
                        value={invitation.groomName}
                        onFocus={() => onFocusPreview?.('family')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, groomName: e.target.value }))
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Tên hiển thị bìa thiệp</span>
                      <input
                        type="text"
                        value={invitation.groomShort}
                        onFocus={() => onFocusPreview?.('hero')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, groomShort: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Thứ bậc</span>
                      <input
                        type="text"
                        value={invitation.groomOrder}
                        onFocus={() => onFocusPreview?.('family')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, groomOrder: e.target.value }))
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Song thân Nhà Trai</span>
                      <input
                        type="text"
                        value={invitation.groomParents}
                        onFocus={() => onFocusPreview?.('family')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, groomParents: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Thông tin Cô Dâu &amp; Nhà Gái</h2>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Họ tên đầy đủ Cô Dâu</span>
                      <input
                        type="text"
                        value={invitation.brideName}
                        onFocus={() => onFocusPreview?.('family')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, brideName: e.target.value }))
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Tên hiển thị bìa thiệp</span>
                      <input
                        type="text"
                        value={invitation.brideShort}
                        onFocus={() => onFocusPreview?.('hero')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, brideShort: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Thứ bậc</span>
                      <input
                        type="text"
                        value={invitation.brideOrder}
                        onFocus={() => onFocusPreview?.('family')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, brideOrder: e.target.value }))
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Song thân Nhà Gái</span>
                      <input
                        type="text"
                        value={invitation.brideParents}
                        onFocus={() => onFocusPreview?.('family')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, brideParents: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Lời đề từ &amp; Ngỏ ý</h2>
                  <label className="form-field">
                    <span>Câu trích dẫn bìa thiệp</span>
                    <textarea
                      rows={2}
                      value={invitation.openingQuote}
                      onFocus={() => onFocusPreview?.('hero')}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, openingQuote: e.target.value }))
                      }
                    />
                  </label>
                  <label className="form-field">
                    <span>Lời cảm ơn khách mời</span>
                    <textarea
                      rows={3}
                      value={invitation.coupleNote}
                      onFocus={() => onFocusPreview?.('family')}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, coupleNote: e.target.value }))
                      }
                    />
                  </label>
                </div>
              </>
            ) : (
              <>
                <div className="editor-group">
                  <h2 className="editor-group-title">Ngày giờ tổ chức</h2>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Ngày dương lịch</span>
                      <input
                        type="date"
                        value={invitation.eventDate}
                        onFocus={() => onFocusPreview?.('event')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, eventDate: e.target.value }))
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Ngày âm lịch</span>
                      <input
                        type="text"
                        value={invitation.lunarDate}
                        onFocus={() => onFocusPreview?.('event')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, lunarDate: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <div className="form-grid-2">
                    <label className="form-field">
                      <span>Giờ làm lễ</span>
                      <input
                        type="time"
                        value={invitation.ceremonyTime}
                        onFocus={() => onFocusPreview?.('event')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, ceremonyTime: e.target.value }))
                        }
                      />
                    </label>
                    <label className="form-field">
                      <span>Giờ khai tiệc</span>
                      <input
                        type="time"
                        value={invitation.banquetTime}
                        onFocus={() => onFocusPreview?.('event')}
                        onChange={(e) =>
                          onChange((prev) => ({ ...prev, banquetTime: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Địa điểm tổ chức</h2>
                  <label className="form-field">
                    <span>Tên nhà hàng / Trung tâm tiệc cưới</span>
                    <input
                      type="text"
                      value={invitation.venueName}
                      onFocus={() => onFocusPreview?.('event')}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, venueName: e.target.value }))
                      }
                    />
                  </label>
                  <label className="form-field">
                    <span>Sảnh tiệc / Tầng</span>
                    <input
                      type="text"
                      value={invitation.venueHall}
                      onFocus={() => onFocusPreview?.('event')}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, venueHall: e.target.value }))
                      }
                    />
                  </label>
                  <label className="form-field">
                    <span>Địa chỉ chi tiết</span>
                    <input
                      type="text"
                      value={invitation.venueAddress}
                      onFocus={() => onFocusPreview?.('event')}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, venueAddress: e.target.value }))
                      }
                    />
                  </label>
                  <label className="form-field">
                    <span>Liên kết Google Maps</span>
                    <input
                      type="url"
                      value={invitation.mapUrl}
                      onFocus={() => onFocusPreview?.('event')}
                      onChange={(e) => onChange((prev) => ({ ...prev, mapUrl: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Gợi ý trang phục (Dress Code)</h2>
                  <label className="form-field">
                    <span>Ghi chú trang phục</span>
                    <textarea
                      rows={2}
                      value={invitation.dressCodeNote}
                      onFocus={() => onFocusPreview?.('event')}
                      onChange={(e) =>
                        onChange((prev) => ({ ...prev, dressCodeNote: e.target.value }))
                      }
                    />
                  </label>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 4: GALLERY & LOVE STORY */}
        {activeTab === 'gallery' && (
          <div className="editor-section-stack">
            <div className="editor-group">
              <h2 className="editor-group-title">Ảnh bìa chính &amp; Hiệu ứng</h2>
              <div className="hero-upload-row">
                <img src={invitation.heroPhoto} alt="Ảnh bìa" className="hero-thumb" />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <input
                    ref={heroUploadRef}
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      void handleHeroUpload(e.target.files?.[0]);
                      e.target.value = '';
                      onFocusPreview?.('hero');
                    }}
                  />
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        onFocusPreview?.('hero');
                        heroUploadRef.current?.click();
                      }}
                      disabled={uploadBusy}
                    >
                      <Upload size={14} />
                      <span>{uploadBusy ? 'Đang xử lý...' : 'Tải ảnh lên'}</span>
                    </button>
                    <button
                      type="button"
                      id="crop-hero-photo-btn"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        onFocusPreview?.('hero');
                        setCropRequest({
                          src: invitation.heroPhoto,
                          target: 'hero',
                          title: `Căn chỉnh ảnh bìa (${activeFrameSpec.label})`,
                          aspect: activeFrameSpec.aspect,
                          shape: activeFrameSpec.shape || 'rect',
                        });
                      }}
                    >
                      <Crop size={14} />
                      <span>Cắt &amp; Căn ảnh</span>
                    </button>
                  </div>
                  <label className="form-field">
                    <span>Hiệu ứng ảnh bìa</span>
                    <select
                      id="hero-photo-anim-select"
                      value={invitation.photoEffect}
                      onFocus={() => onFocusPreview?.('hero')}
                      onChange={(e) => {
                        onChange((prev) => ({
                          ...prev,
                          photoEffect: e.target.value as PhotoEffectStyle,
                        }));
                        onFocusPreview?.('hero');
                      }}
                    >
                      {PHOTO_EFFECTS.map((ef) => (
                        <option key={ef.id} value={ef.id}>
                          {ef.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <label className="form-field">
                <span>Hoặc dán link ảnh trực tuyến (https://... để hiện trên mọi máy khi chia sẻ)</span>
                <input
                  type="url"
                  placeholder="https://i.ibb.co/... hoặc link Cloudinary/Google Photos"
                  value={invitation.heroPhoto.startsWith('http') ? invitation.heroPhoto : ''}
                  onFocus={() => onFocusPreview?.('hero')}
                  onChange={(e) => {
                    const url = e.target.value.trim();
                    if (url) onChange((prev) => ({ ...prev, heroPhoto: url }));
                  }}
                />
              </label>
            </div>

            <div className="editor-group">
              <div className="editor-group-head">
                <h2 className="editor-group-title">Album ảnh cưới ({invitation.gallery.length})</h2>
                <input
                  ref={galleryUploadRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    void handleGalleryUpload(e.target.files);
                    e.target.value = '';
                    onFocusPreview?.('gallery');
                  }}
                />
                <button
                  type="button"
                  id="add-gallery-photo-btn"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onFocusPreview?.('gallery');
                    galleryUploadRef.current?.click();
                  }}
                  disabled={uploadBusy}
                >
                  <Plus size={14} />
                  <span>{uploadBusy ? 'Đang tải...' : 'Thêm ảnh'}</span>
                </button>
              </div>

              {/* Animation Picker When Adding New Photos + Live Mini Preview */}
              <div className="upload-anim-box">
                <label className="form-field">
                  <span>
                    <Sparkles size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                    Hiệu ứng animation khi thêm ảnh mới
                  </span>
                  <select
                    id="new-photo-anim-select"
                    value={newPhotoAnim}
                    onFocus={() => onFocusPreview?.('gallery')}
                    onChange={(e) => {
                      setNewPhotoAnim(e.target.value as PhotoItemAnimation);
                      setAnimPreviewTick((t) => t + 1);
                    }}
                  >
                    {PHOTO_ITEM_ANIMATIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label} — {opt.desc}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="anim-mini-preview-row" id="new-photo-anim-preview">
                  <div className="anim-mini-preview-stage">
                    <div
                      key={`${newPhotoAnim}-${animPreviewTick}`}
                      className={`anim-mini-preview-card photo-item-anim-${
                        newPhotoAnim === 'inherit' ? 'zoom-fade' : newPhotoAnim
                      }`}
                    >
                      <img
                        src={invitation.gallery[0]?.url || invitation.heroPhoto}
                        alt="Xem trước hiệu ứng ảnh"
                      />
                    </div>
                  </div>
                  <div className="anim-mini-preview-info">
                    <strong>
                      Xem trước:{' '}
                      {PHOTO_ITEM_ANIMATIONS.find((o) => o.id === newPhotoAnim)?.label || 'Mặc định'}
                    </strong>
                    <small>
                      {PHOTO_ITEM_ANIMATIONS.find((o) => o.id === newPhotoAnim)?.desc ||
                        'Hiệu ứng áp dụng cho ảnh mới tải lên.'}
                    </small>
                    <button
                      type="button"
                      id="replay-photo-anim-preview-btn"
                      className="btn btn-secondary btn-sm"
                      style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      onClick={() => setAnimPreviewTick((t) => t + 1)}
                    >
                      <RotateCcw size={12} />
                      <span>Xem lại hiệu ứng</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="gallery-editor-list">
                {invitation.gallery.map((item) => (
                  <div key={item.id} className="gallery-editor-item is-enhanced">
                    <img src={item.url} alt={item.caption} />
                    <div className="gallery-item-fields">
                      <input
                        type="text"
                        value={item.caption}
                        placeholder="Chú thích ảnh..."
                        onFocus={() => onFocusPreview?.('gallery')}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            gallery: prev.gallery.map((g) =>
                              g.id === item.id ? { ...g, caption: e.target.value } : g
                            ),
                          }))
                        }
                      />
                      <select
                        className="gallery-item-anim-select"
                        aria-label="Hiệu ứng riêng cho ảnh này"
                        value={item.animation || 'inherit'}
                        onFocus={() => onFocusPreview?.('gallery')}
                        onChange={(e) => {
                          onChange((prev) => ({
                            ...prev,
                            gallery: prev.gallery.map((g) =>
                              g.id === item.id
                                ? { ...g, animation: e.target.value as PhotoItemAnimation }
                                : g
                            ),
                          }));
                          onFocusPreview?.('gallery');
                        }}
                      >
                        {PHOTO_ITEM_ANIMATIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            ✦ {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Cắt & căn chỉnh ảnh này"
                        onClick={() =>
                          setCropRequest({
                            src: item.url,
                            target: { galleryId: item.id },
                            title: 'Căn chỉnh & Cắt ảnh Album',
                            aspect: 4 / 5,
                            shape: 'rect',
                          })
                        }
                      >
                        <Crop size={14} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Xóa ảnh"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            gallery: prev.gallery.filter((g) => g.id !== item.id),
                          }))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="editor-group">
              <div className="editor-group-head">
                <h2 className="editor-group-title">Cột mốc chuyện tình</h2>
                <button
                  type="button"
                  id="add-story-milestone-btn"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    setAddingMilestone(true);
                    setDraftDate('');
                    setDraftTitle('');
                    setDraftStory('');
                    onFocusPreview?.('story');
                  }}
                >
                  <Plus size={14} />
                  <span>Thêm mốc</span>
                </button>
              </div>

              {addingMilestone && (
                <div className="new-milestone-draft-card" id="new-milestone-form">
                  <div className="new-milestone-draft-head">
                    <strong>Nhập cột mốc kỷ niệm mới</strong>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setAddingMilestone(false)}
                      aria-label="Đóng khung thêm mốc"
                    >
                      <X size={13} />
                    </button>
                  </div>
                  <label className="form-field">
                    <span>Thời gian (ví dụ: Tháng 05, 2027)</span>
                    <input
                      type="text"
                      id="draft-milestone-date"
                      autoFocus
                      placeholder="Tháng 05, 2027"
                      value={draftDate}
                      onChange={(e) => setDraftDate(e.target.value)}
                    />
                  </label>
                  <label className="form-field">
                    <span>Tiêu đề cột mốc</span>
                    <input
                      type="text"
                      id="draft-milestone-title"
                      placeholder="Ngày về chung một nhà..."
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                    />
                  </label>
                  <label className="form-field">
                    <span>Câu chuyện ngắn</span>
                    <textarea
                      id="draft-milestone-story"
                      rows={2}
                      placeholder="Kể lại khoảnh khắc đáng nhớ của hai bạn..."
                      value={draftStory}
                      onChange={(e) => setDraftStory(e.target.value)}
                    />
                  </label>
                  <div className="new-milestone-draft-actions">
                    <button
                      type="button"
                      id="save-new-milestone-btn"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        onChange((prev) => ({
                          ...prev,
                          story: [
                            ...prev.story,
                            {
                              id: `s-${Date.now()}`,
                              date: draftDate.trim() || 'Tháng 05, 2027',
                              title: draftTitle.trim() || 'Ngày về chung một nhà',
                              story:
                                draftStory.trim() || 'Kỷ niệm đẹp nhất bắt đầu từ hôm nay.',
                            },
                          ],
                        }));
                        setAddingMilestone(false);
                        onFocusPreview?.('story', true);
                      }}
                    >
                      <Check size={14} />
                      <span>Lưu cột mốc</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => setAddingMilestone(false)}
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              )}

              <div className="story-editor-list">
                {invitation.story.map((m) => (
                  <div key={m.id} className="story-editor-card">
                    <div className="story-editor-top">
                      <input
                        type="text"
                        value={m.date}
                        placeholder="Thời gian"
                        onFocus={() => onFocusPreview?.('story')}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            story: prev.story.map((s) =>
                              s.id === m.id ? { ...s, date: e.target.value } : s
                            ),
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            story: prev.story.filter((s) => s.id !== m.id),
                          }))
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={m.title}
                      placeholder="Tiêu đề cột mốc"
                      onFocus={() => onFocusPreview?.('story')}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          story: prev.story.map((s) =>
                            s.id === m.id ? { ...s, title: e.target.value } : s
                          ),
                        }))
                      }
                    />
                    <textarea
                      rows={2}
                      value={m.story}
                      placeholder="Kể lại khoảnh khắc đáng nhớ..."
                      onFocus={() => onFocusPreview?.('story')}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          story: prev.story.map((s) =>
                            s.id === m.id ? { ...s, story: e.target.value } : s
                          ),
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: MUSIC (SIMPLE 1-TAP AUDIO/VIDEO UPLOAD + TRIM) */}
        {activeTab === 'music' && (
          <div className="editor-section-stack">
            <div className="editor-group">
              <h2 className="editor-group-title">Nhạc nền thiệp cưới</h2>

              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={invitation.music.enabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      music: { ...prev.music, enabled: e.target.checked },
                    }))
                  }
                />
                <span>Bật nhạc nền trên thiệp cưới</span>
              </label>

              <input
                ref={audioUploadRef}
                id="quick-audio-video-upload"
                type="file"
                accept={MEDIA_ACCEPT_ATTR}
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file && onQuickUploadAudio) {
                    onQuickUploadAudio(file);
                  } else if (file) {
                    onOpenAudioStudio();
                  }
                }}
              />

              <div className="music-summary-card">
                <div className="music-summary-head">
                  <div className="music-disc-icon">
                    <Music size={18} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <strong>{invitation.music.title}</strong>
                    <small>
                      {invitation.music.artist} • {formatTime(invitation.music.duration)}
                      {invitation.music.sizeBytes ? ` (${formatFileSize(invitation.music.sizeBytes)})` : ''}
                    </small>
                  </div>
                </div>

                {invitation.music.audioUrl && (
                  <audio controls src={invitation.music.audioUrl} className="music-mini-player" />
                )}

                <div className="music-quick-actions">
                  <button
                    type="button"
                    id="quick-upload-music-btn"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={() => audioUploadRef.current?.click()}
                  >
                    <Upload size={15} />
                    <span>Chọn nhạc hoặc video (MP3, MP4, MOV...)</span>
                  </button>

                  <button
                    type="button"
                    id="open-audio-studio-inline"
                    className="btn btn-secondary"
                    style={{ width: '100%' }}
                    onClick={onOpenAudioStudio}
                  >
                    <Scissors size={15} />
                    <span>Cắt đoạn nhạc / Chọn nhạc mẫu</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: GIFT & RSVP */}
        {activeTab === 'gift' && (
          <div className="editor-section-stack">
            {onOpenGuestDashboard && (
              <div className="editor-group guest-dashboard-callout">
                <div className="editor-group-head">
                  <h2 className="editor-group-title">
                    Sổ Khách Mời &amp; Lời Chúc ({invitation.rsvps.length} RSVP •{' '}
                    {invitation.wishes.length} lời chúc)
                  </h2>
                </div>
                <p className="editor-group-desc">
                  Xem toàn bộ danh sách khách đã xác nhận tham dự, lời chúc phúc, xuất file Excel và kết nối Google Sheet miễn phí để tự động lưu mọi phản hồi từ điện thoại khách mời.
                </p>
                <button
                  type="button"
                  id="open-guest-dashboard-inline-btn"
                  className="btn btn-primary btn-sm"
                  style={{ width: '100%' }}
                  onClick={onOpenGuestDashboard}
                >
                  <Users size={15} />
                  <span>Mở Sổ Khách Mời &amp; Cài đặt Lưu Google Sheet</span>
                </button>
              </div>
            )}

            <div className="editor-group">
              <h2 className="editor-group-title">Tính năng tương tác khách mời</h2>
              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={invitation.rsvpEnabled}
                  onChange={(e) => {
                    onChange((prev) => ({ ...prev, rsvpEnabled: e.target.checked }));
                    if (e.target.checked) onFocusPreview?.('rsvp');
                  }}
                />
                <span>Cho phép khách Xác nhận tham dự (RSVP)</span>
              </label>
              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={invitation.guestbookEnabled}
                  onChange={(e) => {
                    onChange((prev) => ({ ...prev, guestbookEnabled: e.target.checked }));
                    if (e.target.checked) onFocusPreview?.('rsvp');
                  }}
                />
                <span>Hiển thị Sổ Lưu Bút gửi lời chúc</span>
              </label>
              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={invitation.giftEnabled}
                  onChange={(e) => {
                    onChange((prev) => ({ ...prev, giftEnabled: e.target.checked }));
                    if (e.target.checked) onFocusPreview?.('gift');
                  }}
                />
                <span>Hiển thị Hộp Mừng Cưới &amp; mã QR</span>
              </label>
            </div>

            {invitation.giftEnabled && (
              <>
                <div className="editor-group">
                  <h2 className="editor-group-title">Tài khoản Nhà Trai</h2>
                  <label className="form-field">
                    <span>Ngân hàng</span>
                    <select
                      value={invitation.groomGift.bankCode}
                      onFocus={() => onFocusPreview?.('gift')}
                      onChange={(e) => {
                        const bank = VIET_BANKS.find((b) => b.code === e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          groomGift: {
                            ...prev.groomGift,
                            bankCode: e.target.value,
                            bankName: bank?.name || e.target.value,
                          },
                        }));
                      }}
                    >
                      {VIET_BANKS.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Số tài khoản</span>
                    <input
                      type="text"
                      value={invitation.groomGift.accountNumber}
                      onFocus={() => onFocusPreview?.('gift')}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          groomGift: { ...prev.groomGift, accountNumber: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <label className="form-field">
                    <span>Chủ tài khoản</span>
                    <input
                      type="text"
                      value={invitation.groomGift.accountHolder}
                      onFocus={() => onFocusPreview?.('gift')}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          groomGift: { ...prev.groomGift, accountHolder: e.target.value },
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="editor-group">
                  <h2 className="editor-group-title">Tài khoản Nhà Gái</h2>
                  <label className="form-field">
                    <span>Ngân hàng</span>
                    <select
                      value={invitation.brideGift.bankCode}
                      onFocus={() => onFocusPreview?.('gift')}
                      onChange={(e) => {
                        const bank = VIET_BANKS.find((b) => b.code === e.target.value);
                        onChange((prev) => ({
                          ...prev,
                          brideGift: {
                            ...prev.brideGift,
                            bankCode: e.target.value,
                            bankName: bank?.name || e.target.value,
                          },
                        }));
                      }}
                    >
                      {VIET_BANKS.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field">
                    <span>Số tài khoản</span>
                    <input
                      type="text"
                      value={invitation.brideGift.accountNumber}
                      onFocus={() => onFocusPreview?.('gift')}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          brideGift: { ...prev.brideGift, accountNumber: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <label className="form-field">
                    <span>Chủ tài khoản</span>
                    <input
                      type="text"
                      value={invitation.brideGift.accountHolder}
                      onFocus={() => onFocusPreview?.('gift')}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          brideGift: { ...prev.brideGift, accountHolder: e.target.value },
                        }))
                      }
                    />
                  </label>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {cropRequest && (
        <ImageCropModal
          imageSrc={cropRequest.src}
          title={cropRequest.title}
          defaultAspect={cropRequest.aspect}
          frameShape={cropRequest.shape}
          onCancel={() => setCropRequest(null)}
          onConfirm={(croppedUrl) => {
            if (cropRequest.target === 'hero') {
              onChange((prev) => ({ ...prev, heroPhoto: croppedUrl }));
              onFocusPreview?.('hero');
            } else {
              const targetId = cropRequest.target.galleryId;
              onChange((prev) => ({
                ...prev,
                gallery: prev.gallery.map((g) => (g.id === targetId ? { ...g, url: croppedUrl } : g)),
              }));
              onFocusPreview?.('gallery');
            }
            setCropRequest(null);
          }}
        />
      )}
    </aside>
  );
};
