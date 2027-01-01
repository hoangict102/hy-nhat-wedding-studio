import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Info,
  MessageSquare,
  Music,
  Plus,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { SavedInvitationSummary, WeddingInvitation } from '../types/invitation';
import { generateQrDataUrl } from '../utils/qrUtils';
import { exportWeddingStoryPng } from '../utils/storyExporter';

interface ShareModalProps {
  sharePath: string;
  invitation: WeddingInvitation;
  hadLocalMedia?: boolean;
  onUpdateGuestNames?: (names: string[]) => void;
  onClose: () => void;
  onOpenPublic: (path: string) => void;
}

function buildGuestUrl(sharePath: string, guestName: string): string {
  const encoded = encodeURIComponent(guestName.trim());
  if (sharePath.startsWith('#')) {
    return `${window.location.origin}${window.location.pathname}?guest=${encoded}${sharePath}`;
  }
  const sep = sharePath.includes('?') ? '&' : '?';
  return `${window.location.origin}${sharePath}${sep}guest=${encoded}`;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  sharePath,
  invitation,
  hadLocalMedia = false,
  onUpdateGuestNames,
  onClose,
  onOpenPublic,
}) => {
  const coupleLabel = `${invitation.groomShort} & ${invitation.brideShort}`;
  const fullUrl = sharePath.startsWith('#')
    ? `${window.location.origin}${window.location.pathname}${sharePath}`
    : `${window.location.origin}${sharePath}`;

  const [activeMode, setActiveMode] = useState<'share' | 'guests'>('share');
  const [qrUrl, setQrUrl] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [exportingStory, setExportingStory] = useState(false);
  const [newGuestInput, setNewGuestInput] = useState('');

  const guestNames = invitation.guestNames?.length
    ? invitation.guestNames
    : ['Gia đình Anh Tuấn', 'Chị Minh Anh', 'Bạn Hoàng Nam'];

  useEffect(() => {
    void generateQrDataUrl(fullUrl, '#8E292B').then(setQrUrl).catch(() => setQrUrl(''));
  }, [fullUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // ignore
    }
  };

  const handleExportStory = async () => {
    setExportingStory(true);
    try {
      await exportWeddingStoryPng(invitation, fullUrl);
    } finally {
      setExportingStory(false);
    }
  };

  const handleAddGuests = () => {
    const entries = newGuestInput
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (entries.length === 0) return;
    const merged = Array.from(new Set([...guestNames, ...entries]));
    onUpdateGuestNames?.(merged);
    setNewGuestInput('');
  };

  const handleRemoveGuest = (name: string) => {
    onUpdateGuestNames?.(guestNames.filter((g) => g !== name));
  };

  const buildZaloMessage = (guest: string) => {
    const link = buildGuestUrl(sharePath, guest);
    return `Trân trọng kính mời ${guest} đến chung vui trong ngày ${invitation.ceremonyType} của ${invitation.groomShort} & ${invitation.brideShort} (${invitation.banquetTime}, ngày ${invitation.eventDate.split('-').reverse().join('/')}).\nXem thiệp cưới online tại đây: ${link}`;
  };

  const handleCopyAllGuests = () => {
    const allLines = guestNames
      .map((g, i) => `${i + 1}. ${g}: ${buildGuestUrl(sharePath, g)}`)
      .join('\n');
    void copyText(allLines, 'copy-all-guests');
  };

  return createPortal(
    <div className="studio-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="studio-modal studio-modal-share" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Đóng hộp thoại chia sẻ"
        >
          <X size={18} />
        </button>

        <p className="eyebrow-text">ĐÃ XUẤT BẢN THIỆP CƯỚI</p>
        <h2 className="modal-title">{coupleLabel}</h2>

        <div className="segmented-inline share-mode-tabs">
          <button
            type="button"
            className={activeMode === 'share' ? 'is-active' : ''}
            onClick={() => setActiveMode('share')}
          >
            Link chung &amp; Ảnh Story
          </button>
          <button
            type="button"
            id="share-guests-tab-btn"
            className={activeMode === 'guests' ? 'is-active' : ''}
            onClick={() => setActiveMode('guests')}
          >
            <UserPlus size={13} style={{ marginRight: 4, verticalAlign: '-2px' }} />
            Link riêng khách ({guestNames.length})
          </button>
        </div>

        {activeMode === 'share' ? (
          <>
            <p className="modal-desc">
              Gửi trực tiếp link, mã QR qua Zalo/Messenger hoặc tải ảnh Story 9:16 đăng Facebook/Instagram!
            </p>

            {qrUrl && (
              <div className="share-qr-box">
                <img src={qrUrl} alt="Mã QR thiệp cưới" />
              </div>
            )}

            <div className="share-link-row">
              <input type="text" readOnly value={fullUrl} className="mono" />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void copyText(fullUrl, 'main-link')}
              >
                {copiedKey === 'main-link' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedKey === 'main-link' ? 'Đã chép' : 'Sao chép'}</span>
              </button>
            </div>

            {hadLocalMedia && (
              <div className="share-media-note">
                <Info size={14} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>
                  Link chia sẻ tĩnh đã gói gọn tên, ngày giờ, địa điểm, mẫu thiệp, thời gian hiệu ứng, QR mừng cưới và nhạc mẫu cho mọi máy mở được. Nếu dùng ảnh cưới riêng trên GitHub Pages, hãy dán link ảnh trực tuyến trong mục Ảnh &amp; Lời chúc.
                </span>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                id="export-story-png-btn"
                className="btn btn-secondary"
                onClick={() => void handleExportStory()}
                disabled={exportingStory}
              >
                <Download size={15} />
                <span>{exportingStory ? 'Đang xuất ảnh...' : 'Tải ảnh Story 9:16 (PNG)'}</span>
              </button>
              <button
                type="button"
                id="open-shared-invite-btn"
                className="btn btn-primary"
                onClick={() => onOpenPublic(sharePath)}
              >
                <ExternalLink size={16} />
                <span>Mở trang thiệp khách mời</span>
              </button>
            </div>
          </>
        ) : (
          <div className="guest-batch-panel">
            <p className="modal-desc" style={{ marginBottom: 10 }}>
              Nhập tên từng khách mời (mỗi tên một dòng hoặc cách nhau dấu phẩy) để tạo link ghi sẵn <strong>“Thân mời [Tên Khách]”</strong> trên bìa thiệp!
            </p>

            <div className="guest-add-row">
              <input
                type="text"
                id="new-guest-name-input"
                placeholder="VD: Gia đình Chú Tư, Chị Lan, Bạn Huy..."
                value={newGuestInput}
                onChange={(e) => setNewGuestInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddGuests();
                  }
                }}
              />
              <button
                type="button"
                id="add-guest-name-btn"
                className="btn btn-primary btn-sm"
                onClick={handleAddGuests}
              >
                <Plus size={14} />
                <span>Thêm</span>
              </button>
            </div>

            <div className="guest-links-list">
              {guestNames.map((guest) => {
                const gLink = buildGuestUrl(sharePath, guest);
                return (
                  <div key={guest} className="guest-link-item">
                    <div className="guest-link-info">
                      <strong>{guest}</strong>
                      <small className="mono">?guest={encodeURIComponent(guest)}</small>
                    </div>
                    <div className="guest-link-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => void copyText(gLink, `link-${guest}`)}
                        title="Sao chép link riêng của khách này"
                      >
                        {copiedKey === `link-${guest}` ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === `link-${guest}` ? 'Đã chép' : 'Link'}</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => void copyText(buildZaloMessage(guest), `zalo-${guest}`)}
                        title="Sao chép lời mời kèm link để dán Zalo"
                      >
                        {copiedKey === `zalo-${guest}` ? (
                          <Check size={12} />
                        ) : (
                          <MessageSquare size={12} />
                        )}
                        <span>{copiedKey === `zalo-${guest}` ? 'Đã chép' : 'Tin Zalo'}</span>
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => handleRemoveGuest(guest)}
                        title="Xóa khỏi danh sách"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="modal-actions" style={{ marginTop: 12 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyAllGuests}
              >
                {copiedKey === 'copy-all-guests' ? <Check size={14} /> : <Copy size={14} />}
                <span>
                  {copiedKey === 'copy-all-guests'
                    ? 'Đã chép toàn bộ danh sách!'
                    : `Chép tất cả ${guestNames.length} link`}
                </span>
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
                Đóng
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface SavedDrawerProps {
  items: SavedInvitationSummary[];
  onClose: () => void;
  onLoad: (slug: string) => void;
  onDelete: (slug: string) => void;
  onOpenPublic: (slug: string) => void;
}

export const SavedInvitationsModal: React.FC<SavedDrawerProps> = ({
  items,
  onClose,
  onLoad,
  onDelete,
  onOpenPublic,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div className="studio-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="studio-modal studio-modal-wide" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="modal-close-btn"
          onClick={onClose}
          aria-label="Đóng kho lưu trữ"
        >
          <X size={18} />
        </button>

        <p className="eyebrow-text">KHO LƯU TRỮ &amp; KHÁCH MỜI</p>
        <h2 className="modal-title">Thiệp cưới đã lưu</h2>

        {items.length === 0 ? (
          <div className="empty-saved-box">
            <FolderOpen size={28} />
            <p>Chưa có thiệp nào được xuất bản. Hãy nhấn “Lưu &amp; Xuất bản” để tạo đường dẫn chia sẻ đầu tiên!</p>
          </div>
        ) : (
          <div className="saved-list">
            {items.map((item) => (
              <div key={item.slug} className="saved-row">
                <div className="saved-row-main">
                  <strong>
                    {item.groomName} &amp; {item.brideName}
                  </strong>
                  <div className="saved-row-meta">
                    <span className="mono">/invite/{item.slug}</span>
                    <span>•</span>
                    <span>
                      <Users size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                      {item.rsvpCount} phản hồi ({item.attendingGuests} khách)
                    </span>
                    {item.hasCustomAudio && (
                      <>
                        <span>•</span>
                        <span>
                          <Music size={12} style={{ verticalAlign: '-1px', marginRight: 3 }} />
                          {item.musicTitle || 'Có nhạc cắt'}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <div className="saved-row-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onLoad(item.slug)}
                  >
                    Chỉnh sửa
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onOpenPublic(item.slug)}
                  >
                    <ExternalLink size={13} />
                    <span>Xem</span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    title="Xóa thiệp"
                    onClick={() => onDelete(item.slug)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
