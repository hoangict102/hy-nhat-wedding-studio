import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Layers, Sparkles } from 'lucide-react';
import type {
  GalleryLayoutStyle,
  GalleryPhoto,
  PhotoEffectStyle,
  PhotoFilterStyle,
  PhotoItemAnimation,
} from '../types/invitation';

interface PhotoGallerySectionProps {
  photos: GalleryPhoto[];
  layout: GalleryLayoutStyle;
  photoEffect: PhotoEffectStyle;
  photoFilter: PhotoFilterStyle;
  onSelectPhoto: (photo: { url: string; caption: string }) => void;
}

function resolvePhotoAnimClass(
  itemAnim: PhotoItemAnimation | undefined,
  fallbackEffect: PhotoEffectStyle
): string {
  if (!itemAnim || itemAnim === 'inherit') {
    return `fx-${fallbackEffect}`;
  }
  return `p-anim-${itemAnim}`;
}

export const PhotoGallerySection: React.FC<PhotoGallerySectionProps> = ({
  photos,
  layout,
  photoEffect,
  photoFilter,
  onSelectPhoto,
}) => {
  const filmstripRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  if (!photos || photos.length === 0) return null;

  const safeIdx = activeIndex % photos.length;
  const filterCls = `flt-${photoFilter}`;

  const scrollFilmstrip = (dir: -1 | 1) => {
    const el = filmstripRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * 260, behavior: 'smooth' });
  };

  const nextCard = () => setActiveIndex((i) => (i + 1) % photos.length);
  const prevCard = () => setActiveIndex((i) => (i - 1 + photos.length) % photos.length);

  return (
    <section className="inv-section inv-gallery-section" data-scroll-reveal>
      <p className="inv-section-kicker" data-text-reveal>
        KHOẢNH KHẮC ĐÁNG NHỚ
      </p>
      <h2 className="inv-section-title" data-text-reveal>
        Album Ảnh Cưới
      </h2>

      {/* 1. 3D COVERFLOW PERSPECTIVE CAROUSEL */}
      {layout === 'coverflow-3d' && (
        <div className="inv-coverflow-shell">
          <div className="coverflow-stage">
            {photos.map((photo, index) => {
              let delta = index - safeIdx;
              if (delta > photos.length / 2) delta -= photos.length;
              if (delta < -photos.length / 2) delta += photos.length;
              const abs = Math.abs(delta);
              const isCenter = delta === 0;
              const visible = abs <= 2;

              const tx = delta * 112;
              const tz = isCenter ? 0 : -110 - abs * 30;
              const ry = delta === 0 ? 0 : delta < 0 ? 28 : -28;
              const scale = isCenter ? 1 : Math.max(0.74, 0.86 - (abs - 1) * 0.1);
              const animCls = resolvePhotoAnimClass(photo.animation, photoEffect);

              return (
                <figure
                  key={photo.id}
                  className={`coverflow-slide ${isCenter ? `is-center ${animCls}` : ''}`}
                  style={{
                    zIndex: 10 - abs,
                    opacity: visible ? (isCenter ? 1 : Math.max(0.32, 0.72 - (abs - 1) * 0.25)) : 0,
                    pointerEvents: visible ? 'auto' : 'none',
                    transform: `translate3d(${tx}px, 0, ${tz}px) rotateY(${ry}deg) scale(${scale})`,
                  }}
                  onClick={() => {
                    if (isCenter) {
                      onSelectPhoto({ url: photo.url, caption: photo.caption });
                    } else {
                      setActiveIndex(index);
                    }
                  }}
                >
                  <div className="photo-stage-box">
                    <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} className={filterCls} />
                    <span className="photo-fx-sheen" aria-hidden="true" />
                    {photo.animation === 'polaroid-sway' && (
                      <span className="film-grain-overlay" aria-hidden="true" />
                    )}
                  </div>
                </figure>
              );
            })}
          </div>

          {photos[safeIdx]?.caption && (
            <p className="coverflow-caption">{photos[safeIdx].caption}</p>
          )}

          <div className="coverflow-controls">
            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={prevCard}
              aria-label="Ảnh trước"
            >
              <ChevronLeft size={16} />
            </button>

            <div className="coverflow-dots" role="tablist" aria-label="Chọn ảnh">
              {photos.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  className={`coverflow-dot ${i === safeIdx ? 'is-active' : ''}`}
                  onClick={() => setActiveIndex(i)}
                  aria-label={`Xem ảnh ${i + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={nextCard}
              aria-label="Ảnh kế tiếp"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 2. EDITORIAL MASONRY */}
      {layout === 'editorial-masonry' && (
        <div className="inv-gallery-grid">
          {photos.map((photo, index) => {
            const animCls = resolvePhotoAnimClass(photo.animation, photoEffect);
            return (
              <figure
                key={photo.id}
                data-scroll-reveal
                style={{ '--reveal-delay': `${index * 90}ms` } as React.CSSProperties}
                className={`inv-gallery-card ${index === 0 ? 'is-featured' : ''} ${animCls}`}
                onClick={() => onSelectPhoto({ url: photo.url, caption: photo.caption })}
              >
                <div
                  key={`${photo.id}-${photo.animation || 'inherit'}`}
                  className="photo-stage-box"
                >
                  <img src={photo.url} alt={photo.caption || 'Ảnh cưới'} className={filterCls} />
                  <span className="photo-fx-sheen" aria-hidden="true" />
                </div>
                {photo.caption && <figcaption>{photo.caption}</figcaption>}
              </figure>
            );
          })}
        </div>
      )}

      {/* 3. POLAROID SCATTER SCRAPBOOK */}
      {layout === 'polaroid-scatter' && (
        <div className="inv-polaroid-grid">
          {photos.map((photo, index) => {
            const tilts = [-3.2, 2.4, -1.8, 3.0, -2.5, 1.9];
            const deg = tilts[index % tilts.length];
            const animCls = resolvePhotoAnimClass(photo.animation, photoEffect);
            return (
              <figure
                key={photo.id}
                data-scroll-reveal
                className={`inv-polaroid-item ${animCls}`}
                style={
                  {
                    '--pol-tilt': `${deg}deg`,
                    '--reveal-delay': `${index * 100}ms`,
                  } as React.CSSProperties
                }
                onClick={() => onSelectPhoto({ url: photo.url, caption: photo.caption })}
              >
                <span className="polaroid-tape" aria-hidden="true" />
                <div
                  key={`${photo.id}-${photo.animation || 'inherit'}`}
                  className="photo-stage-box"
                >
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

      {/* 4. 35MM FILMSTRIP CAROUSEL */}
      {layout === 'filmstrip-carousel' && (
        <div className="inv-filmstrip-shell">
          <div className="filmstrip-sprockets" aria-hidden="true" />
          <div ref={filmstripRef} className="inv-filmstrip-track">
            {photos.map((photo, index) => {
              const animCls = resolvePhotoAnimClass(photo.animation, photoEffect);
              return (
                <figure
                  key={photo.id}
                  className={`inv-film-frame ${animCls}`}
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
              );
            })}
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

      {/* 5. INTERACTIVE STACK DECK */}
      {layout === 'stack-deck' && (
        <div className="inv-stack-deck-wrap">
          <div className="inv-stack-stage">
            {photos.map((photo, index) => {
              const offset = (index - safeIdx + photos.length) % photos.length;
              const isFront = offset === 0;
              const visible = offset <= 3;
              const rotate = offset === 0 ? 0 : offset === 1 ? 4.5 : offset === 2 ? -4.5 : 7;
              const translateY = offset * 8;
              const translateX = offset === 1 ? 12 : offset === 2 ? -12 : 0;
              const scale = Math.max(0.86, 1 - offset * 0.05);
              const animCls = resolvePhotoAnimClass(photo.animation, photoEffect);

              return (
                <figure
                  key={photo.id}
                  className={`inv-stack-card ${isFront ? `is-front ${animCls}` : ''}`}
                  style={{
                    zIndex: photos.length - offset,
                    opacity: visible ? 1 - offset * 0.16 : 0,
                    pointerEvents: isFront ? 'auto' : 'none',
                    transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotate}deg) scale(${scale})`,
                  }}
                  onClick={() => {
                    if (isFront) nextCard();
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
              onClick={prevCard}
              aria-label="Tấm trước"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="stack-counter mono">
              <Layers size={13} />
              <span>
                {safeIdx + 1} / {photos.length} • Chạm ảnh để lật
              </span>
            </span>
            <button
              type="button"
              className="inv-mini-circle-btn"
              onClick={nextCard}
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
