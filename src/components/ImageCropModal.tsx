import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Crop, RotateCw, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';

export interface ImageCropModalProps {
  imageSrc: string;
  title?: string;
  defaultAspect?: number;
  frameShape?: 'arch' | 'oval' | 'rect';
  onCancel: () => void;
  onConfirm: (croppedDataUrl: string) => void;
}

const ASPECT_PRESETS: { id: string; label: string; ratio: number | null }[] = [
  { id: 'match', label: 'Khớp khung mẫu', ratio: null },
  { id: '3:4', label: '3:4 Dọc', ratio: 3 / 4 },
  { id: '4:5', label: '4:5 Tạp chí', ratio: 4 / 5 },
  { id: '1:1', label: '1:1 Vuông', ratio: 1 },
  { id: '16:10', label: '16:10 Ngang', ratio: 16 / 10 },
];

export const ImageCropModal: React.FC<ImageCropModalProps> = ({
  imageSrc,
  title = 'Căn chỉnh & Cắt ảnh khớp khung',
  defaultAspect = 3 / 4,
  frameShape = 'rect',
  onCancel,
  onConfirm,
}) => {
  const [aspectId, setAspectId] = useState<string>('match');
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState({ w: 800, h: 1000 });
  const [busy, setBusy] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const activePreset = ASPECT_PRESETS.find((p) => p.id === aspectId);
  const activeAspect = activePreset?.ratio ?? defaultAspect;

  // Stage box dimensions (compact & crisp for both mobile 390px and desktop)
  const maxStageW = 300;
  const maxStageH = 320;
  let frameW = maxStageW;
  let frameH = frameW / activeAspect;
  if (frameH > maxStageH) {
    frameH = maxStageH;
    frameW = frameH * activeAspect;
  }

  // Compute displayed natural dimensions considering rotation
  const isRotated90 = rotation % 180 !== 0;
  const effW = isRotated90 ? naturalSize.h : naturalSize.w;
  const effH = isRotated90 ? naturalSize.w : naturalSize.h;

  // Cover scale so the image always fills the frame at zoom === 1
  const baseScale = Math.max(frameW / Math.max(1, effW), frameH / Math.max(1, effH));
  const dispW = effW * baseScale * zoom;
  const dispH = effH * baseScale * zoom;

  const clampOffset = (nx: number, ny: number, nextZoom = zoom) => {
    const dw = effW * baseScale * nextZoom;
    const dh = effH * baseScale * nextZoom;
    const maxX = Math.max(0, (dw - frameW) / 2);
    const maxY = Math.max(0, (dh - frameH) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nx)),
      y: Math.min(maxY, Math.max(-maxY, ny)),
    };
  };

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setNaturalSize({ w: img.naturalWidth || 800, h: img.naturalHeight || 1000 });
      setOffset({ x: 0, y: 0 });
    };
    img.src = imageSrc;
  }, [imageSrc]);

  useEffect(() => {
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, activeAspect, rotation, naturalSize.w, naturalSize.h]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleReset = () => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  };

  const handleConfirmCrop = async () => {
    setBusy(true);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh để cắt.'));
        el.src = imageSrc;
      });

      const outMax = 1200;
      const outW = activeAspect >= 1 ? outMax : Math.round(outMax * activeAspect);
      const outH = activeAspect >= 1 ? Math.round(outMax / activeAspect) : outMax;

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Trình duyệt không hỗ trợ khung vẽ ảnh.');

      const ratioToOut = outW / frameW;

      ctx.fillStyle = '#F7F2EA';
      ctx.fillRect(0, 0, outW, outH);

      ctx.save();
      ctx.translate(outW / 2 + offset.x * ratioToOut, outH / 2 + offset.y * ratioToOut);
      ctx.rotate((rotation * Math.PI) / 180);
      const drawW = naturalSize.w * baseScale * zoom * ratioToOut;
      const drawH = naturalSize.h * baseScale * zoom * ratioToOut;
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const result = canvas.toDataURL('image/jpeg', 0.86);
      onConfirm(result);
    } catch {
      onConfirm(imageSrc);
    } finally {
      setBusy(false);
    }
  };

  const shapeClass =
    aspectId === 'match'
      ? frameShape === 'arch'
        ? 'shape-arch'
        : frameShape === 'oval'
          ? 'shape-oval'
          : 'shape-rect'
      : 'shape-rect';

  return createPortal(
    <div className="studio-modal-backdrop crop-modal-backdrop" onClick={onCancel} role="dialog" aria-modal="true" aria-label={title}>
      <div className="studio-modal crop-modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="crop-modal-head">
          <div className="crop-modal-title-row">
            <Crop size={16} />
            <strong>{title}</strong>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            style={{ position: 'static' }}
            onClick={onCancel}
            aria-label="Đóng cửa sổ cắt ảnh"
          >
            <X size={16} />
          </button>
        </div>

        <div className="crop-aspect-row">
          {ASPECT_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`cat-pill ${aspectId === preset.id ? 'is-active' : ''}`}
              onClick={() => setAspectId(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>

        <p className="crop-hint-text">Kéo ảnh để căn giữa khuôn mặt cô dâu chú rể vừa vặn trong khung</p>

        <div className="crop-stage-outer">
          <div
            ref={stageRef}
            className={`crop-stage-frame ${shapeClass}`}
            style={{ width: Math.round(frameW), height: Math.round(frameH) }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            <img
              src={imageSrc}
              alt="Xem trước cắt ảnh"
              draggable={false}
              className="crop-stage-img"
              style={{
                width: naturalSize.w * baseScale * zoom,
                height: naturalSize.h * baseScale * zoom,
                transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg)`,
              }}
            />
            <div className="crop-grid-overlay" aria-hidden="true" />
          </div>
        </div>

        <div className="crop-controls-bar">
          <div className="crop-zoom-row">
            <ZoomOut size={15} />
            <input
              type="range"
              id="crop-zoom-slider"
              min={1}
              max={3}
              step={0.02}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Phóng to thu nhỏ ảnh"
            />
            <ZoomIn size={15} />
            <span className="mono crop-zoom-val">{zoom.toFixed(1)}x</span>
          </div>

          <div className="crop-tool-btns">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setRotation((r) => (r + 90) % 360)}
            >
              <RotateCw size={14} />
              <span>Xoay 90°</span>
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
              <RotateCcw size={14} />
              <span>Đặt lại</span>
            </button>
          </div>
        </div>

        <div className="crop-modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Hủy
          </button>
          <button
            type="button"
            id="confirm-crop-photo-btn"
            className="btn btn-primary"
            onClick={() => void handleConfirmCrop()}
            disabled={busy}
          >
            <Check size={15} />
            <span>{busy ? 'Đang cắt ảnh...' : 'Áp dụng ảnh đã cắt'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
