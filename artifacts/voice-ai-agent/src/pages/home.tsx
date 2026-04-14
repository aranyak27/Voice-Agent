import { useState } from "react";
import { Phone, PhoneOff, Radio } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { LiveKitRoom, RoomAudioRenderer, useConnectionState } from "@livekit/components-react";
import { ConnectionState } from "livekit-client";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

async function fetchLivekitToken(participantName: string) {
  const r = await fetch(`${BASE}/api/support/livekit-token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roomName: `support-init`, participantName }),
  });
  if (!r.ok) throw new Error("Failed to get LiveKit token");
  return r.json() as Promise<{ token: string; roomName: string; livekitUrl: string; conversationId: number }>;
}

function CallControls({ onDisconnect }: { onDisconnect: () => void }) {
  const state = useConnectionState();

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-2">
        <span
          className={`w-2.5 h-2.5 rounded-full ${
            state === ConnectionState.Connected
              ? "bg-green-500 animate-pulse"
              : state === ConnectionState.Connecting
              ? "bg-yellow-500 animate-pulse"
              : "bg-muted-foreground"
          }`}
        />
        <span className="text-sm text-muted-foreground capitalize">
          {state === ConnectionState.Connected
            ? "Connected — Aria is listening"
            : state === ConnectionState.Connecting
            ? "Connecting…"
            : "Disconnected"}
        </span>
      </div>

      {state === ConnectionState.Connected && (
        <button
          onClick={onDisconnect}
          data-testid="button-end-call"
          className="w-16 h-16 rounded-full bg-destructive flex items-center justify-center shadow-[0_0_30px_hsl(var(--destructive)/0.4)] hover:shadow-[0_0_50px_hsl(var(--destructive)/0.5)] hover:scale-105 transition-all outline-none"
        >
          <PhoneOff className="w-7 h-7 text-white" />
        </button>
      )}

      <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">
        {state === ConnectionState.Connected ? "Tap to End Call" : state === ConnectionState.Connecting ? "Please wait…" : ""}
      </p>
    </div>
  );
}

function LiveCallPanel({ onEnd, token, livekitUrl }: { onEnd: () => void; token: string; livekitUrl: string }) {
  return (
    <LiveKitRoom
      token={token}
      serverUrl={livekitUrl}
      connect={true}
      audio={true}
      video={false}
      onDisconnected={onEnd}
    >
      <RoomAudioRenderer />
      <CallControls onDisconnect={onEnd} />
    </LiveKitRoom>
  );
}

export default function VoiceAgent() {
  const { toast } = useToast();
  const [callState, setCallState] = useState<"idle" | "connecting" | "connected">("idle");
  const [token, setToken] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string | null>(null);

  const handleStartCall = async () => {
    setCallState("connecting");
    try {
      const { token: jwt, livekitUrl: lkUrl } = await fetchLivekitToken("user");
      setToken(jwt);
      setLivekitUrl(lkUrl);
      setCallState("connected");
    } catch {
      toast({ title: "Call failed", description: "Could not connect to support.", variant: "destructive" });
      setCallState("idle");
    }
  };

  const handleEnd = () => {
    setToken(null);
    setLivekitUrl(null);
    setCallState("idle");
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center container max-w-2xl mx-auto px-4 py-12">
      <div className="w-full bg-card/40 border border-border/50 rounded-2xl overflow-hidden backdrop-blur-sm p-8">
        <div className="flex items-center gap-2 mb-8">
          <div className="w-8 h-8 rounded-full bg-green-500/10 flex items-center justify-center">
            <Radio className="w-4 h-4 text-green-500" />
          </div>
          <div>
            <h2 className="font-medium text-foreground">Live Voice Call</h2>
            <p className="text-xs text-muted-foreground">Talk directly with Aria, the AI support agent</p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-6 py-6">
          {callState === "idle" && (
            <>
              <button
                onClick={handleStartCall}
                data-testid="button-start-call"
                className="w-28 h-28 rounded-full bg-green-600 flex items-center justify-center shadow-[0_0_40px_rgba(34,197,94,0.3)] hover:shadow-[0_0_60px_rgba(34,197,94,0.5)] hover:scale-105 transition-all outline-none"
              >
                <Phone className="w-12 h-12 text-white" />
              </button>
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">
                Tap to Call Support
              </p>
            </>
          )}

          {callState === "connecting" && (
            <>
              <div className="w-28 h-28 rounded-full bg-yellow-600/20 border border-yellow-500/40 flex items-center justify-center animate-pulse">
                <Phone className="w-12 h-12 text-yellow-500" />
              </div>
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">Connecting…</p>
            </>
          )}

          {callState === "connected" && token && livekitUrl && (
            <LiveCallPanel token={token} livekitUrl={livekitUrl} onEnd={handleEnd} />
          )}
        </div>
      </div>
    </div>
  );
}
