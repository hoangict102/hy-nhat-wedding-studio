import React, { useState } from 'react';
import { ArrowUp, Heart, Sparkles } from 'lucide-react';
import type { ClosingEffectStyle } from '../types/invitation';
import { MonogramSeal } from './HeritageOrnaments';

interface ClosingFinaleProps {
  effect: ClosingEffectStyle;
  isHeritageTheme: boolean;
  initials: string;
  groomShort: string;
  brideShort: string;
  dateDisplay: string;
  onScrollTop: () => void;
}

const PARTICLE_GLYPHS: Record<ClosingEffectStyle, string[]> = {
  'golden-sparks': ['✦', '✧', '✴', '✦', '•'],
  'crimson-hearts': ['❤', '♥', '✦', '❤', '♡'],
  'sakura-shower': ['❀', '✿', '❁', '❀', '✦'],
  'starlight-glow': ['★', '✦', '✧', '✶', '✦'],
};

export const ClosingFinale: React.FC<ClosingFinaleProps> = ({
  effect,
  isHeritageTheme,
  groomShort,
  brideShort,
  dateDisplay,
  onScrollTop,
}) => {
  const [burstKey, setBurstKey] = useState(0);
  const glyphs = PARTICLE_GLYPHS[effect] || PARTICLE_GLYPHS['golden-sparks'];

  return (
    <footer className={`inv-footer closing-finale closing-${effect}`} data-scroll-reveal>
      {/* Celebratory Closing Particle Shower */}
      <div key={burstKey} className="closing-particles" aria-hidden="true">
        {Array.from({ length: 16 }).map((_, idx) => {
          const angle = -75 + (idx / 15) * 150;
          const dist = 56 + (idx % 4) * 28;
          return (
            <span
              key={idx}
              className="closing-particle"
              style={
                {
                  left: `${8 + ((idx * 17) % 84)}%`,
                  '--p-dx': `${Math.round(Math.sin((angle * Math.PI) / 180) * dist)}px`,
                  '--p-dy': `${-Math.round(45 + (idx % 5) * 22)}px`,
                  animationDelay: `${(idx % 6) * 0.18}s`,
                } as React.CSSProperties
              }
            >
              {glyphs[idx % glyphs.length]}
            </span>
          );
        })}
      </div>

      <div className="closing-divider-ornament" aria-hidden="true">
        <span />
        <Heart size={14} />
        <span />
      </div>

      <div className="inv-monogram-badge closing-crest is-monogram-host">
        <MonogramSeal
          groomInitial={groomShort}
          brideInitial={brideShort}
          isHeritage={isHeritageTheme}
          size={58}
        />
      </div>

      <p className="closing-kicker" data-text-reveal>
        TRÂN TRỌNG &amp; HẸN GẶP LẠI
      </p>

      <p className="inv-footer-names closing-signature" data-text-reveal>
        {groomShort} <em>&amp;</em> {brideShort}
      </p>

      <p className="closing-date-tag mono">{dateDisplay}</p>

      <p className="inv-footer-sub" data-text-reveal>
        Sự hiện diện và lời chúc phúc của Quý vị là món quà vô giá mở đầu hành trình trăm năm của chúng tôi.
      </p>

      <div className="closing-actions">
        <button
          type="button"
          id="replay-closing-burst-btn"
          className="inv-outline-btn"
          onClick={() => setBurstKey((k) => k + 1)}
        >
          <Sparkles size={14} />
          <span>Gửi pháo hoa chúc phúc</span>
        </button>

        <button
          type="button"
          id="scroll-top-invite-btn"
          className="inv-outline-btn"
          onClick={onScrollTop}
        >
          <ArrowUp size={14} />
          <span>Lên đầu thiệp</span>
        </button>
      </div>
    </footer>
  );
};
