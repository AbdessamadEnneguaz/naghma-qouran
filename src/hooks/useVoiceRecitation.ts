import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  evaluateSpokenWords,
  type PageWordTarget,
} from '../utils/quranLogic';
import type {Translations} from '../i18n/translations';

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: {transcript: string};
    };
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface UseVoiceRecitationOptions {
  pageWords: PageWordTarget[];
  pageKey: string; // changes when page/surah changes
  t: Translations;
}

export type MicLevelListener = (levels: number[]) => void;

export function useVoiceRecitation({
  pageWords,
  pageKey,
  t,
}: UseVoiceRecitationOptions) {
  const isSupported = useMemo(() => !!getSpeechRecognitionCtor(), []);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [interimText, setInterimText] = useState('');
  const [matchedWordKeys, setMatchedWordKeys] = useState<Set<string>>(() => new Set());
  const [missedWordKeys, setMissedWordKeys] = useState<Set<string>>(() => new Set());
  const [mistakePulseKey, setMistakePulseKey] = useState<string | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const listeningRef = useRef(false);
  const cursorRef = useRef(0);
  const processedInterimTokensRef = useRef(0);
  const pageWordsRef = useRef(pageWords);
  pageWordsRef.current = pageWords;

  const micListenersRef = useRef<Set<MicLevelListener>>(new Set());
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);

  const subscribeMicLevels = useCallback((listener: MicLevelListener) => {
    micListenersRef.current.add(listener);
    return () => {
      micListenersRef.current.delete(listener);
    };
  }, []);

  const stopMicAnalyser = useCallback(() => {
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((tr) => tr.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    micListenersRef.current.forEach((fn) => fn([]));
  }, []);

  const startMicAnalyser = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {echoCancellation: true, noiseSuppression: true},
      });
      if (!listeningRef.current) {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (!listeningRef.current) return;
        analyser.getByteFrequencyData(data);
        const bars: number[] = [];
        const bins = Math.min(data.length, 24);
        for (let i = 0; i < 42; i++) {
          const mirroredIdx = i < 21 ? 20 - i : i - 21;
          const binIdx = Math.min(bins - 1, Math.floor((mirroredIdx / 21) * bins));
          const norm = Math.max(0.14, Math.min(1, data[binIdx] / 210));
          bars.push(norm);
        }
        micListenersRef.current.forEach((fn) => fn(bars));
        micRafRef.current = requestAnimationFrame(tick);
      };
      micRafRef.current = requestAnimationFrame(tick);
    } catch {
      // Fallback soft breathing wave when mic hardware is busy/unavailable
      const startTs = performance.now();
      const tickFallback = () => {
        if (!listeningRef.current) return;
        const phase = (performance.now() - startTs) / 240;
        const bars: number[] = [];
        for (let i = 0; i < 42; i++) {
          const dist = Math.abs(i - 20.5) / 21;
          const envelope = Math.max(0.18, 1 - dist * 0.75);
          const wave = 0.35 + 0.45 * Math.abs(Math.sin(phase + i * 0.34));
          bars.push(Math.max(0.14, Math.min(1, envelope * wave)));
        }
        micListenersRef.current.forEach((fn) => fn(bars));
        micRafRef.current = requestAnimationFrame(tickFallback);
      };
      micRafRef.current = requestAnimationFrame(tickFallback);
    }
  }, []);

  const resetProgress = useCallback(() => {
    cursorRef.current = 0;
    processedInterimTokensRef.current = 0;
    setMatchedWordKeys(new Set());
    setMissedWordKeys(new Set());
    setMistakePulseKey(null);
    setInterimText('');
  }, []);

  // Reset recitation cursor cleanly whenever page or surah changes
  useEffect(() => {
    resetProgress();
  }, [pageKey, resetProgress]);

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    setIsListening(false);
    setInterimText('');
    stopMicAnalyser();
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stop errors
    }
    recognitionRef.current = null;
  }, [stopMicAnalyser]);

  const handleTranscriptDelta = useCallback((chunk: string) => {
    if (!chunk.trim()) return;
    const words = pageWordsRef.current;
    if (!words.length) return;

    const res = evaluateSpokenWords(chunk, words, cursorRef.current);
    cursorRef.current = res.nextCursor;

    if (res.newlyMatchedKeys.length > 0) {
      setMatchedWordKeys((prev) => {
        const next = new Set(prev);
        for (const k of res.newlyMatchedKeys) next.add(k);
        return next;
      });
    }
    if (res.newlyMissedKeys.length > 0) {
      setMissedWordKeys((prev) => {
        const next = new Set(prev);
        for (const k of res.newlyMissedKeys) next.add(k);
        return next;
      });
    }
    if (res.mistakeKey) {
      setMistakePulseKey(res.mistakeKey);
      setTimeout(() => {
        setMistakePulseKey((curr) => (curr === res.mistakeKey ? null : curr));
      }, 1400);
    } else if (res.newlyMatchedKeys.length > 0) {
      setMistakePulseKey(null);
    }
  }, []);

  const startListening = useCallback(() => {
    setVoiceError(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError(t.micUnsupported);
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'ar-SA';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = (event) => {
        let latestDisplay = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0]?.transcript || '';
          latestDisplay = transcript;

          const tokens = transcript.trim().split(/\s+/).filter(Boolean);
          if (result.isFinal) {
            const remaining = tokens.slice(processedInterimTokensRef.current).join(' ');
            processedInterimTokensRef.current = 0;
            if (remaining) handleTranscriptDelta(remaining);
          } else {
            if (tokens.length > processedInterimTokensRef.current) {
              const delta = tokens.slice(processedInterimTokensRef.current).join(' ');
              processedInterimTokensRef.current = tokens.length;
              if (delta) handleTranscriptDelta(delta);
            }
          }
        }
        setInterimText(latestDisplay.trim());
      };

      rec.onerror = (event) => {
        if (
          event.error === 'not-allowed' ||
          event.error === 'service-not-allowed' ||
          event.error === 'audio-capture'
        ) {
          setVoiceError(t.micPermissionDenied);
          stopListening();
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setVoiceError(t.micPermissionDenied);
          stopListening();
        }
      };

      rec.onend = () => {
        if (listeningRef.current) {
          processedInterimTokensRef.current = 0;
          try {
            rec.start();
          } catch {
            stopListening();
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = rec;
      listeningRef.current = true;
      setIsListening(true);
      processedInterimTokensRef.current = 0;
      rec.start();
      void startMicAnalyser();
    } catch {
      setVoiceError(t.micPermissionDenied);
      stopListening();
    }
  }, [handleTranscriptDelta, startMicAnalyser, stopListening, t.micPermissionDenied, t.micUnsupported]);

  const toggleListening = useCallback(() => {
    if (listeningRef.current) {
      stopListening();
    } else {
      startListening();
    }
  }, [startListening, stopListening]);

  // Manual/demo step helper to highlight the next word(s) on screen for previewing Tarteel follow
  const simulateSpoken = useCallback(
    (arabicText?: string) => {
      if (arabicText) {
        setInterimText(arabicText);
        handleTranscriptDelta(arabicText);
        return;
      }
      const words = pageWordsRef.current;
      const start = cursorRef.current;
      if (!words.length || start >= words.length) {
        resetProgress();
        return;
      }
      const slice = words.slice(start, start + 2).map((w) => w.display).join(' ');
      if (slice) {
        setInterimText(slice);
        handleTranscriptDelta(slice);
      }
    },
    [handleTranscriptDelta, resetProgress]
  );

  useEffect(() => {
    return () => {
      listeningRef.current = false;
      stopMicAnalyser();
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore unmount errors
      }
    };
  }, [stopMicAnalyser]);

  return {
    isSupported,
    isListening,
    voiceError,
    interimText,
    matchedWordKeys,
    missedWordKeys,
    mistakePulseKey,
    subscribeMicLevels,
    clearVoiceError: () => setVoiceError(null),
    toggleListening,
    stopListening,
    resetProgress,
    simulateSpoken,
  };
}
