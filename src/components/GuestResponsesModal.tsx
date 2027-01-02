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
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(() =>
    invitation.cloudSyncUrl?.startsWith('https://script.google.com/') ? 4 : 1
  );
  const [cloudUrlDraft, setCloudUrlDraft] = useState(invitation.cloudSyncUrl || '');
  const [urlHint, setUrlHint] = useState<{ kind: 'ok' | 'warn' | 'error'; text: string } | null>(
    null
  );

  const validateCloudUrl = (raw: string): { valid: boolean; kind: 'ok' | 'warn' | 'error'; text: string } | null => {
    const val = raw.trim();
    if (!val) return null;
    if (val.includes('function doPost') || val.includes('SpreadsheetApp') || val.startsWith('//')) {
      return {
        valid: false,
        kind: 'error',
        text: 'Ôi, bạn vừa dán nhầm đoạn mã lệnh! Đoạn mã đó dùng để dán ở Bước 2 (trong Google Sheet). Ở ô này chỉ dán đường link bắt đầu bằng https://script.google.com/... thôi nhé.',
      };
    }
    if (val.includes('docs.google.com/spreadsheets')) {
      return {
        valid: false,
        kind: 'warn',
        text: 'Đây là link mở bảng tính Google Sheet, chưa phải link kết nối tự động. Hãy làm nhanh Bước 3 để lấy link bắt đầu bằng https://script.google.com/macros/s/.../exec nhé!',
      };
    }
    if (/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec(\?.*)?$/i.test(val)) {
      return {
        valid: true,
        kind: 'ok',
        text: 'Link kết nối hợp lệ! Bấm "Kết nối & Kiểm tra ngay" bên dưới là xong.',
      };
    }
    return {
      valid: false,
      kind: 'warn',
      text: 'Link kết nối chuẩn sẽ bắt đầu bằng https://script.google.com/macros/s/... và kết thúc bằng /exec.',
    };
  };

  const handleCloudUrlChange = (val: string) => {
    setCloudUrlDraft(val);
    const check = validateCloudUrl(val);
    setUrlHint(check ? { kind: check.kind, text: check.text } : null);
    if (!val.trim() || check?.valid) {
      onUpdateCloudSyncUrl(val.trim());
    }
  };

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

        {/* TAB 3: BEGINNER-FRIENDLY 4-STEP GOOGLE SHEET CLOUD SYNC WIZARD */}
        {tab === 'cloud' && (
          <div className="dashboard-tab-body cloud-sync-panel">
            <div className="cloud-hero-banner">
              <div className="cloud-hero-status">
                <Cloud size={18} />
                <div>
                  <strong>
                    {invitation.cloudSyncUrl?.startsWith('https://script.google.com/')
                      ? 'Đã kết nối Google Sheet tự động!'
                      : 'Tự động lưu khách mời vào Google Sheet miễn phí'}
                  </strong>
                  <small>
                    Mỗi khi khách bấm xác nhận tham dự hoặc gửi lời chúc trên điện thoại, tên khách sẽ tự động lưu ngay vào bảng Google Sheet riêng của bạn.
                  </small>
                </div>
              </div>
            </div>

            {/* 4-Step Progress Stepper */}
            <div className="cloud-wizard-stepper" role="tablist" aria-label="4 bước kết nối Google Sheet">
              {(
                [
                  { step: 1 as const, label: 'Mở bảng' },
                  { step: 2 as const, label: 'Dán mã' },
                  { step: 3 as const, label: 'Lấy link' },
                  { step: 4 as const, label: 'Kết nối' },
                ] as const
              ).map((item) => (
                <button
                  key={item.step}
                  type="button"
                  id={`cloud-step-btn-${item.step}`}
                  className={`cloud-step-pill ${wizardStep === item.step ? 'is-active' : ''} ${
                    wizardStep > item.step ? 'is-done' : ''
                  }`}
                  onClick={() => setWizardStep(item.step)}
                >
                  <span className="cloud-step-dot">{wizardStep > item.step ? '✓' : item.step}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>

            {/* STEP 1 */}
            {wizardStep === 1 && (
              <div className="cloud-wizard-card" id="cloud-wizard-step-1">
                <h3>Bước 1/4: Mở bảng Google Sheet đã tạo sẵn cho bạn</h3>
                <p>
                  Dophin đã tạo sẵn bảng quản lý khách mời riêng trên tài khoản Google của bạn (có sẵn 3 trang: <strong>RSVP</strong>, <strong>Lời chúc</strong> và <strong>Tổng quan</strong>).
                </p>
                <div className="cloud-wizard-actions">
                  <a
                    href="https://docs.google.com/spreadsheets/d/1TPUO4O_mv3cHusJJ_kxwiwfCiT2KMAFcqjZBlmYtnns/edit"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary"
                  >
                    <ExternalLink size={15} />
                    <span>Mở Google Sheet của bạn</span>
                  </a>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setWizardStep(2)}
                  >
                    Đã mở xong → Sang Bước 2
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2 */}
            {wizardStep === 2 && (
              <div className="cloud-wizard-card" id="cloud-wizard-step-2">
                <h3>Bước 2/4: Chép đoạn mã tự động vào Google Sheet</h3>
                <p>Chỉ cần làm đúng 1 lần duy nhất, không cần biết lập trình:</p>
                <ol className="cloud-simple-list">
                  <li>Bấm nút đỏ <strong>Sao chép đoạn mã tự động</strong> bên dưới.</li>
                  <li>
                    Quay sang trang Google Sheet vừa mở → trên thanh menu bấm{' '}
                    <strong>Tiện ích mở rộng → Apps Script</strong>.
                  </li>
                  <li>
                    Bôi đen xóa hết chữ cũ trong ô soạn thảo → bấm <strong>Dán (Ctrl + V)</strong> → bấm <strong>Lưu (Ctrl + S)</strong>.
                  </li>
                </ol>
                <div className="cloud-wizard-actions">
                  <button
                    type="button"
                    id="copy-apps-script-btn"
                    className="btn btn-primary"
                    onClick={() => void handleCopyScript()}
                  >
                    {copiedScript ? <Check size={15} /> : <Copy size={15} />}
                    <span>
                      {copiedScript
                        ? 'Đã sao chép xong! Hãy dán vào Apps Script'
                        : 'Sao chép đoạn mã tự động'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setWizardStep(3)}
                  >
                    Đã dán &amp; lưu → Sang Bước 3
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3 */}
            {wizardStep === 3 && (
              <div className="cloud-wizard-card" id="cloud-wizard-step-3">
                <h3>Bước 3/4: Bấm nút “Triển khai” để lấy đường link</h3>
                <p>Vẫn ở màn hình Apps Script đó, bạn bấm theo đúng 4 chạm sau:</p>
                <ol className="cloud-simple-list">
                  <li>
                    Bấm nút xanh <strong>Triển khai (Deploy)</strong> ở góc trên bên phải → chọn{' '}
                    <strong>Tùy chọn triển khai mới</strong>.
                  </li>
                  <li>
                    Bấm biểu tượng bánh răng ⚙ bên trái → chọn <strong>Ứng dụng web</strong>.
                  </li>
                  <li>
                    Ở dòng <strong>Ai có quyền truy cập</strong>, chọn{' '}
                    <strong>Bất kỳ ai (Anyone)</strong>.
                  </li>
                  <li>
                    Bấm <strong>Triển khai</strong> (nếu hiện bảng cấp quyền Google, bấm <em>Cho phép</em>) → bấm <strong>Sao chép</strong> đường link <code>https://script.google.com/.../exec</code>.
                  </li>
                </ol>
                <div className="cloud-wizard-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setWizardStep(4)}
                  >
                    Đã sao chép link → Sang Bước 4
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setWizardStep(2)}
                  >
                    ← Quay lại Bước 2
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4 */}
            {wizardStep === 4 && (
              <div className="cloud-wizard-card" id="cloud-wizard-step-4">
                <h3>Bước 4/4: Dán đường link vào ô dưới đây là hoàn tất!</h3>
                <label className="form-field" style={{ marginBottom: 8 }}>
                  <span>Dán link bắt đầu bằng https://script.google.com/.../exec</span>
                  <input
                    type="url"
                    id="cloud-sync-url-input"
                    placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                    value={cloudUrlDraft}
                    onChange={(e) => handleCloudUrlChange(e.target.value)}
                  />
                </label>

                {urlHint && (
                  <div className={`cloud-url-feedback is-${urlHint.kind}`} role="alert">
                    {urlHint.text}
                  </div>
                )}

                <div className="cloud-wizard-actions">
                  <button
                    type="button"
                    id="cloud-sync-test-btn"
                    className="btn btn-primary"
                    onClick={() => void handleSyncNow()}
                    disabled={syncing || !invitation.cloudSyncUrl?.trim()}
                  >
                    <RefreshCw size={15} className={syncing ? 'spin' : ''} />
                    <span>{syncing ? 'Đang kiểm tra...' : 'Kết nối & Đồng bộ ngay'}</span>
                  </button>
                  {cloudUrlDraft && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setCloudUrlDraft('');
                        setUrlHint(null);
                        onUpdateCloudSyncUrl('');
                      }}
                    >
                      Xóa ô dán lại
                    </button>
                  )}
                </div>
                <p className="cloud-final-tip">
                  Sau khi kết nối thành công, hãy bấm <strong>Lưu &amp; Xuất bản</strong> lại thiệp 1 lần để link mới gửi khách tự động lưu vào Google Sheet!
                </p>
              </div>
            )}

            {/* Quick Zero-Setup Alternative */}
            <div className="cloud-quick-alt">
              <span>Không muốn cài Google Sheet? Bạn vẫn có thể xuất nhanh danh sách khách tại máy này:</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  exportRsvpsToCsv(rsvps, `${invitation.groomShort}-${invitation.brideShort}`)
                }
                disabled={rsvps.length === 0}
              >
                <Download size={13} />
                <span>Tải file Excel (.csv)</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
