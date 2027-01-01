import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react';
import type {
  GalleryLayoutStyle,
  GalleryPhoto,
  PhotoEffectStyle,
  PhotoFilterStyle,
} from '../types/invitation';

interface PhotoGallerySectionProps {
  photos: GalleryPhoto[];
  layout: GalleryLayoutStyle;
  photoEffect: PhotoEffectStyle;
  photoFilter: PhotoFilterStyle;
  onSelectPhoto: (photo: { url: string; caption: string }) => void;
}

export const PhotoGallerySection: React.FC<PhotoGallerySectionProps> = ({
  photos,
  layout,
  photoEffect,
  photoFilter,
  onSelectPhoto,
}) => {
  const filmstripRef = useRef<HTMLDivElement | null>(null);
  const [deckIndex, setDeckIndex] = useState(0);

  if (!photos || photos.length === 0) return null;

  const effectCls = `fx-${photoEffect}`;
  const filterCls = `flt-${photoFilter}`;

  const scrollFilmstrip = (dir: -1 | 1) => {
    const el = filmstripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  const nextDeckCard = () => {
    setDeckIndex((i) => (i + 1) % photos.length);
  };

  const prevDeckCard = () => {
    setDeckIndex((i) => (i - 1 + photos.length) % photos.length);
  };

  return (
    <section className="inv-section inv-gallery-section">
      <p className="inv-section-kicker">KHOẢNH KHẮC ĐÁNG NHỚ</p>
      <h2 className="inv-section-title">Album Ảnh Cưới</h2>

      {/* 1. EDITORIAL MASONRY */}
      {layout === 'editorial-masonry' && (
        <div className="inv-gallery-grid">
          {photos.map((photo, index) => (
            <figure
              key={photo.id}
              className={`inv-gallery-card ${index === 0 ? 'is-featured' : ''} ${effectCls}`}
              onClick={() => onSelectPhoto({ url: photo.url, caption: photo.caption })}
            >
              <div className="photo-stage-box">
                <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} className={filterCls} />
                <span className="photo-fx-sheen" aria-hidden="true" />
              </div>
              {photo.caption && <figcaption>{photo.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      {/* 2. POLAROID SCATTER SCRAPBOOK */}
      {layout === 'polaroid-scatter' && (
        <div className="inv-polaroid-grid">
          {photos.map((photo, index) => {
            const tilts = [-3.2, 2.4, -1.8, 3.0, -2.5, 1.9];
            const deg = tilts[index % tilts.length];
            return (
              <figure
                key={photo.id}
                className={`inv-polaroid-item ${effectCls}`}
                style={{ '--pol-tilt': `${deg}deg` } as React.CSSProperties}
                onClick={() => onSelectPhoto({ url: photo.url, caption: photo.caption })}
              >
                <span className="polaroid-tape" aria-hidden="true" />
                <div className="photo-stage-box">
                  <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} className={filterCls} />
                  <span className="photo-fx-sheen" aria-hidden="true" />
                </div>
                <figcaption>
                  {photo.caption || `Kỷ niệm #${String(index + 1).padStart(2, '0')}`}
                </figcaption>
              </figure>
            );
          })}
        </div>
      )}

      {/* 3. 35MM FILMSTRIP CAROUSEL */}
      {layout === 'filmstrip-carousel' && (
        <div className="inv-filmstrip-shell">
          <div className="filmstrip-sprockets" aria-hidden="true" />
          <div ref={filmstripRef} className="inv-filmstrip-track">
            {photos.map((photo, index) => (
              <figure
                key={photo.id}
                className={`inv-film-frame ${effectCls}`}
                onClick={() => onSelectPhoto({ url: photo.url, caption: photo.caption })}
              >
                <div className="film-frame-code mono">
                  <span>HY-NHAT 400</span>
                  <span>{String(index + 1).padStart(2, '0')}A</span>
                </div>
                <div className="photo-stage-box">
                  <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} className={filterCls} />
                  <span className="photo-fx-sheen" aria-hidden="true" />
                </div>
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            ))}
          </div>
          <div className="filmstrip-sprockets" aria-hidden="true" />
          <div className="filmstrip-controls">
            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={() => scrollFilmstrip(-1)}
              aria-label="Ảnh trước"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="mono filmstrip-hint">Vuốt hoặc bấm để xem cuộn phim</span>
            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={() => scrollFilmstrip(1)}
              aria-label="Ảnh kế tiếp"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 4. INTERACTIVE STACK DECK */}
      {layout === 'stack-deck' && (
        <div className="inv-stack-deck-wrap">
          <div className="inv-stack-stage">
            {photos.map((photo, index) => {
              const offset = (index - deckIndex + photos.length) % photos.length;
              const isFront = offset === 0;
              const visible = offset <= 3;
              const rotate = offset === 0 ? 0 : offset === 1 ? 4.5 : offset === 2 ? -4.5 : 7;
              const translateY = offset * 8;
              const translateX = offset === 1 ? 12 : offset === 2 ? -12 : 0;
              const scale = Math.max(0.86, 1 - offset * 0.05);

              return (
                <figure
                  key={photo.id}
                  className={`inv-stack-card ${isFront ? `is-front ${effectCls}` : ''}`}
                  style={{
                    zIndex: photos.length - offset,
                    opacity: visible ? 1 - offset * 0.16 : 0,
                    pointerEvents: isFront ? 'auto' : 'none',
                    transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotate}deg) scale(${scale})`,
                  }}
                  onClick={() => {
                    if (isFront) nextDeckCard();
                  }}
                >
                  <div className="photo-stage-box">
                    <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} className={filterCls} />
                    <span className="photo-fx-sheen" aria-hidden="true" />
                  </div>
                  <figcaption>
                    <span>{photo.caption || 'Khoảnh khắc hạnh phúc'}</span>
                    <button
                      type="button"
                      className="stack-zoom-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectPhoto({ url: photo.url, caption: photo.caption });
                      }}
                    >
                      <Sparkles size={12} />
                      <span>Phóng to</span>
                    </button>
                  </figcaption>
                </figure>
              );
            })}
          </div>

          <div className="stack-deck-controls">
            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={prevDeckCard}
              aria-label="Tấm trước"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="stack-counter mono">
              <Layers size={13} />
              <span>
                {deckIndex + 1} / {photos.length} • Chạm ảnh để lật
              </span>
            </span>
            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={nextDeckCard}
              aria-label="Tấm kế tiếp"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
