import type { AudioQuality, TonePreset } from '../types/invitation';

export interface RenderedAudioResult {
  blob: Blob;
  objectUrl: string;
  duration: number;
  sizeBytes: number;
  sampleRate: number;
  channels: number;
}

export interface AudioEditParams {
  trimStart: number;
  trimEnd: number;
  fadeIn: number;
  fadeOut: number;
  gain: number;
  normalize: boolean;
  tonePreset: TonePreset;
  quality: AudioQuality;
}

let sharedDecodeCtx: AudioContext | null = null;

export function getAudioContext(): AudioContext {
  if (!sharedDecodeCtx || sharedDecodeCtx.state === 'closed') {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    sharedDecodeCtx = new AudioCtx();
  }
  return sharedDecodeCtx;
}

export const MEDIA_ACCEPT_ATTR =
  'audio/*,video/*,.mp3,.wav,.m4a,.ogg,.aac,.flac,.mp4,.mov,.webm,.m4v,.mkv,.3gp';

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|mkv|3gp|avi|ogv)$/i;

export function isVideoFile(file: File): boolean {
  return file.type.startsWith('video/') || VIDEO_EXT_RE.test(file.name);
}

/**
 * Fallback audio extractor for video containers (e.g. certain WebM/MOV/MKV files)
 * that Web Audio's decodeAudioData cannot demux directly.
 */
async function extractAudioViaVideoElement(file: File, ctx: AudioContext): Promise<AudioBuffer> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Trình duyệt không hỗ trợ tách âm thanh từ định dạng video này.');
  }

  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = url;
  video.muted = false;
  video.volume = 0.01;
  video.playsInline = true;
  video.crossOrigin = 'anonymous';

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onError = () => reject(new Error('Không thể đọc dữ liệu video.'));
      video.addEventListener('loadedmetadata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      video.load();
    });

    const captureFn =
      (video as HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream })
        .captureStream ||
      (video as HTMLVideoElement & { mozCaptureStream?: () => MediaStream }).mozCaptureStream;

    if (!captureFn) {
      throw new Error('Trình duyệt hiện tại không hỗ trợ tách âm thanh trực tiếp từ video này.');
    }

    const stream = captureFn.call(video);
    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      throw new Error('Video này không có rãnh âm thanh (audio track).');
    }

    const audioOnlyStream = new MediaStream(audioTracks);
    const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const recorder = mimeType
      ? new MediaRecorder(audioOnlyStream, { mimeType })
      : new MediaRecorder(audioOnlyStream);

    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };

    // Cap extraction to 90s at fast playback rate so users don't wait long
    const maxExtractSec = Math.min(video.duration || 60, 90);
    const done = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
      recorder.onerror = () => reject(new Error('Lỗi khi tách âm thanh từ video.'));
    });

    recorder.start(250);
    video.playbackRate = 4;
    await video.play();

    await new Promise<void>((resolve) => {
      const check = () => {
        if (video.ended || video.currentTime >= maxExtractSec) {
          resolve();
        } else {
          window.setTimeout(check, 120);
        }
      };
      video.addEventListener('ended', () => resolve(), { once: true });
      check();
    });

    video.pause();
    if (recorder.state !== 'inactive') recorder.stop();
    const recordedBlob = await done;
    const buf = await recordedBlob.arrayBuffer();
    return await ctx.decodeAudioData(buf.slice(0));
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const ctx = getAudioContext();
  if (ctx.state === 'suspended') {
    await ctx.resume().catch(() => undefined);
  }

  const arrayBuffer = await file.arrayBuffer();
  try {
    return await ctx.decodeAudioData(arrayBuffer.slice(0));
  } catch (primaryErr) {
    if (isVideoFile(file)) {
      return await extractAudioViaVideoElement(file, ctx);
    }
    throw primaryErr;
  }
}

export async function decodeAudioFromUrl(url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Không thể tải tệp âm thanh.');
  const arrayBuffer = await res.arrayBuffer();
  const ctx = getAudioContext();
  return await ctx.decodeAudioData(arrayBuffer.slice(0));
}

