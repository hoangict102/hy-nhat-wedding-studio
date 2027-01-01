import { getAudioContext } from './audioEngine';

export interface SampleMelodySpec {
  id: string;
  title: string;
  artist: string;
  mood: string;
  duration: number;
  bpm: number;
}

export const SAMPLE_MELODIES: SampleMelodySpec[] = [
  {
    id: 'piano-sunrise',
    title: 'Khúc Dạo Đầu Ngày Chung Đôi',
    artist: 'Hỷ Nhật Acoustic Ensemble',
    mood: 'Piano dịu nhẹ • Lãng mạn',
    duration: 32,
    bpm: 75,
  },
  {
    id: 'musicbox-ivory',
    title: 'Hộp Nhạc Lụa Ngà',
    artist: 'Atelier Strings & Celesta',
    mood: 'Celesta & Đàn hạc • Cổ điển',
    duration: 32,
    bpm: 84,
  },
  {
    id: 'moonlight-waltz',
    title: 'Vũ Điệu Trăng Thu',
    artist: 'Indochine Chamber',
    mood: 'Waltz 3/4 • Sâu lắng',
    duration: 36,
    bpm: 90,
  },
];

const melodyCache = new Map<string, AudioBuffer>();

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Generates warm, genuinely musical acoustic wedding melodies offline into real AudioBuffers
 * so users can immediately audition trimming, fades, zooming, and invitation music before uploading their own MP3.
 */
