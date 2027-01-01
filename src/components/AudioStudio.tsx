import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Loader2,
  Maximize2,
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Scissors,
  Sliders,
  Sparkles,
  Upload,
  Volume2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  decodeAudioFile,
  formatFileSize,
  formatTime,
  LiveAudioPreview,
  parseTimeInput,
  renderEditedAudio,
} from '../audio/audioEngine';
import { SAMPLE_MELODIES, synthesizeSampleMelody } from '../audio/sampleMelodies';
import type { AudioQuality, MusicConfig, TonePreset } from '../types/invitation';
import { WaveformCanvas } from './WaveformCanvas';

interface AudioStudioProps {
  music: MusicConfig;
  onApplyMusic: (nextMusic: MusicConfig) => void;
  onBackToStudio?: () => void;
}

const TONE_OPTIONS: { id: TonePreset; label: string; desc: string }[] = [
  { id: 'original', label: 'Nguyên bản', desc: 'Giữ nguyên bản thu gốc' },
  { id: 'warm', label: 'Ấm áp lễ đường', desc: 'Trầm ấm, dịu dải cao' },
  { id: 'soft', label: 'Dịu nhẹ nền thiệp', desc: 'Êm ái khi khách đọc thiệp' },
  { id: 'crystal', label: 'Trong trẻo', desc: 'Sáng mượt cho piano & acoustic' },
];

