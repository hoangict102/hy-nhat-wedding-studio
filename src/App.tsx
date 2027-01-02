import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  FolderOpen,
  Loader2,
  MailOpen,
  Maximize2,
  Minimize2,
  Monitor,
  Music,
  Palette,
  RotateCcw,
  Scissors,
  Send,
  Smartphone,
  Users,
} from 'lucide-react';
import { AudioStudio } from './components/AudioStudio';
import { EditorPanel, type EditorTab } from './components/EditorPanel';
import { GuestResponsesModal } from './components/GuestResponsesModal';
import { InvitationPreview, type PreviewFocusSection } from './components/InvitationPreview';
import { SavedInvitationsModal, ShareModal } from './components/ShareModal';
import { DEFAULT_INVITATION } from './data/themes';
import type { SavedInvitationSummary, WeddingInvitation } from './types/invitation';
import { fetchFromCloudSync, postToCloudSync } from './utils/cloudSync';
import { decodeShareTokenToInvitation, encodeInvitationToShareToken } from './utils/shareCodec';

const PREVIEW_SECTION_LABELS: Record<PreviewFocusSection, string> = {
  hero: 'Bìa thiệp',
  opening: 'Mở thiệp',
  family: 'Hai họ',
  event: 'Lịch & Địa điểm',
  story: 'Chuyện tình',
  gallery: 'Album ảnh',
  gift: 'Hộp mừng',
  rsvp: 'RSVP & Lưu bút',
  closing: 'Kết thiệp',
};

const TAB_DEFAULT_PREVIEW_SECTION: Record<EditorTab, PreviewFocusSection> = {
  style: 'hero',
  effects: 'hero',
  content: 'family',
  gallery: 'gallery',
  music: 'hero',
  gift: 'gift',
};

type WorkspaceMode = 'studio' | 'audio';
type PreviewDevice = 'mobile' | 'desktop';

const LOCAL_STORE_KEY = 'hy_nhat_invitations_v1';

interface PublicRoute {
  kind: 'slug' | 'share';
  value: string;
}

function readLocalStore(): Record<string, WeddingInvitation> {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WeddingInvitation>) : {};
  } catch {
    return {};
  }
}

