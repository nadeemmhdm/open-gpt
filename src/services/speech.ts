import { detectMalayalam } from './sanitizer';

export interface SpeechOptions {
  voiceURI: string; // '' means Auto (best match for English / Malayalam)
  rate: number;     // 0.7 - 1.5
  pitch: number;    // 0.7 - 1.3
  onStart?: () => void;
  onEnd?: () => void;
}

/**
 * Strips Markdown, code blocks, LaTeX, and URLs so spoken answers sound natural.
 */
export function toSpeakableText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\$\$[\s\S]*?\$\$/g, ' Equation. ')
    .replace(/\$([^$]+)\$/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  const list = window.speechSynthesis.getVoices();
  return [...list].sort((a, b) => {
    const aPriority = a.lang.toLowerCase().startsWith('ml') ? 0 : a.lang.toLowerCase().startsWith('en') ? 1 : 2;
    const bPriority = b.lang.toLowerCase().startsWith('ml') ? 0 : b.lang.toLowerCase().startsWith('en') ? 1 : 2;
    if (aPriority !== bPriority) return aPriority - bPriority;
    return a.name.localeCompare(b.name);
  });
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

export function speakText(rawText: string, options: SpeechOptions): boolean {
  if (!isSpeechSupported()) return false;
  const clean = toSpeakableText(rawText);
  if (!clean) return false;

  const synth = window.speechSynthesis;
  synth.cancel();

  const utterance = new SpeechSynthesisUtterance(clean);
  const isMl = detectMalayalam(clean);
  const voices = synth.getVoices();

  let chosen: SpeechSynthesisVoice | undefined;
  if (options.voiceURI) {
    chosen = voices.find((v) => v.voiceURI === options.voiceURI);
  }
  if (!chosen) {
    chosen = isMl
      ? voices.find((v) => v.lang.toLowerCase().startsWith('ml'))
      : voices.find((v) => v.lang.toLowerCase() === 'en-us' || v.lang.toLowerCase() === 'en-gb') ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  }

  if (chosen) {
    utterance.voice = chosen;
    utterance.lang = chosen.lang;
  } else {
    utterance.lang = isMl ? 'ml-IN' : 'en-US';
  }

  utterance.rate = Math.max(0.7, Math.min(1.5, options.rate || 1.0));
  utterance.pitch = Math.max(0.7, Math.min(1.3, options.pitch || 1.0));

  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = () => options.onEnd?.();

  synth.speak(utterance);
  return true;
}

export function getVoiceTestSample(voiceURI: string): string {
  if (isSpeechSupported() && voiceURI) {
    const v = window.speechSynthesis.getVoices().find((item) => item.voiceURI === voiceURI);
    if (v && v.lang.toLowerCase().startsWith('ml')) {
      return 'നമസ്കാരം! ഞാൻ ഓപ്പൺ ജിപിടിയിലെ ഓപ്പൺ ലൈറ്റ് എഐ മോഡലാണ്. ഈ ശബ്ദം നിങ്ങൾക്ക് ഇഷ്ടപ്പെട്ടുവോ?';
    }
  }
  return 'Hello! I am Open Lite on Open GPT. This is a live preview of your selected voice.';
}
