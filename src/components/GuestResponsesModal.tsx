import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Heart,
  MessageCircleHeart,
  Phone,
  RefreshCw,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { GuestWish, RsvpEntry, WeddingInvitation } from '../types/invitation';
import {
  exportRsvpsToCsv,
  fetchFromCloudSync,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
} from '../utils/cloudSync';

interface GuestResponsesModalProps {
  invitation: WeddingInvitation;
  onClose: () => void;
  onDeleteRsvp: (id: string) => void;
  onDeleteWish: (id: string) => void;
  onUpdateCloudSyncUrl: (url: string) => void;
  onMergeCloudData: (rsvps: RsvpEntry[], wishes: GuestWish[]) => void;
}

const STATUS_META: Record<RsvpEntry['status'], { label: string; cls: string }> = {
  attending: { label: 'Tham dự', cls: 'is-attending' },
  maybe: { label: 'Có thể', cls: 'is-maybe' },
  declined: { label: 'Vắng mặt', cls: 'is-declined' },
};

const SIDE_LABELS: Record<RsvpEntry['side'], string> = {
  groom: 'Nhà Trai',
  bride: 'Nhà Gái',
  both: 'Cả hai bên',
};

export const GuestResponsesModal: React.FC<GuestResponsesModalProps> = ({
  invitation,
  onClose,
  onDeleteRsvp,
  onDeleteWish,
  onUpdateCloudSyncUrl,
  onMergeCloudData,
}) => {
  const [tab, setTab] = useState<'rsvp' | 'wishes' | 'cloud'>('rsvp');
  const [statusFilter, setStatusFilter] = useState<'all' | RsvpEntry['status']>('all');
  const [query, setQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);

  const rsvps = invitation.rsvps || [];
  const wishes = invitation.wishes || [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stats = useMemo(() => {
    const attendingRows = rsvps.filter((r) => r.status === 'attending');
    const totalGuests = attendingRows.reduce((acc, r) => acc + Math.max(1, Number(r.guestCount || 1)), 0);
    const groomCount = attendingRows.filter((r) => r.side === 'groom').length;
    const brideCount = attendingRows.filter((r) => r.side === 'bride').length;
    return {
      totalResponses: rsvps.length,
      attendingGuests: totalGuests,
      groomCount,
      brideCount,
      wishCount: wishes.length,
    };
  }, [rsvps, wishes]);

  const filteredRsvps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rsvps.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.guestName.toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.note || '').toLowerCase().includes(q)
      );
    });
  }, [rsvps, statusFilter, query]);

  const handleSyncNow = async () => {
    setSyncing(true);
    setSyncMsg('');
    try {
      let syncedAny = false;
      if (invitation.cloudSyncUrl?.trim()) {
        const cloud = await fetchFromCloudSync(invitation.cloudSyncUrl, invitation.slug || undefined);
        if (cloud) {
          onMergeCloudData(cloud.rsvps, cloud.wishes);
          setSyncMsg(
            `Đã đồng bộ từ Google Sheet: ${cloud.rsvps.length} RSVP & ${cloud.wishes.length} lời chúc!`
          );
          syncedAny = true;
        } else {
          setSyncMsg('Không đọc được Google Sheet — kiểm tra lại quyền "Bất kỳ ai (Anyone)" của Web App.');
        }
      }
      if (!syncedAny && invitation.slug && (import.meta.env.BASE_URL || '/') === '/') {
        try {
          const res = await fetch(`/api/invitations/${encodeURIComponent(invitation.slug)}`);
          if (res.ok) {
            const data = (await res.json()) as { invitation?: WeddingInvitation };
            if (data.invitation) {
              onMergeCloudData(data.invitation.rsvps || [], data.invitation.wishes || []);
              setSyncMsg('Đã cập nhật dữ liệu mới nhất từ máy chủ.');
              syncedAny = true;
            }
          }
        } catch {
          // ignore
        }
      }
      if (!syncedAny && !invitation.cloudSyncUrl?.trim()) {
        setSyncMsg('Đang dùng bộ nhớ cục bộ trên trình duyệt này. Kết nối Google Sheet ở tab "Lưu Đám Mây" để nhận phản hồi từ điện thoại khách mời!');
      }
    } finally {
      setSyncing(false);
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2400);
    } catch {
      // ignore
    }
  };

  return createPortal(
    <div className="studio-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Sổ khách mời và lời chúc">
      <div className="studio-modal studio-modal-wide guest-dashboard-modal" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Đóng sổ khách mời"
        >
          <X size={18} />
        </button>

        <p className="eyebrow-text">QUẢN LÝ PHẢN HỒI CÔ DÂU &amp; CHÚ RỂ</p>
        <h2 className="modal-title">Sổ Khách Mời &amp; Lời Chúc</h2>

        {/* 4 Summary KPI Cards */}
        <div className="guest-stats-grid">
          <div className="guest-stat-card">
            <small>Xác nhận RSVP</small>
            <strong>{stats.totalResponses}</strong>
          </div>
          <div className="guest-stat-card is-accent">
            <small>Khách tham dự</small>
            <strong>{stats.attendingGuests} người</strong>
          </div>
          <div className="guest-stat-card">
            <small>Trai / Gái</small>
            <strong>
              {stats.groomCount} / {stats.brideCount}
            </strong>
          </div>
          <div className="guest-stat-card">
            <small>Lời chúc phúc</small>
            <strong>{stats.wishCount}</strong>
          </div>
        </div>

        {/* 3 Dashboard Tabs */}
        <div className="segmented-inline segmented-3" style={{ marginBottom: 12 }}>
          <button
            type="button"
            id="dashboard-tab-rsvp"
            className={tab === 'rsvp' ? 'is-active' : ''}
            onClick={() => setTab('rsvp')}
          >
            <Users size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            Khách RSVP ({rsvps.length})
          </button>
          <button
            type="button"
            id="dashboard-tab-wishes"
            className={tab === 'wishes' ? 'is-active' : ''}
            onClick={() => setTab('wishes')}
          >
            <MessageCircleHeart size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            Lời chúc ({wishes.length})
          </button>
          <button
            type="button"
            id="dashboard-tab-cloud"
            className={tab === 'cloud' ? 'is-active' : ''}
            onClick={() => setTab('cloud')}
          >
            <Cloud size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            Lưu Đám Mây
          </button>
        </div>

        {syncMsg && <div className="share-media-note" style={{ marginBottom: 10 }}>{syncMsg}</div>}

        {/* TAB 1: RSVP LIST */}
        {tab === 'rsvp' && (
          <div className="dashboard-tab-body">
            <div className="dashboard-toolbar-row">
              <div className="dashboard-search-box">
                <Search size={14} />
                <input
                  type="text"
                  placeholder="Tìm tên khách, SĐT, ghi chú..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>

              <div className="dashboard-toolbar-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => void handleSyncNow()}
                  disabled={syncing}
                >
                  <RefreshCw size={13} className={syncing ? 'spin' : ''} />
                  <span>{syncing ? 'Đang tải...' : 'Đồng bộ'}</span>
                </button>
                <button
                  type="button"
                  id="export-rsvp-csv-btn"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    exportRsvpsToCsv(rsvps, `${invitation.groomShort}-${invitation.brideShort}`)
                  }
                  disabled={rsvps.length === 0}
                >
                  <Download size={13} />
                  <span>Xuất Excel</span>
                </button>
              </div>
            </div>

            <div className="category-filter-row" style={{ marginBottom: 10 }}>
              {(
                [
                  { id: 'all', label: `Tất cả (${rsvps.length})` },
                  { id: 'attending', label: 'Tham dự' },
                  { id: 'maybe', label: 'Có thể' },
                  { id: 'declined', label: 'Vắng mặt' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`cat-pill ${statusFilter === f.id ? 'is-active' : ''}`}
                  onClick={() => setStatusFilter(f.id)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredRsvps.length === 0 ? (
              <div className="empty-saved-box">
                <Users size={26} />
                <p>
                  {rsvps.length === 0
                    ? 'Chưa có khách mời nào gửi xác nhận tham dự. Khi khách bấm “Gửi xác nhận tham dự” trên thiệp cưới, thông tin sẽ hiện ngay tại đây!'
                    : 'Không tìm thấy khách mời phù hợp với bộ lọc.'}
                </p>
              </div>
            ) : (
              <div className="dashboard-records-list">
                {filteredRsvps.map((r) => {
                  const sm = STATUS_META[r.status] || STATUS_META.attending;
                  return (
                    <div key={r.id} className="dashboard-record-card">
                      <div className="dashboard-record-head">
                        <div className="dashboard-record-title">
                          <strong>{r.guestName}</strong>
                          <span className={`rsvp-status-pill ${sm.cls}`}>{sm.label}</span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn danger"
                          title="Xóa phản hồi này"
                          onClick={() => onDeleteRsvp(r.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="dashboard-record-meta">
                        <span>{SIDE_LABELS[r.side] || 'Cả hai bên'}</span>
                        <span>•</span>
                        <span>Đi cùng: {r.guestCount || 1} người</span>
                        {r.phone && (
                          <>
                            <span>•</span>
                            <a href={`tel:${r.phone}`}>
                              <Phone size={11} style={{ verticalAlign: '-1px', marginRight: 2 }} />
                              {r.phone}
                            </a>
                          </>
                        )}
                      </div>
                      {r.note && <p className="dashboard-record-note">“{r.note}”</p>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: GUESTBOOK WISHES */}
        {tab === 'wishes' && (
          <div className="dashboard-tab-body">
            {wishes.length === 0 ? (
              <div className="empty-saved-box">
                <Heart size={26} />
                <p>Chưa có lời chúc nào trong Sổ Lưu Bút.</p>
              </div>
            ) : (
              <div className="dashboard-records-list">
                {wishes.map((w) => (
                  <div key={w.id} className="dashboard-record-card">
                    <div className="dashboard-record-head">
                      <div className="dashboard-record-title">
                        <strong>{w.author}</strong>
                        <span className="theme-cat-tag">{w.relation || 'Khách mời'}</span>
                      </div>
                      <button
                        type="button"
                        className="icon-btn danger"
                        title="Xóa lời chúc này"
                        onClick={() => onDeleteWish(w.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <p className="dashboard-record-note">{w.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FREE GOOGLE SHEET CLOUD SYNC */}
        {tab === 'cloud' && (
          <div className="dashboard-tab-body cloud-sync-panel">
            <div className="share-media-note" style={{ marginBottom: 12 }}>
              <Cloud size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>
                <strong>Tại sao cần kết nối Google Sheet?</strong> GitHub Pages là web tĩnh không có máy chủ cơ sở dữ liệu riêng. Khi bạn dán link Google Sheet miễn phí vào đây và xuất bản lại thiệp, <strong>mọi xác nhận RSVP &amp; lời chúc từ điện thoại của hàng trăm khách mời sẽ tự động đổ thẳng vào Google Sheet của riêng bạn</strong> và đồng bộ về đây!
              </span>
            </div>

            <label className="form-field" style={{ marginBottom: 10 }}>
              <span>Link Google Apps Script Web App (/exec)</span>
              <input
                type="url"
                id="cloud-sync-url-input"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={invitation.cloudSyncUrl || ''}
                onChange={(e) => onUpdateCloudSyncUrl(e.target.value)}
              />
            </label>

            <div className="cloud-sync-actions">
              <a
                href="https://docs.google.com/spreadsheets/d/1TPUO4O_mv3cHusJJ_kxwiwfCiT2KMAFcqjZBlmYtnns/edit"
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary btn-sm"
              >
                <ExternalLink size={14} />
                <span>Mở Google Sheet Dophin đã tạo sẵn</span>
              </a>

              <button
                type="button"
                id="copy-apps-script-btn"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleCopyScript()}
              >
                {copiedScript ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedScript ? 'Đã chép mã Apps Script!' : 'Sao chép mã Google Apps Script'}</span>
              </button>

              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void handleSyncNow()}
                disabled={syncing || !invitation.cloudSyncUrl?.trim()}
              >
                <RefreshCw size={14} className={syncing ? 'spin' : ''} />
                <span>{syncing ? 'Đang kết nối...' : 'Kiểm tra & Đồng bộ ngay'}</span>
              </button>
            </div>

            <ol className="cloud-guide-steps">
              <li>Bấm <strong>Mở Google Sheet Dophin đã tạo sẵn</strong> (đã có đủ 3 tab <code>RSVP</code>, <code>LoiChuc</code>, <code>TongQuan</code>).</li>
              <li>Chọn menu <strong>Tiện ích mở rộng → Apps Script</strong>, xóa mã cũ rồi dán đoạn mã vừa sao chép vào và bấm Lưu.</li>
              <li>Bấm <strong>Triển khai (Deploy) → Tùy chọn triển khai mới → Ứng dụng web</strong>, chọn quyền truy cập <strong>Bất kỳ ai (Anyone)</strong> rồi sao chép URL <code>/exec</code> dán vào ô phía trên và bấm <strong>Xuất bản</strong> lại thiệp!</li>
            </ol>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
