import { useState, useRef, useCallback, useEffect } from "react";

type PlaybackState = "idle" | "playing";

const PREFERRED_MIME_TYPES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/aac",
];

function getSupportedMimeType(): string | undefined {
  for (const mimeType of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mimeType)) {
      return mimeType;
    }
  }
  return undefined;
}

function decodePCM16ToFloat32(base64Audio: string): Float32Array {
  const raw = atob(base64Audio);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    bytes[i] = raw.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 32768;
  }
  return float32;
}

interface UseVoiceChatOptions {
  workletPath: string;
  onTranscript?: (text: string, full: string) => void;
  onComplete?: (transcript: string) => void;
  onError?: (error: Error) => void;
}

export function useVoiceChat({ workletPath, onTranscript, onComplete, onError }: UseVoiceChatOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [playbackState, setPlaybackState] = useState<PlaybackState>("idle");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string | undefined>(undefined);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const workletReadyRef = useRef(false);

  const abortRef = useRef<AbortController | null>(null);

  const callbacksRef = useRef({ onTranscript, onComplete, onError });
  callbacksRef.current = { onTranscript, onComplete, onError };

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const initAudio = useCallback(async () => {
    if (workletReadyRef.current) return;
    const ctx = new AudioContext({ sampleRate: 24000 });
    await ctx.audioWorklet.addModule(workletPath);
    const worklet = new AudioWorkletNode(ctx, "audio-playback-processor");
    worklet.connect(ctx.destination);
    worklet.port.onmessage = (e) => {
      if (e.data?.type === "ended") setPlaybackState("idle");
    };
    audioCtxRef.current = ctx;
    workletRef.current = worklet;
    workletReadyRef.current = true;
  }, [workletPath]);

  const pushAudio = useCallback((base64Audio: string) => {
    if (!workletRef.current) return;
    const samples = decodePCM16ToFloat32(base64Audio);
    workletRef.current.port.postMessage({ type: "audio", samples });
    setPlaybackState("playing");
  }, []);

  const startRecording = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = getSupportedMimeType();
    mimeTypeRef.current = mimeType;
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);
    mediaRecorderRef.current = recorder;
    chunksRef.current = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.start(100);
    setIsRecording(true);
  }, []);

  const stopRecording = useCallback((): Promise<Blob> => {
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state !== "recording") {
        setIsRecording(false);
        resolve(new Blob());
        return;
      }
      recorder.onstop = () => {
        const blobType = mimeTypeRef.current ?? recorder.mimeType ?? "audio/webm";
        const blob = new Blob(chunksRef.current, { type: blobType });
        recorder.stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        resolve(blob);
      };
      recorder.stop();
    });
  }, []);

  const streamVoiceResponse = useCallback(async (url: string, audioBlob: Blob) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      await initAudio();

      if (workletRef.current) {
        workletRef.current.port.postMessage({ type: "clear" });
      }

      const base64Audio = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = reader.result as string;
          const commaIndex = result.indexOf(",");
          resolve(commaIndex === -1 ? result : result.slice(commaIndex + 1));
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(audioBlob);
      });

      if (controller.signal.aborted) return;

      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ audio: base64Audio }),
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Voice request failed: ${response.status} ${response.statusText}`);
      }

      if (!response.body) throw new Error("Response body missing");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let fullTranscript = "";

      const processBlock = (block: string) => {
        const normalized = block.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
        let rawData = "";
        for (const line of normalized.split("\n")) {
          if (line.startsWith("data:")) {
            rawData += line.slice(5).replace(/^ /, "");
          }
        }
        if (!rawData) return;
        let parsed: Record<string, unknown>;
        try { parsed = JSON.parse(rawData); } catch { return; }
        if (parsed.done) {
          workletRef.current?.port.postMessage({ type: "streamComplete" });
          callbacksRef.current.onComplete?.(fullTranscript);
          return;
        }
        if (parsed.type === "audio" && typeof parsed.data === "string") {
          pushAudio(parsed.data);
        }
        if (parsed.type === "transcript" && typeof parsed.data === "string") {
          fullTranscript += parsed.data;
          callbacksRef.current.onTranscript?.(parsed.data, fullTranscript);
        }
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (controller.signal.aborted) break;
          buffer += decoder.decode(value, { stream: true });
          const delimiter = /\r\n\r\n|\n\n|\r\r/g;
          let lastIndex = 0;
          let match: RegExpExecArray | null;
          while ((match = delimiter.exec(buffer)) !== null) {
            processBlock(buffer.slice(lastIndex, match.index));
            lastIndex = match.index + match[0].length;
          }
          buffer = buffer.slice(lastIndex);
        }
        buffer += decoder.decode();
        if (buffer.trim()) processBlock(buffer);
      } finally {
        try { await reader.cancel(); } catch { /* ignore */ }
        reader.releaseLock();
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      const err = error instanceof Error ? error : new Error("Unknown error");
      callbacksRef.current.onError?.(err);
    }
  }, [initAudio, pushAudio]);

  return {
    isRecording,
    isPlaying: playbackState === "playing",
    startRecording,
    stopRecording,
    streamVoiceResponse,
  };
}
