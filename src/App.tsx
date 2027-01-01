import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  FolderOpen,
  Loader2,
  MailOpen,
  Monitor,
  Music,
  Palette,
  RotateCcw,
  Scissors,
  Send,
  Smartphone,
} from 'lucide-react';
import { AudioStudio } from './components/AudioStudio';
import { EditorPanel, type EditorTab } from './components/EditorPanel';
import { InvitationPreview } from './components/InvitationPreview';
import { SavedInvitationsModal, ShareModal } from './components/ShareModal';
import { DEFAULT_INVITATION } from './data/themes';
import type { SavedInvitationSummary, WeddingInvitation } from './types/invitation';

type WorkspaceMode = 'studio' | 'audio';
type PreviewDevice = 'mobile' | 'desktop';

const LOCAL_STORE_KEY = 'hy_nhat_invitations_v1';

function readLocalStore(): Record<string, WeddingInvitation> {
  try {
    const raw = localStorage.getItem(LOCAL_STORE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, WeddingInvitation>) : {};
  } catch {
    return {};
  }
}

function writeLocalStore(map: Record<string, WeddingInvitation>) {
  try {
    localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(map));
  } catch {
    // ignore quota errors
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

function getInviteSlugFromLocation(): string | null {
  const hashMatch = window.location.hash.match(/^#\/invite\/([^/?#]+)/);
  if (hashMatch) return decodeURIComponent(hashMatch[1]);
  const pathMatch = window.location.pathname.match(/\/invite\/([^/?#]+)/);
  return pathMatch ? decodeURIComponent(pathMatch[1]) : null;
}

export const App: React.FC = () => {
  const [publicSlug, setPublicSlug] = useState<string | null>(() => getInviteSlugFromLocation());
  const [publicInvitation, setPublicInvitation] = useState<WeddingInvitation | null>(null);
  const [publicLoading, setPublicLoading] = useState(false);
  const [publicError, setPublicError] = useState('');

  // Studio state
  const [invitation, setInvitation] = useState<WeddingInvitation>(DEFAULT_INVITATION);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('studio');
  const [editorTab, setEditorTab] = useState<EditorTab>('style');
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>('mobile');
  const [envelopeTriggerKey, setEnvelopeTriggerKey] = useState(0);
  const [replayTriggerKey, setReplayTriggerKey] = useState(0);

  // Publishing & saved list
  const [isSaving, setIsSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [sharePath, setSharePath] = useState<string | null>(null);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [savedList, setSavedList] = useState<SavedInvitationSummary[]>([]);

  // Handle browser back/forward and hash navigation
  useEffect(() => {
    const syncRoute = () => setPublicSlug(getInviteSlugFromLocation());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  // Load public invitation when viewing /invite/:slug or #/invite/:slug
  useEffect(() => {
    if (!publicSlug) {
      setPublicInvitation(null);
      setPublicError('');
      return;
    }

    let active = true;
    const load = async () => {
      setPublicLoading(true);
      setPublicError('');
      try {
        const res = await fetch(`/api/invitations/${encodeURIComponent(publicSlug)}`);
        if (res.ok) {
          const data = await res.json();
          if (active && data.invitation) {
            setPublicInvitation(data.invitation);
            return;
          }
        }
        const localMap = readLocalStore();
        if (localMap[publicSlug]) {
          if (active) setPublicInvitation(localMap[publicSlug]);
          return;
        }
        throw new Error('Không tìm thấy thiệp cưới này hoặc đường dẫn đã thay đổi.');
      } catch (err) {
        const localMap = readLocalStore();
        if (localMap[publicSlug]) {
          if (active) setPublicInvitation(localMap[publicSlug]);
          return;
        }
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
  }, [publicSlug]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? '' : curr));
    }, 3200);
  };

  const navigateTo = (target: string) => {
    if (target.startsWith('#')) {
      window.location.hash = target;
      setPublicSlug(getInviteSlugFromLocation());
    } else if (target === '/') {
      const base = import.meta.env.BASE_URL || '/';
      window.history.pushState({}, '', base);
      window.location.hash = '';
      setPublicSlug(null);
    } else {
      window.history.pushState({}, '', target);
      setPublicSlug(getInviteSlugFromLocation());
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

  const fetchSavedList = async () => {
    try {
      const res = await fetch('/api/invitations');
      if (res.ok) {
        const data = await res.json();
        setSavedList(data.invitations || []);
        return;
      }
    } catch {
      // fall through to local store
    }
    setSavedList(summarizeLocal(readLocalStore()));
  };

  const handlePublish = async () => {
    setIsSaving(true);
    try {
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
      // Static-hosting fallback (e.g., GitHub Pages)
      const localMap = readLocalStore();
      const slug =
        slugifyLocal(invitation.slug) ||
        `${slugifyLocal(`${invitation.groomShort}-${invitation.brideShort}`) || 'hy-nhat'}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const saved: WeddingInvitation = {
        ...invitation,
        slug,
        createdAt: localMap[slug]?.createdAt || now,
        updatedAt: now,
      };
      localMap[slug] = saved;
      writeLocalStore(localMap);
      setInvitation(saved);
      setSharePath(`#/invite/${slug}`);
      setSavedList(summarizeLocal(localMap));
    } catch {
      const localMap = readLocalStore();
      const slug =
        slugifyLocal(invitation.slug) ||
        `${slugifyLocal(`${invitation.groomShort}-${invitation.brideShort}`) || 'hy-nhat'}-${Math.random().toString(36).slice(2, 6)}`;
      const now = new Date().toISOString();
      const saved: WeddingInvitation = {
        ...invitation,
        slug,
        createdAt: localMap[slug]?.createdAt || now,
        updatedAt: now,
      };
      localMap[slug] = saved;
      writeLocalStore(localMap);
      setInvitation(saved);
      setSharePath(`#/invite/${slug}`);
      setSavedList(summarizeLocal(localMap));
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

  // --- PUBLIC GUEST INVITATION ROUTE (/invite/:slug or #/invite/:slug) ---
  if (publicSlug) {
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
            <span>Về xưởng tạo thiệp HỶ NHẬT</span>
          </button>
        </main>
      );
    }

    return (
      <main className="public-invite-shell">
        <InvitationPreview
          invitation={publicInvitation}
          isPublicView
          startSealed={publicInvitation.envelopeEnabled}
          onSubmitRsvp={async (rsvp) => {
            try {
              const res = await fetch(`/api/invitations/${encodeURIComponent(publicSlug)}/rsvp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(rsvp),
              });
              if (res.ok) {
                const data = await res.json();
                setPublicInvitation((prev) =>
                  prev ? { ...prev, rsvps: [data.rsvp, ...(prev.rsvps || [])] } : prev
                );
                return;
              }
            } catch {
              // fallback to localStorage
            }
            const entry = {
              id: `rsvp-${Date.now()}`,
              ...rsvp,
              createdAt: new Date().toISOString(),
            };
            const localMap = readLocalStore();
            if (localMap[publicSlug]) {
              localMap[publicSlug].rsvps = [entry, ...(localMap[publicSlug].rsvps || [])];
              writeLocalStore(localMap);
            }
            setPublicInvitation((prev) =>
              prev ? { ...prev, rsvps: [entry, ...(prev.rsvps || [])] } : prev
            );
          }}
          onAddWish={async (wish) => {
            try {
              const res = await fetch(`/api/invitations/${encodeURIComponent(publicSlug)}/wishes`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(wish),
              });
              if (res.ok) {
                const data = await res.json();
                setPublicInvitation((prev) => (prev ? { ...prev, wishes: data.wishes } : prev));
                return;
              }
            } catch {
              // fallback to localStorage
            }
            const entry = {
              id: `wish-${Date.now()}`,
              ...wish,
              createdAt: new Date().toISOString(),
            };
            const localMap = readLocalStore();
            if (localMap[publicSlug]) {
              localMap[publicSlug].wishes = [entry, ...(localMap[publicSlug].wishes || [])];
              writeLocalStore(localMap);
            }
            setPublicInvitation((prev) =>
              prev ? { ...prev, wishes: [entry, ...(prev.wishes || [])] } : prev
            );
          }}
        />

        <button
          type="button"
          className="public-back-chip"
          onClick={() => navigateTo('/')}
        >
          <Palette size={13} />
          <span>Tạo thiệp với HỶ NHẬT</span>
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
            HỶ
          </span>
          <div>
            <div className="brand-name">HỶ NHẬT</div>
            <div className="brand-sub">Xưởng Thiệp Cưới &amp; Âm Thanh</div>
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
            <span>Thiết kế thiệp</span>
          </button>
          <button
            type="button"
            id="mode-audio-btn"
            className={workspaceMode === 'audio' ? 'is-active' : ''}
            onClick={() => setWorkspaceMode('audio')}
          >
            <Scissors size={15} />
            <span>Phòng Cắt Nhạc</span>
            {invitation.music.enabled && (
              <span className="mode-audio-dot" title="Đã bật nhạc cưới" />
            )}
          </button>
        </nav>

        <div className="topbar-actions">
          <button
            type="button"
            id="saved-list-btn"
            className="btn btn-ghost"
            onClick={() => {
              void fetchSavedList();
              setShowSavedModal(true);
            }}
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
            <span>{isSaving ? 'Đang lưu...' : 'Lưu & Xuất bản'}</span>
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
            onApplyMusic={(nextMusic) => {
              setInvitation((prev) => ({ ...prev, music: nextMusic }));
              showToast('Đã cập nhật đoạn nhạc đã cắt vào thiệp cưới!');
            }}
            onBackToStudio={() => setWorkspaceMode('studio')}
          />
        </main>
      ) : (
        <main className="atelier-workspace">
          <EditorPanel
            invitation={invitation}
            activeTab={editorTab}
            onTabChange={setEditorTab}
            onChange={setInvitation}
            onOpenAudioStudio={() => setWorkspaceMode('audio')}
          />

          <section className="preview-stage" aria-label="Xem trước thiệp cưới trực tiếp">
            <div className="preview-stage-toolbar">
              <div className="preview-music-badge">
                <Music size={14} />
                <span>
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
                  <span>Phát lại hiệu ứng</span>
                </button>

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setEnvelopeTriggerKey((k) => k + 1)}
                  title="Xem thử hiệu ứng chạm dấu sáp mở phong bì"
                >
                  <MailOpen size={14} />
                  <span>Thử mở phong bì</span>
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

      {sharePath && (
        <ShareModal
          sharePath={sharePath}
          coupleLabel={`${invitation.groomShort} & ${invitation.brideShort}`}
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
          onOpenPublic={(slug) => {
            setShowSavedModal(false);
            const isSubpath = (import.meta.env.BASE_URL || '/') !== '/';
            navigateTo(isSubpath ? `#/invite/${slug}` : `/invite/${slug}`);
          }}
        />
      )}
    </div>
  );
};

export default App;