/**
 * Extracts normalized waveform peaks for the requested time window [startSec, endSec].
 */
export function extractWaveformPeaks(
  buffer: AudioBuffer,
  bucketCount: number,
  startSec = 0,
  endSec = buffer.duration
): Float32Array {
  const safeCount = Math.max(16, Math.floor(bucketCount));
  const peaks = new Float32Array(safeCount);
  const sampleRate = buffer.sampleRate;
  const totalSamples = buffer.length;
  const startSample = Math.max(0, Math.min(totalSamples - 1, Math.floor(startSec * sampleRate)));
  const endSample = Math.max(startSample + 1, Math.min(totalSamples, Math.ceil(endSec * sampleRate)));
  const rangeSamples = endSample - startSample;

  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : null;
  const samplesPerBucket = rangeSamples / safeCount;

  let maxObserved = 0.001;

  for (let i = 0; i < safeCount; i++) {
    const bStart = startSample + Math.floor(i * samplesPerBucket);
    const bEnd = Math.min(endSample, startSample + Math.floor((i + 1) * samplesPerBucket) + 1);
    const step = Math.max(1, Math.floor((bEnd - bStart) / 96));

    let peak = 0;
    let sumSq = 0;
    let count = 0;

    for (let s = bStart; s < bEnd; s += step) {
      const sample = ch1 ? (ch0[s] + ch1[s]) * 0.5 : ch0[s];
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
      sumSq += sample * sample;
      count++;
    }

    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    const blended = peak * 0.68 + rms * 0.32;
    peaks[i] = blended;
    if (blended > maxObserved) maxObserved = blended;
  }

  // Gentle auto-scale so quiet recordings remain clearly visible on canvas
  const scale = maxObserved < 0.7 ? Math.min(1.6, 0.88 / maxObserved) : 1;
  if (scale !== 1) {
    for (let i = 0; i < safeCount; i++) {
      peaks[i] = Math.min(1, peaks[i] * scale);
    }
  }

  return peaks;
}

/**
 * Computes peak amplitude inside [startSec, endSec] to support Auto-Normalize.
 */
export function computeRegionPeak(buffer: AudioBuffer, startSec: number, endSec: number): number {
  const sr = buffer.sampleRate;
  const s0 = Math.max(0, Math.floor(startSec * sr));
  const s1 = Math.min(buffer.length, Math.ceil(endSec * sr));
  let peak = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    const step = Math.max(1, Math.floor((s1 - s0) / 120000));
    for (let i = s0; i < s1; i += step) {
      const v = Math.abs(data[i]);
      if (v > peak) peak = v;
    }
  }
  return peak;
}

function applyToneNodes(
  ctx: BaseAudioContext,
  input: AudioNode,
  output: AudioNode,
  preset: TonePreset
): void {
  if (preset === 'original') {
    input.connect(output);
    return;
  }

  if (preset === 'warm') {
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 200;
    low.gain.value = 3.0;

    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = 5500;
    high.gain.value = -2.8;

    input.connect(low);
    low.connect(high);
    high.connect(output);
    return;
  }

  if (preset === 'soft') {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;
    lp.Q.value = 0.6;

    const midDip = ctx.createBiquadFilter();
    midDip.type = 'peaking';
    midDip.frequency.value = 1600;
    midDip.Q.value = 1.1;
    midDip.gain.value = -2.2;

    input.connect(lp);
    lp.connect(midDip);
    midDip.connect(output);
    return;
  }

  // crystal
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 75;

  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 7000;
  air.gain.value = 3.2;

  input.connect(hp);
  hp.connect(air);
  air.connect(output);
}

/**
 * Renders the trimmed, normalized, EQ'd, and faded segment offline into a clean 16-bit WAV Blob.
 */
