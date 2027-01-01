import { WEDDING_THEMES } from '../data/themes';
import type { WeddingInvitation } from '../types/invitation';
import { generateQrDataUrl } from './qrUtils';

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rTop: number,
  rBottom: number
) {
  ctx.beginPath();
  ctx.moveTo(x + rTop, y);
  ctx.lineTo(x + w - rTop, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rTop);
  ctx.lineTo(x + w, y + h - rBottom);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rBottom, y + h);
  ctx.lineTo(x + rBottom, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rBottom);
  ctx.lineTo(x, y + rTop);
  ctx.quadraticCurveTo(x, y, x + rTop, y);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) * 0.22;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines;
}

function formatDateDots(isoDate: string): string {
  const m = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return '16 . 05 . 2027';
  return `${m[3]} . ${m[2]} . ${m[1]}`;
}

/**
 * Renders a crisp 1080x1920 (9:16 Instagram/Facebook/Zalo Story) wedding invitation PNG
 * using the active theme's palette, hero photo, couple names, venue & scannable QR code.
 */
export async function exportWeddingStoryPng(
  invitation: WeddingInvitation,
  shareUrl?: string
): Promise<void> {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không thể khởi tạo khung vẽ ảnh Story.');

  const theme = WEDDING_THEMES[invitation.themeId] || WEDDING_THEMES['nhat-binh-do'];
  const v = theme.vars;

  // 1. Background fill + soft radial highlight
  ctx.fillStyle = v.bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W * 0.5, H * 0.22, 40, W * 0.5, H * 0.26, 760);
  glow.addColorStop(0, v.accentSoft);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 2. Luxury outer double hairline border
  ctx.strokeStyle = v.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(46, 46, W - 92, H - 92);
  ctx.strokeStyle = v.gold;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 1.2;
  ctx.strokeRect(60, 60, W - 120, H - 120);
  ctx.globalAlpha = 1;

  // 3. Top monogram / ceremony tag
  const initials = `${(invitation.groomShort || 'Q').trim().charAt(0).toUpperCase()} & ${(invitation.brideShort || 'V').trim().charAt(0).toUpperCase()}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = v.gold;
  ctx.font = '600 28px Georgia, serif';
  ctx.fillText(`✦  ${initials}  ✦`, W / 2, 138);

  ctx.fillStyle = v.accent;
  ctx.font = '600 26px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText((invitation.ceremonyType || 'LỄ THÀNH HÔN').toUpperCase(), W / 2, 198);

  // 4. Couple names
  ctx.fillStyle = v.ink;
  ctx.font = '600 76px Georgia, "Playfair Display", serif';
  ctx.fillText(invitation.groomShort || 'Minh Quân', W / 2, 294);

  ctx.fillStyle = v.gold;
  ctx.font = 'italic 54px Georgia, serif';
  ctx.fillText('&', W / 2, 358);

  ctx.fillStyle = v.ink;
  ctx.font = '600 76px Georgia, "Playfair Display", serif';
  ctx.fillText(invitation.brideShort || 'Thảo Vy', W / 2, 434);

  // 5. Date pill
  const dateStr = formatDateDots(invitation.eventDate);
  ctx.strokeStyle = v.border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(290, 480);
  ctx.lineTo(790, 480);
  ctx.moveTo(290, 540);
  ctx.lineTo(790, 540);
  ctx.stroke();

  ctx.fillStyle = v.ink;
  ctx.font = '600 32px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(`${invitation.banquetTime || '18:00'}  •  ${dateStr}`, W / 2, 521);

  // 6. Hero wedding photo inside luxury hairline arch
  const heroSrc = invitation.heroPhoto || `${import.meta.env.BASE_URL}images/hero-couple.jpg`;
  const heroImg = await loadImage(heroSrc);
  const px = 190;
  const py = 590;
  const pw = 700;
  const ph = 790;
  const archR = invitation.photoFrame === 'hairline-arch' || invitation.photoFrame === 'oval-atelier' ? 350 : 28;
  const botR = invitation.photoFrame === 'oval-atelier' ? 350 : 24;

  // Outer hairline frame
  ctx.save();
  drawRoundedRectPath(ctx, px - 14, py - 14, pw + 28, ph + 28, archR + 12, botR + 10);
  ctx.strokeStyle = v.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Clipped photo
  ctx.save();
  drawRoundedRectPath(ctx, px, py, pw, ph, archR, botR);
  ctx.clip();
  if (heroImg) {
    drawCoverImage(ctx, heroImg, px, py, pw, ph);
  } else {
    ctx.fillStyle = v.surfaceAlt;
    ctx.fillRect(px, py, pw, ph);
  }
  ctx.restore();

  // 7. Quote & Venue details
  ctx.fillStyle = v.muted;
  ctx.font = 'italic 30px Georgia, serif';
  const quoteLines = wrapText(
    ctx,
    `“${invitation.openingQuote || 'Trăm năm tình viên mãn, bạc đầu nghĩa phu thê.'}”`,
    840,
    2
  );
  quoteLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 1468 + i * 42);
  });

  ctx.fillStyle = v.ink;
  ctx.font = '600 30px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillText(invitation.venueName || '', W / 2, 1582);

  ctx.fillStyle = v.muted;
  ctx.font = '400 24px "Be Vietnam Pro", system-ui, sans-serif';
  const addrLines = wrapText(ctx, invitation.venueAddress || '', 840, 2);
  addrLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, 1624 + i * 32);
  });

  // 8. Scannable QR footer (if shareUrl provided)
  if (shareUrl) {
    try {
      const qrDataUrl = await generateQrDataUrl(shareUrl, '#1E1A17');
      const qrImg = await loadImage(qrDataUrl);
      if (qrImg) {
        const qrSize = 152;
        const qrX = W / 2 - qrSize / 2;
        const qrY = 1672;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRectPath(ctx, qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 16, 16);
        ctx.fill();
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);
      }
    } catch {
      // ignore QR errors
    }
    ctx.fillStyle = v.gold;
    ctx.font = '500 22px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.fillText('Quét mã QR để mở thiệp cưới trực tuyến', W / 2, 1864);
  }

  // Trigger download
  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const safeName = `${invitation.groomShort}-${invitation.brideShort}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .toLowerCase();
  a.href = dataUrl;
  a.download = `thiep-cuoi-dophin-story-${safeName || 'dophin'}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
