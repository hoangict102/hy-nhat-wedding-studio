import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, ExternalLink, FolderOpen, Music, Trash2, Users, X } from 'lucide-react';
import type { SavedInvitationSummary } from '../types/invitation';
import { generateQrDataUrl } from '../utils/qrUtils';

interface ShareModalProps {
  sharePath: string;
  coupleLabel: string;
  onClose: () => void;
  onOpenPublic: (path: string) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  sharePath,
  coupleLabel,
  onClose,
  onOpenPublic,
}) => {
  const fullUrl = sharePath.startsWith('#')
    ? `${window.location.origin}${window.location.pathname}${sharePath}`
    : `${window.location.origin}${sharePath}`;
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void generateQrDataUrl(fullUrl, '#8E292B').then(setQrUrl);
  }, [fullUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return createPortal(
    <div className="studio-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="studio-modal" onClick={(e) => e.stopPropagation()}>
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
        <p className="modal-desc">
          Thiệp cưới cùng đoạn nhạc bạn đã cắt đã được lưu. Gửi đường dẫn hoặc mã QR bên dưới cho khách mời.
        </p>

        {qrUrl && (
          <div className="share-qr-box">
            <img src={qrUrl} alt="Mã QR thiệp cưới" />
          </div>
        )}

        <div className="share-link-row">
          <input type="text" readOnly value={fullUrl} className="mono" />
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleCopy()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Đã chép' : 'Sao chép'}</span>
          </button>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onOpenPublic(sharePath)}
          >
            <ExternalLink size={16} />
            <span>Mở trang thiệp khách mời</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Quay lại chỉnh sửa thiệp
          </button>
        </div>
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