export async function renderEditedAudio(
  sourceBuffer: AudioBuffer,
  params: AudioEditParams
): Promise<RenderedAudioResult> {
  const start = Math.max(0, Math.min(sourceBuffer.duration - 0.5, params.trimStart));
  const end = Math.max(start + 0.5, Math.min(sourceBuffer.duration, params.trimEnd));
  const clipDuration = end - start;

  const targetSampleRate = params.quality === 'studio' ? 32000 : 22050;
  const targetChannels = params.quality === 'studio' ? Math.min(2, sourceBuffer.numberOfChannels) : 1;
  const frameCount = Math.max(1, Math.ceil(clipDuration * targetSampleRate));

  const offline = new OfflineAudioContext(targetChannels, frameCount, targetSampleRate);
  const src = offline.createBufferSource();
  src.buffer = sourceBuffer;

  const gainNode = offline.createGain();
  const compressor = offline.createDynamicsCompressor();
  compressor.threshold.value = -3;
  compressor.knee.value = 6;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.005;
  compressor.release.value = 0.12;

  let baseGain = Math.max(0.15, Math.min(2.0, params.gain));
  if (params.normalize) {
    const regionPeak = computeRegionPeak(sourceBuffer, start, end);
    if (regionPeak > 0.005) {
      const normFactor = Math.min(3.0, 0.88 / regionPeak);
      baseGain = Math.min(2.8, baseGain * normFactor);
    }
  }

  const maxFade = clipDuration * 0.45;
  const fadeIn = Math.max(0, Math.min(maxFade, params.fadeIn));
  const fadeOut = Math.max(0, Math.min(maxFade, params.fadeOut));

  if (fadeIn > 0.02) {
    gainNode.gain.setValueAtTime(0.0001, 0);
    gainNode.gain.linearRampToValueAtTime(baseGain, fadeIn);
  } else {
    gainNode.gain.setValueAtTime(baseGain, 0);
  }

  if (fadeOut > 0.02) {
    const fadeOutStart = Math.max(fadeIn, clipDuration - fadeOut);
    gainNode.gain.setValueAtTime(baseGain, fadeOutStart);
    gainNode.gain.linearRampToValueAtTime(0.0001, clipDuration);
  }

  applyToneNodes(offline, src, gainNode, params.tonePreset);
  gainNode.connect(compressor);
  compressor.connect(offline.destination);

  src.start(0, start, clipDuration);

  const renderedBuffer = await offline.startRendering();
  const wavArrayBuffer = encodeWavBuffer(renderedBuffer);
  const blob = new Blob([wavArrayBuffer], { type: 'audio/wav' });
  const objectUrl = URL.createObjectURL(blob);

  return {
    blob,
    objectUrl,
    duration: renderedBuffer.duration,
    sizeBytes: blob.size,
    sampleRate: targetSampleRate,
    channels: targetChannels,
  };
}

/**
 * Encodes an AudioBuffer into a standard 16-bit signed PCM WAV ArrayBuffer.
 */
export function encodeWavBuffer(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const totalSize = 44 + dataSize;

  const out = new ArrayBuffer(totalSize);
  const view = new DataView(out);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      const int16 = sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff);
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return out;
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function formatTime(seconds: number, showTenths = true): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  const base = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return showTenths ? `${base}.${tenths}` : base;
}

