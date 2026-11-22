import type {
  QueueDisplayCallEvent,
  QueueDisplayPharmacyEvent,
} from '@/types/api';

const UNITS_ID = [
  'nol',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
];

function twoDigitToIndonesian(num: number): string {
  if (num < 0 || Number.isNaN(num)) return String(num);
  if (num < 10) return `nol ${UNITS_ID[num]}`;
  if (num === 10) return 'sepuluh';
  if (num === 11) return 'sebelas';
  if (num < 20) return `${UNITS_ID[num - 10]} belas`;
  if (num < 100) {
    const tens = Math.floor(num / 10);
    const ones = num % 10;
    return ones === 0
      ? `${UNITS_ID[tens]} puluh`
      : `${UNITS_ID[tens]} puluh ${UNITS_ID[ones]}`;
  }
  return String(num);
}

/**
 * Format kode antrean seperti "U-01" atau "A-12" menjadi pelafalan alami Bahasa Indonesia.
 */
export function formatCodeForSpeech(code: string): string {
  const parts = code.split('-');
  if (parts.length !== 2) return code;
  const prefix = parts[0].trim();
  const num = Number.parseInt(parts[1], 10);
  if (Number.isNaN(num)) return code;
  return `${prefix}, ${twoDigitToIndonesian(num)}`;
}

class QueueAnnouncer {
  private audioCtx: AudioContext | null = null;
  private speechQueue: string[] = [];
  private isSpeaking = false;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    return this.audioCtx;
  }

  async unlock(): Promise<boolean> {
    try {
      const ctx = this.getAudioContext();
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
      }
      return true;
    } catch {
      return false;
    }
  }

  async playChime(): Promise<void> {
    const ctx = this.getAudioContext();
    if (!ctx) return;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const now = ctx.currentTime;
      const notes = [
        { freq: 659.25, start: 0, duration: 0.28 }, // E5
        { freq: 1046.5, start: 0.22, duration: 0.45 }, // C6
      ];

      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + note.start);

        gain.gain.setValueAtTime(0.001, now + note.start);
        gain.gain.linearRampToValueAtTime(0.18, now + note.start + 0.03);
        gain.gain.exponentialRampToValueAtTime(
          0.001,
          now + note.start + note.duration
        );

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.start);
        osc.stop(now + note.start + note.duration + 0.02);
      }

      await new Promise((resolve) => setTimeout(resolve, 680));
    } catch {
      // Abaikan kegagalan audio agar text-to-speech atau UI tetap lanjut
    }
  }

  private pickIndonesianVoice(): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('id-id')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('id')) ||
      voices.find((v) => v.name.toLowerCase().includes('indonesia')) ||
      null
    );
  }

  private async processQueue(): Promise<void> {
    if (this.isSpeaking || this.speechQueue.length === 0) return;
    this.isSpeaking = true;

    try {
      while (this.speechQueue.length > 0) {
        const text = this.speechQueue.shift();
        if (!text) continue;

        await this.playChime();

        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          continue;
        }

        await new Promise<void>((resolve) => {
          let finished = false;
          const done = () => {
            if (finished) return;
            finished = true;
            resolve();
          };

          const timeout = setTimeout(done, 8500);
          try {
            const utter = new SpeechSynthesisUtterance(text);
            utter.lang = 'id-ID';
            utter.rate = 0.94;
            utter.pitch = 1.0;
            const voice = this.pickIndonesianVoice();
            if (voice) utter.voice = voice;

            utter.onend = () => {
              clearTimeout(timeout);
              done();
            };
            utter.onerror = () => {
              clearTimeout(timeout);
              done();
            };
            window.speechSynthesis.speak(utter);
          } catch {
            clearTimeout(timeout);
            done();
          }
        });
      }
    } finally {
      this.isSpeaking = false;
    }
  }

  enqueueSpeech(text: string): void {
    this.speechQueue.push(text);
    void this.processQueue();
  }

  announceCall(callEvent: QueueDisplayCallEvent): void {
    const spokenCode = formatCodeForSpeech(callEvent.displayCode);
    const destination =
      callEvent.target === 'TRIAGE'
        ? 'Ruang Triage Perawat'
        : callEvent.poliName || 'Ruang Pemeriksaan';
    this.enqueueSpeech(
      `Nomor antrean ${spokenCode}, atas nama ${callEvent.maskedName}, silakan menuju ${destination}.`
    );
  }

  announcePharmacyReady(rxEvent: QueueDisplayPharmacyEvent): void {
    const spokenCode = formatCodeForSpeech(rxEvent.displayCode);
    this.enqueueSpeech(
      `Panggilan Farmasi. Nomor antrean ${spokenCode}, atas nama ${rxEvent.maskedName}, obat Anda sudah siap diambil di Loket Farmasi.`
    );
  }

  testAnnouncement(): void {
    this.enqueueSpeech(
      'Tes suara panggilan antrean ruang tunggu klinik. Sistem display antrean aktif.'
    );
  }

  cancelAll(): void {
    this.speechQueue = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }
}

export const queueAnnouncer = new QueueAnnouncer();
