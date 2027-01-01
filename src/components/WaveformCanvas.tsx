import React, { useEffect, useRef, useState } from 'react';
import { extractWaveformPeaks, formatTime } from '../audio/audioEngine';

interface WaveformCanvasProps {
  buffer: AudioBuffer | null;
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  playhead: number;
  isPlaying: boolean;
  zoom: number;
  viewStart: number;
  onTrimChange: (start: number, end: number) => void;
  onSeek: (timeSec: number) => void;
}

type DragMode = 'none' | 'start' | 'end' | 'region' | 'scrub';

const RULER_H = 26;
const HANDLE_HIT_PX = 14;
const MIN_CLIP_SEC = 1.0;

export const WaveformCanvas: React.FC<WaveformCanvasProps> = ({
  buffer,
  trimStart,
  trimEnd,
  fadeIn,
  fadeOut,
  playhead,
  isPlaying,
  zoom,
  viewStart,
  onTrimChange,
  onSeek,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ width: 720, height: 184 });
  const [dragMode, setDragMode] = useState<DragMode>('none');
  const [hoverMode, setHoverMode] = useState<DragMode>('none');
  const dragOriginRef = useRef<{
    clientX: number;
    initStart: number;
    initEnd: number;
  }>({ clientX: 0, initStart: 0, initEnd: 0 });

  const duration = buffer?.duration || 30;
  const viewDuration = duration / Math.max(1, zoom);
  const clampedViewStart = Math.max(0, Math.min(Math.max(0, duration - viewDuration), viewStart));
  const viewEnd = Math.min(duration, clampedViewStart + viewDuration);

  // ResizeObserver for crisp high-DPI responsiveness
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0) {
        setSize({ width: Math.floor(rect.width), height: 188 });
      }
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const timeToX = (t: number) => {
    if (viewDuration <= 0) return 0;
    return ((t - clampedViewStart) / viewDuration) * size.width;
  };

  const xToTime = (x: number) => {
    const ratio = Math.max(0, Math.min(1, x / Math.max(1, size.width)));
    return clampedViewStart + ratio * viewDuration;
  };

  // Draw waveform, ruler, selection region, fade curves, trim handles, and playhead
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(size.width * dpr);
    canvas.height = Math.floor(size.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = size.width;
    const h = size.height;
    const waveTop = RULER_H;
    const waveH = h - RULER_H;
    const midY = waveTop + waveH * 0.5;

    // 1. Background
    ctx.fillStyle = '#F7F2E9';
    ctx.fillRect(0, 0, w, h);

    // Ruler strip background
    ctx.fillStyle = '#EFE8DC';
    ctx.fillRect(0, 0, w, RULER_H);
    ctx.strokeStyle = 'rgba(125, 102, 74, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, RULER_H + 0.5);
    ctx.lineTo(w, RULER_H + 0.5);
    ctx.stroke();

    // 2. Time Ruler Ticks
    const approxTicks = Math.max(4, Math.floor(w / 85));
    const rawStep = viewDuration / approxTicks;
    const niceSteps = [0.5, 1, 2, 5, 10, 15, 30, 60];
    const step = niceSteps.find((s) => s >= rawStep) || 60;
    const firstTick = Math.ceil(clampedViewStart / step) * step;

    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#736557';

    for (let t = firstTick; t <= viewEnd + 0.001; t += step) {
      const x = Math.round(timeToX(t)) + 0.5;
      ctx.strokeStyle = 'rgba(125, 102, 74, 0.28)';
      ctx.beginPath();
      ctx.moveTo(x, RULER_H - 6);
      ctx.lineTo(x, RULER_H);
      ctx.stroke();

      // Subtle vertical grid guide inside waveform
      ctx.strokeStyle = 'rgba(125, 102, 74, 0.08)';
      ctx.beginPath();
      ctx.moveTo(x, waveTop);
      ctx.lineTo(x, h);
      ctx.stroke();

      if (x > 20 && x < w - 36) {
        ctx.fillText(formatTime(t, step < 1), x + 4, RULER_H * 0.5);
      }
    }

    // Center baseline
    ctx.strokeStyle = 'rgba(125, 102, 74, 0.16)';
    ctx.beginPath();
    ctx.moveTo(0, midY);
    ctx.lineTo(w, midY);
    ctx.stroke();

    const selStartX = timeToX(trimStart);
    const selEndX = timeToX(trimEnd);

    // 3. Selected Region Highlight Background
    const visSelStart = Math.max(0, selStartX);
    const visSelEnd = Math.min(w, selEndX);
    if (visSelEnd > visSelStart) {
      ctx.fillStyle = 'rgba(182, 145, 86, 0.13)';
      ctx.fillRect(visSelStart, waveTop, visSelEnd - visSelStart, waveH);
    }

    // 4. Waveform Bars
    if (buffer) {
      const barPitch = 3;
      const barWidth = 2;
      const bucketCount = Math.max(24, Math.floor(w / barPitch));
      const peaks = extractWaveformPeaks(buffer, bucketCount, clampedViewStart, viewEnd);
      const maxAmp = waveH * 0.42;

      for (let i = 0; i < bucketCount; i++) {
        const x = i * barPitch;
        const barTime = clampedViewStart + ((i + 0.5) / bucketCount) * viewDuration;
        const inSelection = barTime >= trimStart && barTime <= trimEnd;
        const beforePlayhead = barTime <= playhead && inSelection;

        const barH = Math.max(3, peaks[i] * maxAmp * 2);
        const y = midY - barH * 0.5;

        if (!inSelection) {
          ctx.fillStyle = 'rgba(130, 118, 105, 0.32)';
        } else if (beforePlayhead) {
          ctx.fillStyle = '#8E292B';
        } else {
          ctx.fillStyle = '#B0894D';
        }

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 1);
        ctx.fill();
      }
    }

    // 5. Dim Outside Selection
    ctx.fillStyle = 'rgba(33, 28, 24, 0.11)';
    if (selStartX > 0) {
      ctx.fillRect(0, waveTop, Math.min(w, selStartX), waveH);
    }
    if (selEndX < w) {
      const startDim = Math.max(0, selEndX);
      ctx.fillRect(startDim, waveTop, w - startDim, waveH);
    }

    // 6. Visual Fade-In & Fade-Out Curves
    const clipLen = Math.max(0.1, trimEnd - trimStart);
    const effFadeIn = Math.min(clipLen * 0.45, Math.max(0, fadeIn));
    const effFadeOut = Math.min(clipLen * 0.45, Math.max(0, fadeOut));

    if (effFadeIn > 0.05) {
      const x0 = selStartX;
      const x1 = timeToX(trimStart + effFadeIn);
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.max(0, selStartX), waveTop, Math.max(0, selEndX - selStartX), waveH);
      ctx.clip();

      ctx.fillStyle = 'rgba(142, 41, 43, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x0, waveTop);
      ctx.lineTo(x1, waveTop);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.35, waveTop + waveH * 0.35, x0, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#8E292B';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x0, h - 4);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.35, waveTop + waveH * 0.35, x1, waveTop + 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (effFadeOut > 0.05) {
      const x1 = selEndX;
      const x0 = timeToX(trimEnd - effFadeOut);
      ctx.save();
      ctx.beginPath();
      ctx.rect(Math.max(0, selStartX), waveTop, Math.max(0, selEndX - selStartX), waveH);
      ctx.clip();

      ctx.fillStyle = 'rgba(142, 41, 43, 0.12)';
      ctx.beginPath();
      ctx.moveTo(x0, waveTop);
      ctx.lineTo(x1, waveTop);
      ctx.lineTo(x1, h);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.65, waveTop + waveH * 0.35, x0, waveTop);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#8E292B';
      ctx.lineWidth = 1.75;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x0, waveTop + 4);
      ctx.quadraticCurveTo(x0 + (x1 - x0) * 0.65, waveTop + waveH * 0.35, x1, h - 4);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 7. Selection Top Drag Bar & Borders
    if (visSelEnd > visSelStart) {
      ctx.fillStyle = 'rgba(142, 41, 43, 0.85)';
      ctx.fillRect(visSelStart, waveTop, visSelEnd - visSelStart, 5);
      ctx.fillRect(visSelStart, h - 3, visSelEnd - visSelStart, 3);
    }

    // 8. Trim Handles (Start & End)
    const drawHandle = (x: number, side: 'left' | 'right', active: boolean) => {
      if (x < -16 || x > w + 16) return;
      ctx.strokeStyle = '#8E292B';
      ctx.lineWidth = active ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(x, waveTop);
      ctx.lineTo(x, h);
      ctx.stroke();

      // Tactile grip pill
      const pillW = 14;
      const pillH = 38;
      const pillX = side === 'left' ? x - pillW + 2 : x - 2;
      const pillY = midY - pillH * 0.5;

      ctx.fillStyle = active ? '#6F1E20' : '#8E292B';
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
      ctx.fill();

      // Grip lines
      ctx.strokeStyle = 'rgba(255, 248, 240, 0.88)';
      ctx.lineWidth = 1.4;
      const gx = pillX + pillW * 0.5;
      ctx.beginPath();
      ctx.moveTo(gx - 2, pillY + 11);
      ctx.lineTo(gx - 2, pillY + pillH - 11);
      ctx.moveTo(gx + 2, pillY + 11);
      ctx.lineTo(gx + 2, pillY + pillH - 11);
      ctx.stroke();
    };

    drawHandle(selStartX, 'left', dragMode === 'start' || hoverMode === 'start');
    drawHandle(selEndX, 'right', dragMode === 'end' || hoverMode === 'end');

    // 9. Playhead Cursor
    const playX = timeToX(playhead);
    if (playX >= 0 && playX <= w) {
      ctx.strokeStyle = isPlaying ? '#1E1915' : '#5E4B3B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playX, RULER_H - 10);
      ctx.lineTo(playX, h);
      ctx.stroke();

      // Top diamond head
      ctx.fillStyle = '#1E1915';
      ctx.beginPath();
      ctx.moveTo(playX, RULER_H - 1);
      ctx.lineTo(playX - 5, RULER_H - 9);
      ctx.lineTo(playX + 5, RULER_H - 9);
      ctx.closePath();
      ctx.fill();
    }
  }, [
    buffer,
    size,
    trimStart,
    trimEnd,
    fadeIn,
    fadeOut,
    playhead,
    isPlaying,
    zoom,
    clampedViewStart,
    viewDuration,
    viewEnd,
    dragMode,
    hoverMode,
  ]);

  const detectHit = (localX: number, localY: number): DragMode => {
    const startX = timeToX(trimStart);
    const endX = timeToX(trimEnd);

    if (Math.abs(localX - startX) <= HANDLE_HIT_PX && localY >= RULER_H) {
      return 'start';
    }
    if (Math.abs(localX - endX) <= HANDLE_HIT_PX && localY >= RULER_H) {
      return 'end';
    }
    if (localX > startX + HANDLE_HIT_PX && localX < endX - HANDLE_HIT_PX && localY >= RULER_H && localY <= RULER_H + 20) {
      return 'region';
    }
    return 'scrub';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!buffer) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;
    const mode = detectHit(localX, localY);

    e.currentTarget.setPointerCapture(e.pointerId);
    setDragMode(mode);
    dragOriginRef.current = {
      clientX: e.clientX,
      initStart: trimStart,
      initEnd: trimEnd,
    };

    if (mode === 'scrub') {
      const clickedTime = xToTime(localX);
      onSeek(Math.max(0, Math.min(duration, clickedTime)));
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!buffer) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    if (dragMode === 'none') {
      setHoverMode(detectHit(localX, localY));
      return;
    }

    const dx = e.clientX - dragOriginRef.current.clientX;
    const dt = (dx / Math.max(1, size.width)) * viewDuration;

    if (dragMode === 'start') {
      const nextStart = Math.max(
        0,
        Math.min(dragOriginRef.current.initEnd - MIN_CLIP_SEC, dragOriginRef.current.initStart + dt)
      );
      onTrimChange(Number(nextStart.toFixed(2)), trimEnd);
    } else if (dragMode === 'end') {
      const nextEnd = Math.min(
        duration,
        Math.max(dragOriginRef.current.initStart + MIN_CLIP_SEC, dragOriginRef.current.initEnd + dt)
      );
      onTrimChange(trimStart, Number(nextEnd.toFixed(2)));
    } else if (dragMode === 'region') {
      const clipLen = dragOriginRef.current.initEnd - dragOriginRef.current.initStart;
      let nextStart = dragOriginRef.current.initStart + dt;
      nextStart = Math.max(0, Math.min(duration - clipLen, nextStart));
      onTrimChange(Number(nextStart.toFixed(2)), Number((nextStart + clipLen).toFixed(2)));
    } else if (dragMode === 'scrub') {
      const t = xToTime(localX);
      onSeek(Math.max(0, Math.min(duration, t)));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragMode !== 'none') {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      setDragMode('none');
    }
  };

  const cursorClass =
    dragMode === 'start' || dragMode === 'end' || hoverMode === 'start' || hoverMode === 'end'
      ? 'ew-resize'
      : dragMode === 'region' || hoverMode === 'region'
        ? 'grab'
        : 'crosshair';

  return (
    <div ref={containerRef} className="waveform-canvas-wrap">
      <canvas
        ref={canvasRef}
        className="waveform-canvas"
        style={{ width: `${size.width}px`, height: `${size.height}px`, cursor: cursorClass }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          if (dragMode === 'none') setHoverMode('none');
        }}
      />
      <div className="waveform-hint-bar">
        <span>Kéo 2 thanh đỏ để cắt đoạn • Kéo thanh trên cùng để trượt vùng chọn • Nhấp bất kỳ để nghe thử</span>
        <span className="mono">
          Đang chọn: <strong>{formatTime(Math.max(0, trimEnd - trimStart))}</strong> ({formatTime(trimStart)} →{' '}
          {formatTime(trimEnd)})
        </span>
      </div>
    </div>
  );
};
