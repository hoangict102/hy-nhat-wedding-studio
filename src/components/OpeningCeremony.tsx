import React from 'react';
import { Music } from 'lucide-react';
import type { OpeningAnimationStyle } from '../types/invitation';
import { BlossomBranchSvg, FoldingFanSvg, RedLanternSvg } from './HeritageOrnaments';

interface OpeningCeremonyProps {
  styleType: OpeningAnimationStyle;
  isHeritageTheme: boolean;
  isOpening: boolean;
  ceremonyType: string;
  groomShort: string;
  brideShort: string;
  initials: string;
  dateText: string;
  guestLabel: string;
  musicEnabled: boolean;
  musicTitle: string;
  onOpen: () => void;
}

export const OpeningCeremony: React.FC<OpeningCeremonyProps> = ({
  styleType,
  isHeritageTheme,
  isOpening,
  ceremonyType,
  groomShort,
  brideShort,
  initials,
  dateText,
  guestLabel,
  musicEnabled,
  musicTitle,
  onOpen,
}) => {
  const sealGlyph = isHeritageTheme ? '囍' : initials;

  // 1. SPLIT IMPERIAL DOORS OR VELVET CURTAINS (Dual-panel parting opening!)
  if (styleType === 'split-doors' || styleType === 'curtain-velvet') {
    const isCurtain = styleType === 'curtain-velvet';
    return (
      <div
        className={`envelope-overlay opening-mode-${styleType} ${isOpening ? 'is-opening' : ''}`}
      >
        <div className={`split-panel split-left ${isCurtain ? 'is-curtain' : 'is-door'}`}>
          <div className="split-panel-trim" />
        </div>
        <div className={`split-panel split-right ${isCurtain ? 'is-curtain' : 'is-door'}`}>
          <div className="split-panel-trim" />
        </div>

        <div className="split-center-medallion">
          <p className="envelope-kicker">THIỆP MỜI {ceremonyType.toUpperCase()}</p>
          <h2 className="envelope-names">
            {groomShort} <em>&amp;</em> {brideShort}
          </h2>
          <p className="envelope-date-line">{dateText}</p>
          <p className="envelope-thanmoi">Thân Mời</p>
          <div className="envelope-guest-pill">{guestLabel}</div>

          <button
            type="button"
            id="open-envelope-btn"
            className="split-seal-trigger"
            onClick={onOpen}
            aria-label="Mở thiệp cưới"
          >
            <span className="split-seal-circle">{sealGlyph}</span>
            <span className="split-seal-label">
              {isCurtain ? 'Chạm để vén màn mở thiệp' : 'Chạm dấu ấn để mở cổng thiệp'}
            </span>
          </button>

          {musicEnabled && (
            <p className="envelope-music-hint">
              <Music size={13} />
              <span>Kèm bản nhạc: {musicTitle}</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  // 2. WAX ENVELOPE 3D FLAP / PETAL BURST / IRIS BLOOM / BOOK FLIP 3D
  return (
    <div
      className={`envelope-overlay opening-mode-${styleType} ${
        isHeritageTheme ? 'is-heritage-cover' : ''
      } ${isOpening ? 'is-opening' : ''}`}
    >
      {isHeritageTheme && (
        <div className="cover-songhy-field" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 19 + 7) % 92}%`,
                top: `${(i * 23 + 9) % 88}%`,
                fontSize: `${20 + (i % 3) * 14}px`,
                opacity: 0.08 + (i % 3) * 0.05,
              }}
            >
              囍
            </span>
          ))}
        </div>
      )}

      {styleType === 'iris-bloom' && <div className="iris-bloom-ring" aria-hidden="true" />}

      <div className={`envelope-card card-mode-${styleType}`}>
        {styleType === 'book-flip' && <div className="book-spine-shadow" aria-hidden="true" />}

        {styleType === 'petal-burst' || isHeritageTheme ? (
          <>
            <BlossomBranchSvg className="env-blossom-tl" />
            <RedLanternSvg className="env-lantern-tr" />
            <FoldingFanSvg className="env-fan-bl" />
          </>
        ) : (
          <div className="envelope-flap-top" />
        )}

        <div className="envelope-inner-border">
          <div className="envelope-top-seal" aria-hidden="true">
            {sealGlyph}
          </div>

          <p className="envelope-kicker">THIỆP MỜI {ceremonyType.toUpperCase()}</p>
          <h2 className="envelope-names">
            {groomShort} <em>&amp;</em> {brideShort}
          </h2>
          <div className="envelope-fleuron">
            <span />
            <i>❦</i>
            <span />
          </div>
          <p className="envelope-date-line">{dateText}</p>

          <p className="envelope-thanmoi">Thân Mời</p>
          <div className="envelope-guest-pill">{guestLabel}</div>

          <button
            type="button"
            id="open-envelope-btn"
            className="envelope-open-cta"
            onClick={onOpen}
            aria-label="Mở phong bì thiệp cưới"
          >
            <span>
              {styleType === 'book-flip'
                ? 'Lật mở trang thiệp'
                : styleType === 'iris-bloom'
                  ? 'Chạm để nở thiệp'
                  : 'Mở thiệp'}
            </span>
          </button>

          {musicEnabled && (
            <p className="envelope-music-hint">
              <Music size={13} />
              <span>Kèm bản nhạc: {musicTitle}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