export async function synthesizeSampleMelody(id: string): Promise<AudioBuffer> {
  const cached = melodyCache.get(id);
  if (cached) return cached;

  const spec = SAMPLE_MELODIES.find((m) => m.id === id) || SAMPLE_MELODIES[0];
  const sampleRate = 24000;
  const offline = new OfflineAudioContext(2, Math.ceil(spec.duration * sampleRate), sampleRate);

  const master = offline.createGain();
  master.gain.value = 0.65;

  const warmFilter = offline.createBiquadFilter();
  warmFilter.type = 'lowpass';
  warmFilter.frequency.value = id === 'musicbox-ivory' ? 5400 : 3400;

  // Soft stereo delay for lush wedding hall space
  const delayL = offline.createDelay(1.0);
  const delayR = offline.createDelay(1.0);
  delayL.delayTime.value = 0.24;
  delayR.delayTime.value = 0.36;
  const fbL = offline.createGain();
  const fbR = offline.createGain();
  fbL.gain.value = 0.28;
  fbR.gain.value = 0.24;
  const wetGain = offline.createGain();
  wetGain.gain.value = 0.25;

  master.connect(warmFilter);
  warmFilter.connect(offline.destination);

  warmFilter.connect(delayL);
  delayL.connect(fbL);
  fbL.connect(delayR);
  delayR.connect(fbR);
  fbR.connect(delayL);

  const merger = offline.createChannelMerger(2);
  delayL.connect(merger, 0, 0);
  delayR.connect(merger, 0, 1);
  merger.connect(wetGain);
  wetGain.connect(offline.destination);

  const playNote = (
    midi: number,
    startTime: number,
    dur: number,
    velocity: number,
    timbre: 'piano' | 'celesta' | 'pad'
  ) => {
    if (startTime >= spec.duration - 0.1) return;
    const freq = midiToFreq(midi);

    const osc1 = offline.createOscillator();
    const osc2 = offline.createOscillator();
    const env = offline.createGain();

    if (timbre === 'piano') {
      osc1.type = 'triangle';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 2, startTime);
    } else if (timbre === 'celesta') {
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 3, startTime);
    } else {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq * 1.003, startTime);
    }

    const overtoneGain = offline.createGain();
    overtoneGain.gain.value = timbre === 'celesta' ? 0.14 : timbre === 'piano' ? 0.18 : 0.25;

    const attack = timbre === 'pad' ? 0.45 : 0.018;
    const peak = Math.max(0.001, velocity);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peak, startTime + attack);
    env.gain.exponentialRampToValueAtTime(peak * 0.32, startTime + Math.min(dur * 0.55, 0.9));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc1.connect(env);
    osc2.connect(overtoneGain);
    overtoneGain.connect(env);
    env.connect(master);

    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(startTime + dur + 0.05);
    osc2.stop(startTime + dur + 0.05);
  };

  if (id === 'piano-sunrise') {
    // Canon-inspired romantic progression in F Major: F - C - Dm - Am - Bb - F - Gm - C
    const chords = [
      { bass: 53, arp: [60, 65, 69, 72], mel: [77, 76, 74, 72] },
      { bass: 48, arp: [60, 64, 67, 72], mel: [76, 74, 72, 67] },
      { bass: 50, arp: [57, 62, 65, 69], mel: [74, 72, 69, 65] },
      { bass: 45, arp: [57, 60, 64, 69], mel: [72, 69, 67, 64] },
      { bass: 46, arp: [58, 62, 65, 70], mel: [70, 72, 74, 77] },
      { bass: 53, arp: [60, 65, 69, 72], mel: [76, 72, 69, 72] },
      { bass: 55, arp: [58, 62, 67, 70], mel: [74, 76, 77, 74] },
      { bass: 48, arp: [55, 60, 64, 67], mel: [72, 74, 72, 67] },
    ];
    const beat = 60 / spec.bpm; // 0.8s
    let t = 0.2;
    for (let cycle = 0; cycle < 2; cycle++) {
      const swell = cycle === 1 ? 1.15 : 0.92;
      for (const ch of chords) {
        if (t >= spec.duration - 0.5) break;
        playNote(ch.bass, t, beat * 2.5, 0.32 * swell, 'pad');
        playNote(ch.bass + 12, t, beat * 2.2, 0.16 * swell, 'piano');
        ch.arp.forEach((n, idx) => {
          playNote(n, t + idx * (beat * 0.5), beat * 1.4, 0.18 * swell, 'piano');
        });
        ch.mel.forEach((n, idx) => {
          playNote(n + (cycle === 1 && idx === 0 ? 12 : 0), t + idx * (beat * 0.5), beat * 1.3, 0.23 * swell, 'piano');
        });
        t += beat * 2;
      }
    }
  } else if (id === 'musicbox-ivory') {
    // Delicate G Major music box & harp arpeggio
    const chords = [
      [55, 62, 67, 71, 74, 79, 74, 71],
      [52, 59, 64, 67, 71, 76, 71, 67],
      [48, 55, 60, 64, 67, 72, 67, 64],
      [50, 57, 62, 66, 69, 74, 69, 66],
    ];
    const step = 60 / spec.bpm / 2; // eighth note
    let t = 0.15;
    for (let cycle = 0; cycle < 3; cycle++) {
      for (const pat of chords) {
        if (t >= spec.duration - 0.3) break;
        playNote(pat[0], t, step * 8.5, 0.25, 'pad');
        pat.forEach((n, idx) => {
          playNote(n, t + idx * step, step * 4.2, idx % 2 === 0 ? 0.22 : 0.16, 'celesta');
          if (cycle >= 1 && idx % 4 === 0) {
            playNote(n + 12, t + idx * step + 0.02, step * 5.0, 0.14, 'celesta');
          }
        });
        t += step * 8;
      }
    }
  } else {
    // Indochine 3/4 Waltz in D Major
    const bars = [
      { bass: 50, chord: [62, 66, 69], mel: [74, 78, 76] },
      { bass: 57, chord: [61, 64, 69], mel: [73, 76, 74] },
      { bass: 59, chord: [62, 66, 71], mel: [74, 71, 69] },
      { bass: 54, chord: [61, 66, 69], mel: [73, 69, 66] },
      { bass: 55, chord: [62, 67, 71], mel: [71, 74, 79] },
      { bass: 50, chord: [62, 66, 69], mel: [78, 76, 74] },
      { bass: 52, chord: [64, 67, 71], mel: [76, 74, 73] },
      { bass: 57, chord: [61, 64, 69], mel: [76, 73, 69] },
    ];
    const beat = 60 / spec.bpm; // 0.666s
    let t = 0.2;
    for (let cycle = 0; cycle < 2; cycle++) {
      for (const bar of bars) {
        if (t >= spec.duration - 0.5) break;
        playNote(bar.bass, t, beat * 2.8, 0.34, 'pad');
        bar.chord.forEach((n) => {
          playNote(n, t + beat, beat * 1.0, 0.14, 'piano');
          playNote(n, t + beat * 2, beat * 1.0, 0.12, 'piano');
        });
        bar.mel.forEach((n, idx) => {
          playNote(n, t + idx * beat, beat * 1.35, 0.24, cycle === 1 ? 'celesta' : 'piano');
        });
        t += beat * 3;
      }
    }
  }

  const rendered = await offline.startRendering();
  // Ensure audio context is initialized lazily only if needed
  void getAudioContext;
  melodyCache.set(id, rendered);
  return rendered;
}