function writeLocalStore(map: Record<string, WeddingInvitation>): boolean {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

function slugifyLocal(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function getPublicRouteFromLocation(): PublicRoute | null {
  const hash = window.location.hash || '';
  const shareMatch = hash.match(/^#\/s\/([^?#]+)/);
  if (shareMatch) return { kind: 'share', value: decodeURIComponent(shareMatch[1]) };

  const hashInvite = hash.match(/^#\/invite\/([^/?#]+)/);
  if (hashInvite) return { kind: 'slug', value: decodeURIComponent(hashInvite[1]) };

  const pathMatch = window.location.pathname.match(/\/invite\/([^/?#]+)/);
  if (pathMatch) return { kind: 'slug', value: decodeURIComponent(pathMatch[1]) };

  return null;
}

export const App: React.FC = () => {
  const [publicRoute, setPublicRoute] = useState<PublicRoute | null>(() =>
    getPublicRouteFromLocation()
  );
  const [publicInvitation, setPublicInvitation] = useState<WeddingInvitation | null>(null);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicError, setPublicError] = useState('');

  // Studio state
  const [invitation, setInvitation] = useState<WeddingInvitation>(DEFAULT_INVITATION);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('studio');
  const [pendingAudioFile, setPendingAudioFile] = useState<File | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>('style');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('mobile');
  const [mobilePreviewExpanded, setMobilePreviewExpanded] = useState(false);
  const [envelopeTriggerKey, setEnvelopeTriggerKey] = useState(0);
  const [replayTriggerKey, setReplayTriggerKey] = useState(0);
  const [focusRequest, setFocusRequest] = useState<{
    section: PreviewFocusSection;
    nonce: number;
  } | null>(null);

  const triggerFocusPreview = (section: PreviewFocusSection, force = false) => {
    setFocusRequest((prev) => {
      if (!force && prev && prev.section === section) {
        return prev;
      }
      return { section, nonce: (prev?.nonce || 0) + 1 };
    });
  };

  // Publishing & saved list
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [sharePath, setSharePath] = useState<string | null>(null);
  const [shareHadLocalMedia, setShareHadLocalMedia] = useState(false);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [showGuestDashboard, setShowGuestDashboard] = useState(false);
  const [savedList, setSavedList] = useState<SavedInvitationSummary[]>([]);

  // Handle browser back/forward and hash navigation
  useEffect(() => {
    const syncRoute = () => setPublicRoute(getPublicRouteFromLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Load public invitation when viewing /invite/:slug, #/invite/:slug, or self-contained #/s/<token>
  useEffect(() => {
    if (!publicRoute) {
      setPublicInvitation(null);
      setPublicError('');
      return;
    }

    let active = true;
    const load = async () => {
      setPublicLoading(true);
      setPublicError('');
      try {
        if (publicRoute.kind === 'share') {
          let decoded = await decodeShareTokenToInvitation(publicRoute.value);
          // Merge local uploaded media & locally saved RSVPs/wishes if opened on same browser
          const localMap = readLocalStore();
          const localVer = decoded.slug ? localMap[decoded.slug] : undefined;
          if (localVer) {
            decoded = {
              ...decoded,
              heroPhoto: localVer.heroPhoto || decoded.heroPhoto,
              gallery: localVer.gallery?.length ? localVer.gallery : decoded.gallery,
              music: localVer.music?.audioUrl ? localVer.music : decoded.music,
              rsvps: localVer.rsvps?.length ? localVer.rsvps : decoded.rsvps,
              wishes: localVer.wishes?.length ? localVer.wishes : decoded.wishes,
            };
          }
          // If couple connected free Google Sheet Cloud Sync, pull live wishes & RSVPs across ALL phones!
          if (decoded.cloudSyncUrl?.trim()) {
            const cloud = await fetchFromCloudSync(decoded.cloudSyncUrl, decoded.slug || undefined);
            if (cloud) {
              const seenW = new Set<string>();
              const mergedWishes = [...cloud.wishes, ...(decoded.wishes || [])].filter((w) => {
                if (seenW.has(w.id)) return false;
                seenW.add(w.id);
                return true;
              });
              decoded = {
                ...decoded,
                rsvps: cloud.rsvps.length ? cloud.rsvps : decoded.rsvps,
                wishes: mergedWishes,
              };
            }
          }
          if (active) setPublicInvitation(decoded);
          return;
        }

        // kind === 'slug'
        const slug = publicRoute.value;
        try {
          const res = await fetch(`/api/invitations/${encodeURIComponent(slug)}`);
          if (res.ok) {
            const data = await res.json();
            if (active && data.invitation) {
              setPublicInvitation(data.invitation);
              return;
            }
          }
        } catch {
          // fall through to local store
        }
        const localMap = readLocalStore();
        if (localMap[slug]) {
          if (active) setPublicInvitation(localMap[slug]);
          return;
        }
        throw new Error('Không tìm thấy thiệp cưới này hoặc đường dẫn đã thay đổi.');
      } catch (err) {
        if (active) {
          setPublicError(err instanceof Error ? err.message : 'Lỗi tải thiệp cưới.');
        }
      } finally {
        if (active) setPublicLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [publicRoute]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? '' : curr));
    }, 3400);
  };

  const navigateTo = (target: string) => {
    if (target.startsWith('#')) {
      window.location.hash = target;
      setPublicRoute(getPublicRouteFromLocation());
    } else if (target === '/') {
      const base = import.meta.env.BASE_URL || '/';
      window.history.pushState({}, '', base);
      window.location.hash = '';
      setPublicRoute(null);
    } else {
      window.history.pushState({}, '', target);
      setPublicRoute(getPublicRouteFromLocation());
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const summarizeLocal = (map: Record<string, WeddingInvitation>): SavedInvitationSummary[] =>
    Object.values(map)
      .map((inv) => ({
        slug: inv.slug,
        groomName: inv.groomName,
        brideName: inv.brideName,
        eventDate: inv.eventDate,
        themeId: inv.themeId,
        updatedAt: inv.updatedAt || new Date().toISOString(),
        createdAt: inv.createdAt || new Date().toISOString(),
        hasCustomAudio: Boolean(inv.music?.audioUrl),
        musicTitle: inv.music?.title || '',
        rsvpCount: inv.rsvps?.length || 0,
        attendingGuests: (inv.rsvps || [])
          .filter((r) => r.status === 'attending')
          .reduce((sum, r) => sum + (Number(r.guestCount) || 1), 0),
        wishCount: inv.wishes?.length || 0,
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const isStaticSubpath = (import.meta.env.BASE_URL || '/') !== '/';

  const fetchSavedList = async () => {
    if (!isStaticSubpath) {
      try {
        const res = await fetch('/api/invitations');
        if (res.ok) {
          const data = await res.json();
          setSavedList(data.invitations || []);
          return;
        }
      } catch {
        // fall through
      }
    }
    setSavedList(summarizeLocal(readLocalStore()));
  };

  const publishStaticShareLink = async (inv: WeddingInvitation) => {
    const localMap = readLocalStore();
    const slug =
      slugifyLocal(inv.slug) ||
      `${slugifyLocal(`${inv.groomShort}-${inv.brideShort}`) || 'dophin'}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const saved: WeddingInvitation = {
      ...inv,
      slug,
      createdAt: localMap[slug]?.createdAt || now,
      updatedAt: now,
    };
    localMap[slug] = saved;
    writeLocalStore(localMap);

    const { token, hadLocalMedia } = await encodeInvitationToShareToken(saved);
    setInvitation(saved);
    setShareHadLocalMedia(hadLocalMedia);
    setSharePath(`#/s/${token}`);
    setSavedList(summarizeLocal(localMap));
  };

  const handlePublish = async () => {
    setIsSaving(true);
    setShareHadLocalMedia(false);
    try {
      if (!isStaticSubpath) {
        const res = await fetch('/api/invitations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(invitation),
        });
        const rawText = await res.text();
        let data: { invitation?: WeddingInvitation; sharePath?: string; error?: string } = {};
        try {
          data = JSON.parse(rawText);
        } catch {
          data = {};
        }
        if (res.ok && data.invitation && data.sharePath) {
          setInvitation(data.invitation);
          setSharePath(data.sharePath);
          void fetchSavedList();
          return;
        }
      }
      // Static-hosting self-contained share link (works on ANY friend's phone!)
      await publishStaticShareLink(invitation);
    } catch {
      await publishStaticShareLink(invitation);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSaved = async (slug: string) => {
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(slug)}`);
      if (res.ok) {
        const data = await res.json();
        setInvitation(data.invitation);
        setShowSavedModal(false);
        setWorkspaceMode('studio');
        showToast(`Đã mở thiệp của ${data.invitation.groomShort} & ${data.invitation.brideShort}`);
        return;
      }
    } catch {
      // fall through
    }
    const localMap = readLocalStore();
    if (localMap[slug]) {
      setInvitation(localMap[slug]);
      setShowSavedModal(false);
      setWorkspaceMode('studio');
      showToast(`Đã mở thiệp của ${localMap[slug].groomShort} & ${localMap[slug].brideShort}`);
    } else {
      showToast('Không thể tải thiệp đã lưu.');
    }
  };

  const handleDeleteSaved = async (slug: string) => {
    try {
      const res = await fetch(`/api/invitations/${encodeURIComponent(slug)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setSavedList((prev) => prev.filter((item) => item.slug !== slug));
        showToast('Đã xóa thiệp khỏi danh sách.');
        return;
      }
    } catch {
      // fall through
    }
    const localMap = readLocalStore();
    delete localMap[slug];
    writeLocalStore(localMap);
    setSavedList(summarizeLocal(localMap));
    showToast('Đã xóa thiệp khỏi danh sách.');
  };

  // --- PUBLIC GUEST INVITATION ROUTE (/invite/:slug, #/invite/:slug, OR #/s/<token>) ---
  if (publicRoute) {
    if (publicLoading) {
      return (
        <main className="public-state-screen">
          <Loader2 size={28} className="spin" />
          <p>Đang mở phong bì thiệp cưới...</p>
        </main>
      );
    }

    if (publicError || !publicInvitation) {
      return (
        <main className="public-state-screen">
          <h1>Thiệp cưới không tồn tại</h1>
          <p>{publicError || 'Đường dẫn này chưa được xuất bản.'}</p>
          <button type="button" className="btn btn-primary" onClick={() => navigateTo('/')}>
            <ArrowLeft size={16} />
            <span>Về Thiệp Cưới Dophin</span>
          </button>
        </main>
      );
    }

    const activeSlug = publicInvitation.slug || (publicRoute.kind === 'slug' ? publicRoute.value : '');

    return (
      <main className="public-invite-shell">
        <InvitationPreview
          invitation={publicInvitation}
          isPublicView
          startSealed={publicInvitation.envelopeEnabled}
          onSubmitRsvp={async (rsvp) => {
            const entry = {
              id: `rsvp-${Date.now()}`,
              ...rsvp,
              createdAt: new Date().toISOString(),
            };
            if (publicInvitation.cloudSyncUrl?.trim()) {
              void postToCloudSync(publicInvitation.cloudSyncUrl, {
                type: 'rsvp',
                slug: activeSlug,
                ...entry,
              });
            }
            if (activeSlug && !isStaticSubpath) {
              try {
                const res = await fetch(`/api/invitations/${encodeURIComponent(activeSlug)}/rsvp`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(rsvp),
                });
                if (res.ok) {
                  const data = await res.json();
                  setPublicInvitation((prev) =>
                    prev ? { ...prev, rsvps: [data.rsvp, ...(prev.rsvps || [])] } : prev
                  );
                  setInvitation((prev) => ({ ...prev, rsvps: [data.rsvp, ...(prev.rsvps || [])] }));
                  return;
                }
              } catch {
                // fallback
              }
            }
            if (activeSlug) {
              const localMap = readLocalStore();
              if (localMap[activeSlug]) {
                localMap[activeSlug].rsvps = [entry, ...(localMap[activeSlug].rsvps || [])];
                writeLocalStore(localMap);
              }
            }
            setPublicInvitation((prev) =>
              prev ? { ...prev, rsvps: [entry, ...(prev.rsvps || [])] } : prev
            );
            setInvitation((prev) => ({ ...prev, rsvps: [entry, ...(prev.rsvps || [])] }));
          }}
          onAddWish={async (wish) => {
            const entry = {
              id: `wish-${Date.now()}`,
              ...wish,
              createdAt: new Date().toISOString(),
            };
            if (publicInvitation.cloudSyncUrl?.trim()) {
              void postToCloudSync(publicInvitation.cloudSyncUrl, {
                type: 'wish',
                slug: activeSlug,
                ...entry,
              });
            }
            if (activeSlug && !isStaticSubpath) {
              try {
                const res = await fetch(
                  `/api/invitations/${encodeURIComponent(activeSlug)}/wishes`,
                  {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(wish),
                  }
                );
                if (res.ok) {
                  const data = await res.json();
                  setPublicInvitation((prev) => (prev ? { ...prev, wishes: data.wishes } : prev));
                  setInvitation((prev) => ({ ...prev, wishes: data.wishes }));
                  return;
                }
              } catch {
                // fallback
              }
            }
            if (activeSlug) {
              const localMap = readLocalStore();
              if (localMap[activeSlug]) {
                localMap[activeSlug].wishes = [entry, ...(localMap[activeSlug].wishes || [])];
                writeLocalStore(localMap);
              }
            }
            setPublicInvitation((prev) =>
              prev ? { ...prev, wishes: [entry, ...(prev.wishes || [])] } : prev
            );
            setInvitation((prev) => ({ ...prev, wishes: [entry, ...(prev.wishes || [])] }));
          }}
        />

        <button type="button" className="public-back-chip" onClick={() => navigateTo('/')}>
          <Palette size={12} />
          <span>DOPHIN</span>
        </button>
      </main>
    );
  }

  // --- MAIN ATELIER STUDIO ---
  return (
    <div className="atelier-shell">
      <header className="atelier-topbar">
        <div className="brand-lockup">
          <span className="brand-seal" aria-hidden="true">
            DP
          </span>
          <div>
            <div className="brand-name">DOPHIN</div>
            <div className="brand-sub">Thiệp Cưới Dophin • Studio &amp; Nhạc</div>
          </div>
        </div>

        <nav className="mode-switcher" aria-label="Chế độ làm việc">
          <button
            type="button"
            id="mode-studio-btn"
            className={workspaceMode === 'studio' ? 'is-active' : ''}
            onClick={() => setWorkspaceMode('studio')}
          >
            <Palette size={15} />
            <span className="hide-sm">Thiết kế thiệp</span>
            <span className="show-sm">Thiệp</span>
          </button>
          <button
            type="button"
            id="mode-audio-btn"
            className={workspaceMode === 'audio' ? 'is-active' : ''}
            onClick={() => setWorkspaceMode('audio')}
          >
            <Scissors size={15} />
            <span className="hide-sm">Phòng Cắt Nhạc</span>
            <span className="show-sm">Nhạc</span>
            {invitation.music.enabled && (
              <span className="mode-audio-dot" title="Đã bật nhạc cưới" />
            )}
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            id="guest-dashboard-btn"
            className="btn btn-ghost"
            onClick={() => setShowGuestDashboard(true)}
            title="Xem danh sách khách xác nhận RSVP & lời chúc"
          >
            <Users size={15} />
            <span className="hide-sm">
              Khách mời ({invitation.rsvps.length})
            </span>
          </button>

          <button
            type="button"
            id="saved-list-btn"
            className="btn btn-ghost"
            onClick={() => {
              void fetchSavedList();
              setShowSavedModal(true);
            }}
            title="Thiệp đã lưu"
          >
            <FolderOpen size={15} />
            <span className="hide-sm">Thiệp đã lưu</span>
          </button>

          <button
            type="button"
            id="publish-invite-btn"
            className="btn btn-primary"
            onClick={() => void handlePublish()}
            disabled={isSaving}
          >
            {isSaving ? <Loader2 size={15} className="spin" /> : <Send size={15} />}
            <span className="hide-sm">{isSaving ? 'Đang tạo link...' : 'Lưu & Xuất bản'}</span>
            <span className="show-sm">{isSaving ? 'Đang tạo...' : 'Xuất bản'}</span>
          </button>
        </div>
      </header>

      {toastMsg && (
        <div className="atelier-toast" role="status">
          {toastMsg}
        </div>
      )}

      {workspaceMode === 'audio' ? (
        <main className="atelier-main-scroll">
          <AudioStudio
            music={invitation.music}
            pendingFile={pendingAudioFile}
            onPendingFileConsumed={() => setPendingAudioFile(null)}
            onApplyMusic={(nextMusic) => {
              setInvitation((prev) => ({ ...prev, music: nextMusic }));
              showToast('Đã cập nhật đoạn nhạc đã cắt vào thiệp cưới!');
            }}
            onBackToStudio={() => setWorkspaceMode('studio')}
          />
        </main>
      ) : (
        <main
          className={`atelier-workspace ${
            mobilePreviewExpanded ? 'is-mobile-preview-expanded' : ''
          }`}
        >
          <EditorPanel
            invitation={invitation}
            activeTab={editorTab}
            onTabChange={(tab) => {
              setEditorTab(tab);
              setMobilePreviewExpanded(false);
              triggerFocusPreview(TAB_DEFAULT_PREVIEW_SECTION[tab]);
            }}
            onChange={setInvitation}
            onOpenAudioStudio={() => setWorkspaceMode('audio')}
            onQuickUploadAudio={(file) => {
              setPendingAudioFile(file);
              setWorkspaceMode('audio');
            }}
            onFocusPreview={triggerFocusPreview}
            onOpenGuestDashboard={() => setShowGuestDashboard(true)}
            onTestOpenCeremony={() => {
              triggerFocusPreview('opening', true);
              setEnvelopeTriggerKey((k) => k + 1);
            }}
            onReplayAnimations={() => {
              const vp = document.querySelector('.preview-viewport-scroll');
              if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
              setReplayTriggerKey((k) => k + 1);
            }}
          />

          <section className="preview-stage" aria-label="Xem trước thiệp cưới trực tiếp">
            <div className="preview-stage-toolbar">
              <div className="preview-music-badge">
                <span className="preview-section-badge" id="preview-section-badge">
                  {PREVIEW_SECTION_LABELS[focusRequest?.section || 'hero']}
                </span>
                <Music size={13} className="hide-sm" />
                <span className="hide-sm">
                  {invitation.music.enabled
                    ? `${invitation.music.title} (${Math.round(invitation.music.duration)}s)`
                    : 'Đang tắt nhạc nền'}
                </span>
                <button
                  type="button"
                  className="inline-link-btn"
                  onClick={() => setWorkspaceMode('audio')}
                >
                  Sửa nhạc
                </button>
              </div>

              <div className="preview-controls">
                <button
                  type="button"
                  id="replay-animations-btn"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    const vp = document.querySelector('.preview-viewport-scroll');
                    if (vp) vp.scrollTo({ top: 0, behavior: 'smooth' });
                    setReplayTriggerKey((k) => k + 1);
                  }}
                  title="Phát lại toàn bộ hiệu ứng chữ và chuyển động cuộn của mẫu thiệp này"
                >
                  <RotateCcw size={14} />
                  <span className="hide-sm">Phát lại hiệu ứng</span>
                </button>

                <button
                  type="button"
                  id="test-open-ceremony-btn"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    triggerFocusPreview('opening', true);
                    setEnvelopeTriggerKey((k) => k + 1);
                  }}
                  title="Xem thử hiệu ứng mở thiệp"
                >
                  <MailOpen size={14} />
                  <span>Mở thiệp</span>
                </button>

                <button
                  type="button"
                  id="mobile-expand-preview-btn"
                  className="btn btn-ghost btn-sm mobile-expand-preview-btn"
                  onClick={() => setMobilePreviewExpanded((v) => !v)}
                  title={mobilePreviewExpanded ? 'Mở lại bảng chỉnh sửa' : 'Xem toàn bộ bản xem trước'}
                >
                  {mobilePreviewExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  <span>{mobilePreviewExpanded ? 'Chỉnh sửa' : 'Xem lớn'}</span>
                </button>

                <div className="device-toggle" role="group" aria-label="Khung xem trước">
                  <button
                    type="button"
                    className={previewDevice === 'mobile' ? 'is-active' : ''}
                    onClick={() => setPreviewDevice('mobile')}
                    title="Khung điện thoại"
                  >
                    <Smartphone size={14} />
                    <span>Di động</span>
                  </button>
                  <button
                    type="button"
                    className={previewDevice === 'desktop' ? 'is-active' : ''}
                    onClick={() => setPreviewDevice('desktop')}
                    title="Khung toàn chiều rộng"
                  >
                    <Monitor size={14} />
                    <span>Mở rộng</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="preview-viewport-scroll">
              <div
                className={`preview-device-frame ${
                  previewDevice === 'mobile' ? 'is-mobile-frame' : 'is-desktop-frame'
                }`}
              >
                {previewDevice === 'mobile' && <div className="phone-notch" aria-hidden="true" />}
                <InvitationPreview
                  invitation={invitation}
                  envelopeTriggerKey={envelopeTriggerKey}
                  replayTriggerKey={replayTriggerKey}
                  focusRequest={focusRequest}
                  onAddWish={async (w) => {
                    const entry = {
                      id: `preview-${Date.now()}`,
                      ...w,
                      createdAt: new Date().toISOString(),
                    };
                    setInvitation((prev) => ({
                      ...prev,
                      wishes: [entry, ...prev.wishes],
                    }));
                  }}
                  onSubmitRsvp={async (r) => {
                    const entry = {
                      id: `rsvp-${Date.now()}`,
                      ...r,
                      createdAt: new Date().toISOString(),
                    };
                    setInvitation((prev) => ({
                      ...prev,
                      rsvps: [entry, ...prev.rsvps],
                    }));
                  }}
                />
              </div>
            </div>
          </section>
        </main>
      )}

      {showGuestDashboard && (
        <GuestResponsesModal
          invitation={invitation}
          onClose={() => setShowGuestDashboard(false)}
          onDeleteRsvp={(id) =>
            setInvitation((prev) => ({
              ...prev,
              rsvps: prev.rsvps.filter((r) => r.id !== id),
            }))
          }
          onDeleteWish={(id) =>
            setInvitation((prev) => ({
              ...prev,
              wishes: prev.wishes.filter((w) => w.id !== id),
            }))
          }
          onUpdateCloudSyncUrl={(url) =>
            setInvitation((prev) => ({ ...prev, cloudSyncUrl: url }))
          }
          onMergeCloudData={(cloudRsvps, cloudWishes) =>
            setInvitation((prev) => {
              const seenR = new Set<string>();
              const mergedRsvps = [...cloudRsvps, ...prev.rsvps].filter((r) => {
                if (seenR.has(r.id)) return false;
                seenR.add(r.id);
                return true;
              });
              const seenW = new Set<string>();
              const mergedWishes = [...cloudWishes, ...prev.wishes].filter((w) => {
                if (seenW.has(w.id)) return false;
                seenW.add(w.id);
                return true;
              });
              return { ...prev, rsvps: mergedRsvps, wishes: mergedWishes };
            })
          }
        />
      )}

      {sharePath && (
        <ShareModal
          sharePath={sharePath}
          invitation={invitation}
          hadLocalMedia={shareHadLocalMedia}
          onUpdateGuestNames={(names) =>
            setInvitation((prev) => ({ ...prev, guestNames: names }))
          }
          onClose={() => setSharePath(null)}
          onOpenPublic={(path) => {
            setSharePath(null);
            navigateTo(path);
          }}
        />
      )}

      {showSavedModal && (
        <SavedInvitationsModal
          items={savedList}
          onClose={() => setShowSavedModal(false)}
          onLoad={(slug) => void handleLoadSaved(slug)}
          onDelete={(slug) => void handleDeleteSaved(slug)}
          onOpenPublic={async (slug) => {
            setShowSavedModal(false);
            const isSubpath = (import.meta.env.BASE_URL || '/') !== '/';
            if (isSubpath) {
              const localMap = readLocalStore();
              if (localMap[slug]) {
                const { token } = await encodeInvitationToShareToken(localMap[slug]);
                navigateTo(`#/s/${token}`);
                return;
              }
              navigateTo(`#/invite/${slug}`);
            } else {
              navigateTo(`/invite/${slug}`);
            }
          }}
        />
      )}
    </div>
  );
};

export default App;