export const AudioStudio: React.FC<AudioStudioProps> = ({
  music,
  onApplyMusic,
  onBackToStudio,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewEngineRef = useRef<LiveAudioPreview | null>(null);

  const [audioBuffer, setAudioBuffer] = useState<AudioBuffer | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string>('piano-sunrise');
  const [sourceType, setSourceType] = useState<'uploaded' | 'sample'>(
    music.sourceType === 'uploaded' ? 'uploaded' : 'sample'
  );
  const [trackTitle, setTrackTitle] = useState(music.title || 'Khúc Dạo Đầu Ngày Chung Đôi');
  const [trackArtist, setTrackArtist] = useState(music.artist || 'Hỷ Nhật Acoustic Ensemble');

  const [trimStart, setTrimStart] = useState(music.trimStart || 0);
  const [trimEnd, setTrimEnd] = useState(music.trimEnd || 24);
  const [fadeIn, setFadeIn] = useState(music.fadeIn ?? 1.8);
  const [fadeOut, setFadeOut] = useState(music.fadeOut ?? 2.5);
  const [gain, setGain] = useState(music.gain ?? 1.0);
  const [normalize, setNormalize] = useState(music.normalize ?? true);
  const [tonePreset, setTonePreset] = useState<TonePreset>(music.tonePreset || 'warm');
  const [loop, setLoop] = useState(music.loop ?? true);
  const [autoPlayOnOpen, setAutoPlayOnOpen] = useState(music.autoPlayOnOpen ?? true);
  const [quality, setQuality] = useState<AudioQuality>('mobile');

  const [zoom, setZoom] = useState(1);
  const [viewStart, setViewStart] = useState(0);
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const [isDecoding, setIsDecoding] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusBanner, setStatusBanner] = useState('');
  const [startInput, setStartInput] = useState(formatTime(trimStart));
  const [endInput, setEndInput] = useState(formatTime(trimEnd));

  // Initialize preview engine & load default sample melody once
  useEffect(() => {
    const engine = new LiveAudioPreview();
    previewEngineRef.current = engine;
    let mounted = true;

    const loadInitial = async () => {
      setIsDecoding(true);
      try {
        const buf = await synthesizeSampleMelody('piano-sunrise');
        if (!mounted) return;
        setAudioBuffer(buf);
        const safeStart = Math.min(music.trimStart || 0, Math.max(0, buf.duration - 2));
        const safeEnd = Math.min(
          buf.duration,
          Math.max(safeStart + 2, music.trimEnd || Math.min(24, buf.duration))
        );
        setTrimStart(safeStart);
        setTrimEnd(safeEnd);
        setPlayhead(safeStart);
      } catch {
        // ignore
      } finally {
        if (mounted) setIsDecoding(false);
      }
    };

    void loadInitial();

    return () => {
      mounted = false;
      engine.stop();
    };
  }, []);

  useEffect(() => {
    setStartInput(formatTime(trimStart));
  }, [trimStart]);

  useEffect(() => {
    setEndInput(formatTime(trimEnd));
  }, [trimEnd]);

  const stopPlayback = () => {
    previewEngineRef.current?.stop();
    setIsPlaying(false);
  };

  const startPlaybackAt = (fromSec: number) => {
    if (!audioBuffer || !previewEngineRef.current) return;
    previewEngineRef.current.start(audioBuffer, {
      startFrom: fromSec,
      trimStart,
      trimEnd,
      fadeIn,
      fadeOut,
      gain,
      normalize,
      tonePreset,
      loop,
      onTick: (t) => setPlayhead(t),
      onStateChange: (playing) => setIsPlaying(playing),
    });
  };

  const togglePlay = () => {
    if (!audioBuffer) return;
    if (isPlaying) {
      stopPlayback();
    } else {
      const startFrom =
        playhead >= trimStart && playhead < trimEnd - 0.15 ? playhead : trimStart;
      startPlaybackAt(startFrom);
    }
  };

  const handleFileSelected = async (file: File | undefined | null) => {
    if (!file) return;
    stopPlayback();
    setErrorMsg('');
    setStatusBanner('');

    if (file.size > 40 * 1024 * 1024) {
      setErrorMsg('Tệp âm thanh vượt quá 40MB. Vui lòng chọn tệp gọn nhẹ hơn.');
      return;
    }

    setIsDecoding(true);
    try {
      const decoded = await decodeAudioFile(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setAudioBuffer(decoded);
      setSourceType('uploaded');
      setActiveSampleId('');
      setTrackTitle(cleanName || 'Nhạc cưới của chúng mình');
      setTrackArtist('Bản tải lên cá nhân');

      const defaultEnd = Math.min(decoded.duration, 45);
      setTrimStart(0);
      setTrimEnd(Number(defaultEnd.toFixed(2)));
      setPlayhead(0);
      setZoom(1);
      setViewStart(0);
      setStatusBanner(
        `Đã giải mã "${file.name}" (${formatTime(decoded.duration, false)}, ${decoded.sampleRate / 1000}kHz). Kéo 2 thanh đỏ để chọn đoạn điệp khúc đẹp nhất!`
      );
    } catch {
      setErrorMsg(
        'Không thể giải mã tệp âm thanh này. Hãy thử định dạng MP3, WAV, M4A hoặc OGG chuẩn.'
      );
    } finally {
      setIsDecoding(false);
    }
  };

  const handleSelectSample = async (sampleId: string) => {
    stopPlayback();
    setErrorMsg('');
    setStatusBanner('');
    setIsDecoding(true);
    try {
      const spec = SAMPLE_MELODIES.find((m) => m.id === sampleId) || SAMPLE_MELODIES[0];
      const buf = await synthesizeSampleMelody(spec.id);
      setAudioBuffer(buf);
      setActiveSampleId(spec.id);
      setSourceType('sample');
      setTrackTitle(spec.title);
      setTrackArtist(spec.artist);
      setTrimStart(0);
      setTrimEnd(Math.min(buf.duration, 24));
      setPlayhead(0);
      setZoom(1);
      setViewStart(0);
    } catch {
      setErrorMsg('Không thể khởi tạo giai điệu mẫu.');
    } finally {
      setIsDecoding(false);
    }
  };

  const handleQuickClip = (seconds: number | 'full') => {
    if (!audioBuffer) return;
    stopPlayback();
    if (seconds === 'full') {
      setTrimStart(0);
      setTrimEnd(Number(audioBuffer.duration.toFixed(2)));
      setPlayhead(0);
      return;
    }
    const nextEnd = Math.min(audioBuffer.duration, trimStart + seconds);
    const nextStart = nextEnd - trimStart < seconds ? Math.max(0, nextEnd - seconds) : trimStart;
    setTrimStart(Number(nextStart.toFixed(2)));
    setTrimEnd(Number(nextEnd.toFixed(2)));
    setPlayhead(nextStart);
  };

  const handleFitSelection = () => {
    if (!audioBuffer) return;
    const selLen = Math.max(1, trimEnd - trimStart);
    const pad = selLen * 0.15;
    const targetSpan = Math.min(audioBuffer.duration, selLen + pad * 2);
    const nextZoom = Math.max(1, Math.min(12, audioBuffer.duration / targetSpan));
    setZoom(Number(nextZoom.toFixed(2)));
    setViewStart(Math.max(0, trimStart - pad));
  };

  const commitStartInput = () => {
    if (!audioBuffer) return;
    const parsed = parseTimeInput(startInput);
    if (parsed !== null) {
      const clamped = Math.max(0, Math.min(trimEnd - 1, parsed));
      setTrimStart(Number(clamped.toFixed(2)));
    } else {
      setStartInput(formatTime(trimStart));
    }
  };

  const commitEndInput = () => {
    if (!audioBuffer) return;
    const parsed = parseTimeInput(endInput);
    if (parsed !== null) {
      const clamped = Math.min(audioBuffer.duration, Math.max(trimStart + 1, parsed));
      setTrimEnd(Number(clamped.toFixed(2)));
    } else {
      setEndInput(formatTime(trimEnd));
    }
  };

  const handleApplyToInvitation = async () => {
    if (!audioBuffer) return;
    stopPlayback();
    setErrorMsg('');
    setIsRendering(true);
    try {
      const rendered = await renderEditedAudio(audioBuffer, {
        trimStart,
        trimEnd,
        fadeIn,
        fadeOut,
        gain,
        normalize,
        tonePreset,
        quality,
      });

      // Persist rendered clip to Express server so published links play the exact trimmed audio
      let persistedUrl = rendered.objectUrl;
      let persistedSize = rendered.sizeBytes;
      try {
        const res = await fetch('/api/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'audio/wav' },
          body: rendered.blob,
        });
        if (res.ok) {
          const data = await res.json();
          if (data.url) {
            persistedUrl = data.url;
            persistedSize = data.sizeBytes || rendered.sizeBytes;
          }
        }
      } catch {
        // Fallback to local objectUrl if offline
      }

      onApplyMusic({
        enabled: true,
        title: trackTitle.trim() || 'Nhạc cưới',
        artist: trackArtist.trim() || 'Hỷ Nhật Studio',
        audioUrl: persistedUrl,
        duration: Number(rendered.duration.toFixed(2)),
        originalDuration: Number(audioBuffer.duration.toFixed(2)),
        trimStart,
        trimEnd,
        fadeIn,
        fadeOut,
        gain,
        normalize,
        tonePreset,
        loop,
        autoPlayOnOpen,
        sourceType,
        sizeBytes: persistedSize,
      });

      setStatusBanner(
        `Đã cắt & áp dụng đoạn nhạc (${formatTime(rendered.duration)} • ${formatFileSize(persistedSize)}) vào thiệp cưới!`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Có lỗi khi xuất đoạn nhạc đã chỉnh sửa.'
      );
    } finally {
      setIsRendering(false);
    }
  };

  const handleDownloadClip = async () => {
    if (!audioBuffer) return;
    stopPlayback();
    setIsRendering(true);
    try {
      const rendered = await renderEditedAudio(audioBuffer, {
        trimStart,
        trimEnd,
        fadeIn,
        fadeOut,
        gain,
        normalize,
        tonePreset,
        quality,
      });
      const link = document.createElement('a');
      link.href = rendered.objectUrl;
      const safeFile = (trackTitle || 'nhac-cuoi')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .toLowerCase();
      link.download = `${safeFile}-trimmed.wav`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setStatusBanner(`Đã tải xuống tệp "${link.download}" (${formatFileSize(rendered.sizeBytes)}).`);
    } catch {
      setErrorMsg('Không thể tải xuống đoạn nhạc.');
    } finally {
      setIsRendering(false);
    }
  };

  const totalDur = audioBuffer?.duration || 32;
  const viewDur = totalDur / Math.max(1, zoom);
  const maxViewStart = Math.max(0, totalDur - viewDur);

  return (
    <section className="audio-studio-page" aria-label="Phòng cắt và tinh chỉnh nhạc cưới">
      <div className="audio-studio-inner">
        <header className="audio-studio-header">
          <div>
            <p className="eyebrow-text">PHÒNG THU &amp; CẮT NHẠC HỶ NHẬT</p>
            <h1 className="audio-studio-title">Tải nhạc lên, cắt đoạn điệp khúc &amp; xử lý êm ái</h1>
            <p className="audio-studio-subtitle">
              Chọn bản nhạc kỷ niệm của hai bạn (MP3, WAV, M4A, OGG), kéo thả chính xác từng phần mười giây và thêm hiệu ứng vào êm – kết mượt trực tiếp trên trình duyệt.
            </p>
          </div>
          {onBackToStudio && (
            <button type="button" className="btn btn-secondary" onClick={onBackToStudio}>
              Quay lại thiết kế thiệp
            </button>
          )}
        </header>

        {/* Source Selection Row: Upload Dropzone + Curated Built-in Samples */}
        <div className="audio-source-grid">
          <div
            className={`audio-dropzone ${isDragOver ? 'is-dragover' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              void handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
            }}
          >
            <input
              ref={fileInputRef}
              id="audio-file-upload"
              type="file"
              accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac,.flac"
              className="sr-only"
              onChange={(e) => {
                void handleFileSelected(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <div className="audio-dropzone-icon">
              {isDecoding ? <Loader2 size={24} className="spin" /> : <Upload size={24} />}
            </div>
            <div>
              <div className="audio-dropzone-title">
                {isDecoding ? 'Đang giải mã sóng âm...' : 'Tải bản nhạc từ thiết bị lên'}
              </div>
              <div className="audio-dropzone-meta">
                Kéo thả hoặc nhấn để chọn tệp MP3, WAV, M4A, OGG, FLAC (tối đa 40MB)
              </div>
            </div>
          </div>

          <div className="audio-samples-card">
            <div className="audio-samples-label">
              <Sparkles size={14} />
              <span>Hoặc thử nhanh giai điệu mẫu của xưởng</span>
            </div>
            <div className="audio-samples-list">
              {SAMPLE_MELODIES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`sample-chip ${sourceType === 'sample' && activeSampleId === m.id ? 'is-active' : ''}`}
                  onClick={() => void handleSelectSample(m.id)}
                >
                  <Music size={14} />
                  <span className="sample-chip-text">
                    <strong>{m.title}</strong>
                    <small>{m.mood}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="studio-alert is-error" role="alert">
            {errorMsg}
          </div>
        )}
        {statusBanner && (
          <div className="studio-alert is-success" role="status">
            <Check size={16} />
            <span>{statusBanner}</span>
          </div>
        )}

        {/* Main Waveform Workstation */}
        <div className="waveform-deck">
          {/* Deck Top Bar: Track info + Zoom & Quick Clip presets */}
          <div className="waveform-deck-bar">
            <div className="track-meta-inputs">
              <input
                type="text"
                className="track-title-input"
                value={trackTitle}
                onChange={(e) => setTrackTitle(e.target.value)}
                placeholder="Tên bài hát hiển thị trên thiệp..."
                aria-label="Tên bài hát"
              />
              <input
                type="text"
                className="track-artist-input"
                value={trackArtist}
                onChange={(e) => setTrackArtist(e.target.value)}
                placeholder="Nghệ sĩ / Ca sĩ..."
                aria-label="Tên nghệ sĩ"
              />
            </div>

            <div className="waveform-zoom-tools">
              <span className="tool-label">Đoạn nhanh:</span>
              {([15, 30, 45, 60] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className="mini-pill"
                  onClick={() => handleQuickClip(sec)}
                >
                  {sec}s
                </button>
              ))}
              <button type="button" className="mini-pill" onClick={() => handleQuickClip('full')}>
                Toàn bài
              </button>
              <span className="tool-divider" />
              <button
                type="button"
                className="icon-btn"
                title="Thu nhỏ sóng âm"
                onClick={() => setZoom((z) => Math.max(1, Number((z / 1.5).toFixed(2))))}
              >
                <ZoomOut size={15} />
              </button>
              <span className="mono zoom-readout">{zoom.toFixed(1)}x</span>
              <button
                type="button"
                className="icon-btn"
                title="Phóng to sóng âm"
                onClick={() => setZoom((z) => Math.min(12, Number((z * 1.5).toFixed(2))))}
              >
                <ZoomIn size={15} />
              </button>
              <button
                type="button"
                className="icon-btn"
                title="Khớp vừa vùng chọn"
                onClick={handleFitSelection}
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </div>

          {/* Interactive Waveform Canvas */}
          <WaveformCanvas
            buffer={audioBuffer}
            trimStart={trimStart}
            trimEnd={trimEnd}
            fadeIn={fadeIn}
            fadeOut={fadeOut}
            playhead={playhead}
            isPlaying={isPlaying}
            zoom={zoom}
            viewStart={viewStart}
            onTrimChange={(s, e) => {
              setTrimStart(s);
              setTrimEnd(e);
              if (playhead < s || playhead > e) setPlayhead(s);
            }}
            onSeek={(t) => {
              setPlayhead(t);
              if (isPlaying) {
                startPlaybackAt(t);
              }
            }}
          />

          {/* Pan Scrollbar when zoomed */}
          {zoom > 1.05 && (
            <div className="waveform-pan-row">
              <span className="mono pan-label">Trượt vùng xem</span>
              <input
                type="range"
                min={0}
                max={maxViewStart}
                step={0.05}
                value={Math.min(viewStart, maxViewStart)}
                onChange={(e) => setViewStart(Number(e.target.value))}
                className="studio-range"
              />
            </div>
          )}

          {/* Transport Bar */}
          <div className="transport-bar">
            <div className="transport-left">
              <button
                type="button"
                id="audio-play-toggle"
                className="btn-play-primary"
                onClick={togglePlay}
                disabled={!audioBuffer || isDecoding}
              >
                {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                <span>{isPlaying ? 'Tạm dừng' : 'Nghe thử đoạn cắt'}</span>
              </button>

              <button
                type="button"
                className="icon-btn-labeled"
                onClick={() => {
                  setPlayhead(trimStart);
                  if (isPlaying) startPlaybackAt(trimStart);
                }}
                title="Quay về đầu đoạn cắt"
              >
                <RotateCcw size={15} />
                <span>Đầu đoạn</span>
              </button>

              <button
                type="button"
                className={`icon-btn-labeled ${loop ? 'is-active' : ''}`}
                onClick={() => setLoop((l) => !l)}
                title="Phát lặp lại đoạn đã cắt"
              >
                <Repeat size={15} />
                <span>Lặp lại</span>
              </button>
            </div>

            <div className="transport-timecodes">
              <label className="timecode-box">
                <span>Bắt đầu</span>
                <input
                  type="text"
                  className="mono"
                  value={startInput}
                  onChange={(e) => setStartInput(e.target.value)}
                  onBlur={commitStartInput}
                  onKeyDown={(e) => e.key === 'Enter' && commitStartInput()}
                />
              </label>
              <span className="timecode-sep">→</span>
              <label className="timecode-box">
                <span>Kết thúc</span>
                <input
                  type="text"
                  className="mono"
                  value={endInput}
                  onChange={(e) => setEndInput(e.target.value)}
                  onBlur={commitEndInput}
                  onKeyDown={(e) => e.key === 'Enter' && commitEndInput()}
                />
              </label>
              <div className="timecode-duration">
                <span>Thời lượng</span>
                <strong className="mono">{formatTime(Math.max(0, trimEnd - trimStart))}</strong>
              </div>
            </div>
          </div>
        </div>

        {/* Pro Mastering Controls */}
        <div className="mastering-grid">
          <div className="mastering-panel">
            <div className="panel-heading">
              <Sliders size={16} />
              <h2>Chuyển cảnh &amp; Âm lượng</h2>
            </div>

            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor="fade-in-slider">Vào êm (Fade-In)</label>
                <span className="mono">{fadeIn.toFixed(1)}s</span>
              </div>
              <input
                id="fade-in-slider"
                type="range"
                min={0}
                max={6}
                step={0.1}
                value={fadeIn}
                onChange={(e) => setFadeIn(Number(e.target.value))}
                className="studio-range"
              />
            </div>

            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor="fade-out-slider">Kết mượt (Fade-Out)</label>
                <span className="mono">{fadeOut.toFixed(1)}s</span>
              </div>
              <input
                id="fade-out-slider"
                type="range"
                min={0}
                max={6}
                step={0.1}
                value={fadeOut}
                onChange={(e) => setFadeOut(Number(e.target.value))}
                className="studio-range"
              />
            </div>

            <div className="slider-field">
              <div className="slider-label-row">
                <label htmlFor="gain-slider">
                  <Volume2 size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                  Âm lượng đầu ra
                </label>
                <span className="mono">{Math.round(gain * 100)}%</span>
              </div>
              <input
                id="gain-slider"
                type="range"
                min={0.25}
                max={1.75}
                step={0.05}
                value={gain}
                onChange={(e) => setGain(Number(e.target.value))}
                className="studio-range"
              />
            </div>

            <div className="toggle-stack">
              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={normalize}
                  onChange={(e) => setNormalize(e.target.checked)}
                />
                <span>Chuẩn hóa âm lượng tự động (cân bằng bài hát nhỏ/to)</span>
              </label>

              <label className="studio-switch">
                <input
                  type="checkbox"
                  checked={autoPlayOnOpen}
                  onChange={(e) => setAutoPlayOnOpen(e.target.checked)}
                />
                <span>Tự động phát nhạc khi khách mời nhấn mở phong bì thiệp</span>
              </label>
            </div>
          </div>

          <div className="mastering-panel">
            <div className="panel-heading">
              <Scissors size={16} />
              <h2>Sắc thái âm thanh &amp; Xuất bản</h2>
            </div>

            <div className="tone-grid">
              {TONE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`tone-card ${tonePreset === opt.id ? 'is-selected' : ''}`}
                  onClick={() => setTonePreset(opt.id)}
                >
                  <strong>{opt.label}</strong>
                  <small>{opt.desc}</small>
                </button>
              ))}
            </div>

            <div className="quality-row">
              <span className="field-caption">Chất lượng xuất tệp</span>
              <div className="segmented-inline">
                <button
                  type="button"
                  className={quality === 'mobile' ? 'is-active' : ''}
                  onClick={() => setQuality('mobile')}
                >
                  Gọn nhẹ (Di động • 22kHz)
                </button>
                <button
                  type="button"
                  className={quality === 'studio' ? 'is-active' : ''}
                  onClick={() => setQuality('studio')}
                >
                  Studio Stereo (32kHz)
                </button>
              </div>
            </div>

            <div className="audio-export-actions">
              <button
                type="button"
                id="apply-audio-btn"
                className="btn btn-primary btn-lg"
                onClick={() => void handleApplyToInvitation()}
                disabled={!audioBuffer || isRendering || isDecoding}
              >
                {isRendering ? <Loader2 size={17} className="spin" /> : <Scissors size={17} />}
                <span>{isRendering ? 'Đang cắt & lưu nhạc...' : 'Cắt & Áp dụng vào thiệp cưới'}</span>
              </button>

              <button
                type="button"
                id="download-audio-btn"
                className="btn btn-secondary"
                onClick={() => void handleDownloadClip()}
                disabled={!audioBuffer || isRendering || isDecoding}
              >
                <Download size={16} />
                <span>Tải tệp đã cắt (.wav)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