export function parseTimeInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes(':')) {
    const [mStr, sStr] = trimmed.split(':');
    const mins = Number(mStr);
    const secs = Number(sStr);
    if (Number.isFinite(mins) && Number.isFinite(secs) && mins >= 0 && secs >= 0) {
      return mins * 60 + secs;
    }
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Live preview playback controller for the waveform editor with real-time fade & EQ simulation.
 */
export class LiveAudioPreview {
  private source: AudioBufferSourceNode | null = null;
  private rafId: number | null = null;
  private startedAtCtx = 0;
  private offsetInBuffer = 0;
  private isPlaying = false;
  private onTick?: (timeSec: number) => void;
  private onStateChange?: (playing: boolean) => void;

  public start(
    buffer: AudioBuffer,
    options: {
      startFrom: number;
      trimStart: number;
      trimEnd: number;
      fadeIn: number;
      fadeOut: number;
      gain: number;
      normalize: boolean;
      tonePreset: TonePreset;
      loop: boolean;
      onTick?: (timeSec: number) => void;
      onStateChange?: (playing: boolean) => void;
    }
  ) {
    this.stop();

    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const trimStart = Math.max(0, Math.min(buffer.duration - 0.5, options.trimStart));
    const trimEnd = Math.max(trimStart + 0.5, Math.min(buffer.duration, options.trimEnd));
    const startFrom =
      options.startFrom >= trimStart && options.startFrom < trimEnd - 0.1
        ? options.startFrom
        : trimStart;
    const playDur = trimEnd - startFrom;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const gainNode = ctx.createGain();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -3;

    let baseGain = Math.max(0.15, Math.min(2.0, options.gain));
    if (options.normalize) {
      const peak = computeRegionPeak(buffer, trimStart, trimEnd);
      if (peak > 0.005) {
        baseGain = Math.min(2.6, baseGain * Math.min(3.0, 0.88 / peak));
      }
    }

    const now = ctx.currentTime;
    const clipLen = trimEnd - trimStart;
    const fadeIn = Math.min(clipLen * 0.45, Math.max(0, options.fadeIn));
    const fadeOut = Math.min(clipLen * 0.45, Math.max(0, options.fadeOut));

    // Calculate accurate gain envelope starting at `startFrom`
    const elapsedFromTrimStart = startFrom - trimStart;
    if (fadeIn > 0.02 && elapsedFromTrimStart < fadeIn) {
      const initialRatio = Math.max(0.001, elapsedFromTrimStart / fadeIn);
      gainNode.gain.setValueAtTime(baseGain * initialRatio, now);
      gainNode.gain.linearRampToValueAtTime(baseGain, now + (fadeIn - elapsedFromTrimStart));
    } else {
      gainNode.gain.setValueAtTime(baseGain, now);
    }

    if (fadeOut > 0.02) {
      const fadeOutTimeFromNow = Math.max(0.01, trimEnd - fadeOut - startFrom);
      const endFromNow = Math.max(fadeOutTimeFromNow + 0.02, playDur);
      if (trimEnd - fadeOut > startFrom) {
        gainNode.gain.setValueAtTime(baseGain, now + fadeOutTimeFromNow);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + endFromNow);
      } else {
        const remainingRatio = Math.max(0.001, (trimEnd - startFrom) / fadeOut);
        gainNode.gain.setValueAtTime(baseGain * remainingRatio, now);
        gainNode.gain.linearRampToValueAtTime(0.0001, now + playDur);
      }
    }

    applyToneNodes(ctx, src, gainNode, options.tonePreset);
    gainNode.connect(compressor);
    compressor.connect(ctx.destination);

    this.source = src;
    this.startedAtCtx = now;
    this.offsetInBuffer = startFrom;
    this.isPlaying = true;
    this.onTick = options.onTick;
    this.onStateChange = options.onStateChange;
    this.onStateChange?.(true);

    src.onended = () => {
      if (this.source !== src) return;
      if (options.loop && this.isPlaying) {
        this.start(buffer, { ...options, startFrom: trimStart });
      } else {
        this.isPlaying = false;
        this.source = null;
        if (this.rafId !== null) cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.onTick?.(trimStart);
        this.onStateChange?.(false);
      }
    };

    src.start(now, startFrom, playDur);

    const tick = () => {
      if (!this.isPlaying) return;
      const elapsed = ctx.currentTime - this.startedAtCtx;
      const currentPos = Math.min(trimEnd, this.offsetInBuffer + elapsed);
      this.onTick?.(currentPos);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop() {
    this.isPlaying = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      const old = this.source;
      this.source = null;
      try {
        old.onended = null;
        old.stop();
        old.disconnect();
      } catch {
        // already stopped
      }
    }
    this.onStateChange?.(false);
  }
}
