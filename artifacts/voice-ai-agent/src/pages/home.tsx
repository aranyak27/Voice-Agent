import { useState, useEffect, useRef } from "react";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import {
  useListOpenaiConversations,
  useCreateOpenaiConversation,
  useListOpenaiMessages,
  getListOpenaiConversationsQueryKey,
  getListOpenaiMessagesQueryKey,
} from "@workspace/api-client-react";
import { Mic, Square, Plus, Volume2, Phone, PhoneOff, Radio } from "lucide-react";
import { AudioVisualizer } from "@/components/audio-visualizer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { LiveKitRoom, RoomAudioRenderer, useConnectionState, useRoomContext } from "@livekit/components-react";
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

function LiveCallPanel({ roomName, token, livekitUrl, conversationId, onEnd }: { roomName: string; token: string; livekitUrl: string; conversationId: number; onEnd: () => void }) {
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

function LiveCallSection() {
  const { toast } = useToast();
  const [callState, setCallState] = useState<"idle" | "connecting" | "connected">("idle");
  const [token, setToken] = useState<string | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [livekitUrl, setLivekitUrl] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<number | null>(null);

  const handleStartCall = async () => {
    setCallState("connecting");
    try {
      const { token: jwt, roomName: rn, livekitUrl: lkUrl, conversationId: cId } = await fetchLivekitToken("user");
      setToken(jwt);
      setRoomName(rn);
      setLivekitUrl(lkUrl);
      setConversationId(cId);
      setCallState("connected");
    } catch (err) {
      toast({ title: "Call failed", description: "Could not connect to support.", variant: "destructive" });
      setCallState("idle");
    }
  };

  const handleEnd = () => {
    setToken(null);
    setRoomName(null);
    setLivekitUrl(null);
    setConversationId(null);
    setCallState("idle");
  };

  return (
    <div className="bg-card/40 border border-border/50 rounded-2xl overflow-hidden backdrop-blur-sm p-6">
      <div className="flex items-center gap-2 mb-6">
        <div className="w-8 h-8 rounded-full bg-green-500/10 flex items-center justify-center">
          <Radio className="w-4 h-4 text-green-500" />
        </div>
        <div>
          <h2 className="font-medium text-foreground">Live Voice Call</h2>
          <p className="text-xs text-muted-foreground">Talk directly with Aria, the AI support agent</p>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 py-4">
        {callState === "idle" && (
          <>
            <button
              onClick={handleStartCall}
              data-testid="button-start-call"
              className="w-24 h-24 rounded-full bg-green-600 flex items-center justify-center shadow-[0_0_30px_rgba(34,197,94,0.25)] hover:shadow-[0_0_50px_rgba(34,197,94,0.4)] hover:scale-105 transition-all outline-none"
            >
              <Phone className="w-10 h-10 text-white" />
            </button>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">
              Tap to Call Support
            </p>
          </>
        )}

        {callState === "connecting" && (
          <>
            <div className="w-24 h-24 rounded-full bg-yellow-600/20 border border-yellow-500/40 flex items-center justify-center animate-pulse">
              <Phone className="w-10 h-10 text-yellow-500" />
            </div>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">Connecting…</p>
          </>
        )}

        {callState === "connected" && token && roomName && livekitUrl && conversationId !== null && (
          <LiveCallPanel roomName={roomName} token={token} livekitUrl={livekitUrl} conversationId={conversationId} onEnd={handleEnd} />
        )}
      </div>
    </div>
  );
}

export default function VoiceAgent() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [userTranscript, setUserTranscript] = useState("");

  const { data: conversations, isLoading: loadingConversations } = useListOpenaiConversations();
  const createConversation = useCreateOpenaiConversation();
  const { data: messages = [], isLoading: loadingMessages } = useListOpenaiMessages(
    activeConversationId ?? 0,
    { query: { enabled: !!activeConversationId } }
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const isCreatingConvRef = useRef(false);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, liveTranscript, userTranscript]);

  useEffect(() => {
    if (loadingConversations || !conversations || activeConversationId) return;
    if (conversations.length > 0) {
      setActiveConversationId(conversations[0].id);
      return;
    }
    if (isCreatingConvRef.current) return;
    isCreatingConvRef.current = true;
    createConversation.mutate(
      { data: { title: "Voice Session" } },
      {
        onSuccess: (conv) => {
          setActiveConversationId(conv.id);
          queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        },
        onSettled: () => {
          isCreatingConvRef.current = false;
        },
      }
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, loadingConversations, activeConversationId]);

  const workletPath = import.meta.env.BASE_URL + "audio-playback-worklet.js";

  const { isRecording, isPlaying, startRecording, stopRecording, streamVoiceResponse } =
    useVoiceChat({
      workletPath,
      onTranscript: (_, full) => setLiveTranscript(full),
      onComplete: () => {
        setLiveTranscript("");
        setUserTranscript("");
        if (activeConversationId) {
          queryClient.invalidateQueries({
            queryKey: getListOpenaiMessagesQueryKey(activeConversationId),
          });
        }
      },
      onError: (err) => {
        toast({ title: "Voice error", description: err.message, variant: "destructive" });
        setLiveTranscript("");
        setUserTranscript("");
      },
    });

  const handleToggleRecord = async () => {
    if (!activeConversationId) return;

    if (isRecording) {
      try {
        const blob = await stopRecording();
        if (blob && blob.size > 0) {
          setUserTranscript("Processing...");
          await streamVoiceResponse(
            `/api/openai/conversations/${activeConversationId}/voice-messages`,
            blob
          );
        }
      } catch (err) {
        console.error(err);
        toast({ title: "Recording error", description: "Failed to process recording.", variant: "destructive" });
        setLiveTranscript("");
        setUserTranscript("");
      }
    } else {
      try {
        setLiveTranscript("");
        setUserTranscript("Listening...");
        await startRecording();
      } catch {
        toast({
          title: "Microphone access denied",
          description: "Please allow microphone permissions.",
          variant: "destructive",
        });
        setUserTranscript("");
      }
    }
  };

  const handleNewSession = () => {
    const count = (conversations?.length ?? 0) + 1;
    createConversation.mutate(
      { data: { title: `Voice Session ${count}` } },
      {
        onSuccess: (conv) => {
          setActiveConversationId(conv.id);
          setLiveTranscript("");
          setUserTranscript("");
          queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
        },
      }
    );
  };

  return (
    <div className="flex-1 flex flex-col container max-w-3xl mx-auto px-4 py-8 gap-6">
      <LiveCallSection />

      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2
              className="text-xl font-light tracking-tight text-foreground flex items-center gap-3"
              data-testid="text-session-title"
            >
              Chat Session
              {(isRecording || isPlaying) && (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium uppercase tracking-wider">
                  {isRecording ? "Recording" : "Playing"}
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                </span>
              )}
            </h2>
            <p className="text-muted-foreground text-sm mt-0.5">Or use push-to-talk with the OpenAI voice model</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNewSession}
            data-testid="button-new-session"
            className="gap-2 border-border/50 bg-secondary/50 hover:bg-secondary"
          >
            <Plus className="w-4 h-4" />
            New
          </Button>
        </div>

        <div className="flex flex-col bg-card/40 border border-border/50 rounded-2xl overflow-hidden backdrop-blur-sm">
          <div ref={scrollRef} className="overflow-y-auto p-6 space-y-6 max-h-[35vh]">
            {loadingMessages ? (
              <div className="space-y-4">
                <Skeleton className="h-16 w-3/4 bg-secondary/50 rounded-xl" />
                <Skeleton className="h-16 w-3/4 ml-auto bg-primary/10 rounded-xl" />
              </div>
            ) : messages.length === 0 && !liveTranscript && !userTranscript ? (
              <div className="h-24 flex flex-col items-center justify-center text-muted-foreground opacity-50">
                <Volume2 className="w-8 h-8 mb-2 text-primary/40" />
                <p className="text-sm">Press the microphone to begin.</p>
              </div>
            ) : (
              <>
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    data-testid={`msg-${msg.role}-${msg.id}`}
                    className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[80%] p-4 rounded-2xl ${
                        msg.role === "user"
                          ? "bg-primary/10 text-primary-foreground border border-primary/20 rounded-tr-sm"
                          : "bg-secondary text-secondary-foreground border border-border/50 rounded-tl-sm"
                      }`}
                    >
                      <p className="text-sm leading-relaxed">{msg.content || "..."}</p>
                    </div>
                  </div>
                ))}

                {isRecording && userTranscript && (
                  <div className="flex justify-end">
                    <div className="max-w-[80%] p-4 rounded-2xl bg-primary/5 text-primary/70 border border-primary/10 rounded-tr-sm italic">
                      <p className="text-sm leading-relaxed" data-testid="text-user-transcript">{userTranscript}</p>
                    </div>
                  </div>
                )}

                {liveTranscript && (
                  <div className="flex justify-start">
                    <div className="max-w-[80%] p-4 rounded-2xl bg-secondary/80 text-secondary-foreground border border-primary/30 shadow-[0_0_15px_hsl(var(--primary)/0.1)] rounded-tl-sm">
                      <p className="text-sm leading-relaxed animate-in fade-in duration-300" data-testid="text-ai-transcript">
                        {liveTranscript}
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="p-6 bg-background/50 border-t border-border/50 flex flex-col items-center justify-center gap-4">
            <AudioVisualizer isActive={isRecording} isPlaying={isPlaying} />

            <button
              onClick={handleToggleRecord}
              disabled={loadingConversations || (!isRecording && isPlaying)}
              data-testid="button-mic-toggle"
              className={`group relative w-20 h-20 flex items-center justify-center rounded-full transition-all duration-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed
                ${
                  isRecording
                    ? "bg-destructive shadow-[0_0_40px_hsl(var(--destructive)/0.4)] scale-95"
                    : isPlaying
                    ? "bg-secondary opacity-50 cursor-not-allowed"
                    : "bg-primary shadow-[0_0_30px_hsl(var(--primary)/0.2)] hover:shadow-[0_0_50px_hsl(var(--primary)/0.4)] hover:scale-105"
                }`}
            >
              {isRecording ? (
                <Square className="w-7 h-7 text-white animate-in zoom-in duration-200" fill="currentColor" />
              ) : (
                <Mic className={`w-8 h-8 ${isPlaying ? "text-muted-foreground" : "text-primary-foreground"} transition-colors`} />
              )}
              {isRecording && (
                <span
                  className="absolute inset-0 rounded-full border-2 border-destructive animate-ping opacity-75"
                  style={{ animationDuration: "1.5s" }}
                />
              )}
            </button>

            <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono" data-testid="text-mic-status">
              {isRecording ? "Tap to Stop" : isPlaying ? "AI Speaking" : "Tap to Speak"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
