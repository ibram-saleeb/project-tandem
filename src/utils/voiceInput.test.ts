import { describe, expect, it, vi } from 'vitest';
import {
  isVoiceInputSupported,
  startVoiceDictation,
  type GlobalWithSpeechRecognition,
  type SpeechRecognitionErrorEventLike,
  type SpeechRecognitionEventLike,
  type SpeechRecognitionInstanceLike
} from './voiceInput.ts';

class FakeSpeechRecognition implements SpeechRecognitionInstanceLike {
  lang = '';
  continuous = true;
  interimResults = true;
  maxAlternatives = 0;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null = null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
}

describe('voiceInput', () => {
  describe('isVoiceInputSupported', () => {
    it('returns true when standard SpeechRecognition is present', () => {
      const scope: GlobalWithSpeechRecognition = {
        SpeechRecognition: FakeSpeechRecognition
      };
      expect(isVoiceInputSupported(scope)).toBe(true);
    });

    it('returns true when webkitSpeechRecognition is present', () => {
      const scope: GlobalWithSpeechRecognition = {
        webkitSpeechRecognition: FakeSpeechRecognition
      };
      expect(isVoiceInputSupported(scope)).toBe(true);
    });

    it('returns false when neither constructor is present', () => {
      expect(isVoiceInputSupported({})).toBe(false);
    });
  });

  describe('startVoiceDictation', () => {
    it('returns null when voice input is unsupported in scope', () => {
      const onResult = vi.fn();
      const onError = vi.fn();
      const onEnd = vi.fn();

      const session = startVoiceDictation({
        onResult,
        onError,
        onEnd,
        scope: {}
      });

      expect(session).toBeNull();
      expect(onResult).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(onEnd).not.toHaveBeenCalled();
    });

    it('defaults to en-AU single-utterance config, prefers standard SpeechRecognition, and forwards trimmed transcripts', () => {
      let instance: FakeSpeechRecognition | null = null;
      class CapturingRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          instance = this;
        }
      }
      const webkitSpy = vi.fn();

      const onResult = vi.fn();
      const onEnd = vi.fn();
      const session = startVoiceDictation({
        onResult,
        onEnd,
        scope: {
          SpeechRecognition: CapturingRecognition,
          webkitSpeechRecognition: webkitSpy as unknown as typeof FakeSpeechRecognition
        }
      });

      expect(session).not.toBeNull();
      expect(webkitSpy).not.toHaveBeenCalled();
      expect(instance).not.toBeNull();
      expect(instance!.lang).toBe('en-AU');
      expect(instance!.continuous).toBe(false);
      expect(instance!.interimResults).toBe(false);
      expect(instance!.maxAlternatives).toBe(1);
      expect(instance!.start).toHaveBeenCalledTimes(1);

      // Multi-chunk result with whitespace is combined and trimmed
      instance!.onresult?.({
        results: [
          { 0: { transcript: '  Interest rates jump 1.5%  ' }, isFinal: true },
          { 0: { transcript: '  on our $750k mortgage ' }, isFinal: true }
        ]
      });
      expect(onResult).toHaveBeenCalledTimes(1);
      expect(onResult).toHaveBeenCalledWith('Interest rates jump 1.5% on our $750k mortgage');

      // Empty or whitespace-only results do not invoke onResult
      instance!.onresult?.({ results: [{ 0: { transcript: '   ' } }] });
      instance!.onresult?.({ results: [] });
      expect(onResult).toHaveBeenCalledTimes(1);

      // onend invokes onEnd once
      instance!.onend?.();
      instance!.onend?.();
      expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('falls back to webkitSpeechRecognition and respects custom lang override', () => {
      let instance: FakeSpeechRecognition | null = null;
      class WebkitRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          instance = this;
        }
      }

      const session = startVoiceDictation({
        lang: 'en-NZ',
        onResult: vi.fn(),
        scope: { webkitSpeechRecognition: WebkitRecognition }
      });

      expect(session).not.toBeNull();
      expect(instance!.lang).toBe('en-NZ');
    });

    it.each([
      ['not-allowed', 'Microphone permission was denied. You can still type directly below.'],
      [
        'service-not-allowed',
        'Microphone permission was denied. You can still type directly below.'
      ],
      ['no-speech', 'No speech detected. Try tapping the mic again and speaking clearly.'],
      ['audio-capture', 'No microphone was detected on this device.'],
      ['network', 'Voice input could not complete. Try typing directly below.'],
      [undefined, 'Voice input could not complete. Try typing directly below.']
    ] as const)('maps SpeechRecognition error "%s" to user-friendly message', (code, expectedMsg) => {
      let instance: FakeSpeechRecognition | null = null;
      class ErrorRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          instance = this;
        }
      }

      const onError = vi.fn();
      const onEnd = vi.fn();
      startVoiceDictation({
        onResult: vi.fn(),
        onError,
        onEnd,
        scope: { SpeechRecognition: ErrorRecognition }
      });

      instance!.onerror?.({ error: code });
      instance!.onend?.();

      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(expectedMsg);
      expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('treats "aborted" error silently without calling onError while still calling onEnd once', () => {
      let instance: FakeSpeechRecognition | null = null;
      class AbortErrorRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          instance = this;
        }
      }

      const onError = vi.fn();
      const onEnd = vi.fn();
      startVoiceDictation({
        onResult: vi.fn(),
        onError,
        onEnd,
        scope: { SpeechRecognition: AbortErrorRecognition }
      });

      instance!.onerror?.({ error: 'aborted' });
      instance!.onend?.();

      expect(onError).not.toHaveBeenCalled();
      expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('stop() stops recognition, invokes onEnd once, and ignores stop() throws', () => {
      let instance: FakeSpeechRecognition | null = null;
      class StopRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          this.stop = vi.fn(() => {
            throw new Error('already stopped');
          });
          instance = this;
        }
      }

      const onEnd = vi.fn();
      const session = startVoiceDictation({
        onResult: vi.fn(),
        onEnd,
        scope: { SpeechRecognition: StopRecognition }
      });

      expect(() => session!.stop()).not.toThrow();
      expect(instance!.stop).toHaveBeenCalledTimes(1);
      expect(onEnd).toHaveBeenCalledTimes(1);

      // Late onend after stop() must not double-fire onEnd
      instance!.onend?.();
      expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('abort() detaches all callbacks so late result/error/end events never fire', () => {
      let instance: FakeSpeechRecognition | null = null;
      class AbortRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          this.abort = vi.fn(() => {
            throw new Error('abort failed');
          });
          instance = this;
        }
      }

      const onResult = vi.fn();
      const onError = vi.fn();
      const onEnd = vi.fn();
      const session = startVoiceDictation({
        onResult,
        onError,
        onEnd,
        scope: { SpeechRecognition: AbortRecognition }
      });

      // Capture handler references before abort to simulate browser firing queued events
      const savedOnResult = instance!.onresult;
      const savedOnError = instance!.onerror;
      const savedOnEnd = instance!.onend;

      expect(() => session!.abort()).not.toThrow();
      expect(instance!.abort).toHaveBeenCalledTimes(1);
      expect(instance!.onresult).toBeNull();
      expect(instance!.onerror).toBeNull();
      expect(instance!.onend).toBeNull();

      // Even if queued callbacks fire late, aborted flag suppresses all callbacks
      savedOnResult?.({ results: [{ 0: { transcript: 'late transcript' } }] });
      savedOnError?.({ error: 'no-speech' });
      savedOnEnd?.();

      expect(onResult).not.toHaveBeenCalled();
      expect(onError).not.toHaveBeenCalled();
      expect(onEnd).not.toHaveBeenCalled();
    });

    it('handles constructor throw gracefully and returns null', () => {
      class ThrowingCtor {
        constructor() {
          throw new Error('SecurityError');
        }
      }

      const onError = vi.fn();
      const onEnd = vi.fn();
      const session = startVoiceDictation({
        onResult: vi.fn(),
        onError,
        onEnd,
        scope: {
          SpeechRecognition: ThrowingCtor as unknown as typeof FakeSpeechRecognition
        }
      });

      expect(session).toBeNull();
      expect(onError).toHaveBeenCalledWith('Voice input is unavailable on this browser.');
      expect(onEnd).not.toHaveBeenCalled();
    });

    it('handles start() throw gracefully, reports error, calls onEnd once, and returns null', () => {
      class StartThrowRecognition extends FakeSpeechRecognition {
        constructor() {
          super();
          this.start = vi.fn(() => {
            throw new Error('InvalidStateError');
          });
        }
      }

      const onError = vi.fn();
      const onEnd = vi.fn();
      const session = startVoiceDictation({
        onResult: vi.fn(),
        onError,
        onEnd,
        scope: { SpeechRecognition: StartThrowRecognition }
      });

      expect(session).toBeNull();
      expect(onError).toHaveBeenCalledWith('Voice input could not start. Please try again.');
      expect(onEnd).toHaveBeenCalledTimes(1);
    });
  });
});
