export interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

export interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
  isFinal?: boolean;
}

export interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

export interface SpeechRecognitionErrorEventLike {
  error?: string;
}

export interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export type SpeechRecognitionConstructorLike = new () => SpeechRecognitionInstanceLike;

export interface GlobalWithSpeechRecognition {
  SpeechRecognition?: SpeechRecognitionConstructorLike;
  webkitSpeechRecognition?: SpeechRecognitionConstructorLike;
}

export interface VoiceDictationOptions {
  lang?: string;
  onResult: (transcript: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
  scope?: GlobalWithSpeechRecognition;
}

export interface VoiceDictationSession {
  stop: () => void;
  abort: () => void;
}

function resolveSpeechRecognitionConstructor(
  scope: GlobalWithSpeechRecognition = globalThis as GlobalWithSpeechRecognition
): SpeechRecognitionConstructorLike | null {
  if (typeof scope.SpeechRecognition === 'function') {
    return scope.SpeechRecognition;
  }
  if (typeof scope.webkitSpeechRecognition === 'function') {
    return scope.webkitSpeechRecognition;
  }
  return null;
}

/**
 * Returns true if the current browser supports Web Speech API voice dictation.
 */
export function isVoiceInputSupported(
  scope: GlobalWithSpeechRecognition = globalThis as GlobalWithSpeechRecognition
): boolean {
  return resolveSpeechRecognitionConstructor(scope) !== null;
}

function mapSpeechError(code: string | undefined): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. You can still type directly below.';
    case 'no-speech':
      return 'No speech detected. Try tapping the mic again and speaking clearly.';
    case 'audio-capture':
      return 'No microphone was detected on this device.';
    case 'aborted':
      return '';
    default:
      return 'Voice input could not complete. Try typing directly below.';
  }
}

/**
 * Starts a single-utterance en-AU voice dictation session using the browser's Web Speech API.
 * Returns a controllable session with stop/abort cleanup, or null if unsupported.
 */
export function startVoiceDictation(options: VoiceDictationOptions): VoiceDictationSession | null {
  const Ctor = resolveSpeechRecognitionConstructor(options.scope);
  if (!Ctor) return null;

  let recognition: SpeechRecognitionInstanceLike;
  try {
    recognition = new Ctor();
  } catch {
    options.onError?.('Voice input is unavailable on this browser.');
    return null;
  }

  let finished = false;
  let aborted = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    options.onEnd?.();
  };

  recognition.lang = options.lang ?? 'en-AU';
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    if (aborted) return;
    const results = event?.results;
    if (!results || results.length === 0) return;
    const chunks: string[] = [];
    for (let i = 0; i < results.length; i += 1) {
      const transcript = results[i]?.[0]?.transcript?.trim();
      if (transcript) chunks.push(transcript);
    }
    const combined = chunks.join(' ').trim();
    if (combined) {
      options.onResult(combined);
    }
  };

  recognition.onerror = (event) => {
    if (aborted) return;
    const msg = mapSpeechError(event?.error);
    if (msg) {
      options.onError?.(msg);
    }
    finishOnce();
  };

  recognition.onend = () => {
    if (aborted) return;
    finishOnce();
  };

  try {
    recognition.start();
  } catch {
    options.onError?.('Voice input could not start. Please try again.');
    finishOnce();
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors if already ended
      }
      finishOnce();
    },
    abort: () => {
      aborted = true;
      finished = true;
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        // Ignore abort errors
      }
    }
  };
}
