import { useState, useEffect, useRef } from "react";
import { useVoiceChat } from "@/hooks/useVoiceChat";
import {
  useListOpenaiConversations,
  useCreateOpenaiConversation,
  useListOpenaiMessages,
  getListOpenaiConversationsQueryKey,
  getListOpenaiMessagesQueryKey,
} from "@workspace/api-client-react";
import { Mic, Square, Plus, Volume2 } from "lucide-react";
import { AudioVisualizer } from "@/components/audio-visualizer";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";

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
    <div className="flex-1 flex flex-col container max-w-3xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1
            className="text-3xl font-light tracking-tight text-foreground flex items-center gap-3"
            data-testid="text-session-title"
          >
            Active Session
            {(isRecording || isPlaying) && (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium uppercase tracking-wider">
                {isRecording ? "Recording" : "Playing"}
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              </span>
            )}
          </h1>
          <p className="text-muted-foreground mt-1">Speak naturally. The system is listening.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleNewSession}
          data-testid="button-new-session"
          className="gap-2 border-border/50 bg-secondary/50 hover:bg-secondary"
        >
          <Plus className="w-4 h-4" />
          New Session
        </Button>
      </div>

      <div className="flex-1 flex flex-col bg-card/40 border border-border/50 rounded-2xl overflow-hidden backdrop-blur-sm">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 min-h-0 max-h-[50vh]">
          {loadingMessages ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-3/4 bg-secondary/50 rounded-xl" />
              <Skeleton className="h-16 w-3/4 ml-auto bg-primary/10 rounded-xl" />
            </div>
          ) : messages.length === 0 && !liveTranscript && !userTranscript ? (
            <div className="h-32 flex flex-col items-center justify-center text-muted-foreground opacity-50">
              <Volume2 className="w-12 h-12 mb-4 text-primary/40" />
              <p>Press the microphone to begin.</p>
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

        <div className="p-6 bg-background/50 border-t border-border/50 flex flex-col items-center justify-center gap-6">
          <AudioVisualizer isActive={isRecording} isPlaying={isPlaying} />

          <button
            onClick={handleToggleRecord}
            disabled={loadingConversations || (!isRecording && isPlaying)}
            data-testid="button-mic-toggle"
            className={`group relative w-24 h-24 flex items-center justify-center rounded-full transition-all duration-500 outline-none disabled:opacity-50 disabled:cursor-not-allowed
              ${
                isRecording
                  ? "bg-destructive shadow-[0_0_40px_hsl(var(--destructive)/0.4)] scale-95"
                  : isPlaying
                  ? "bg-secondary opacity-50 cursor-not-allowed"
                  : "bg-primary shadow-[0_0_30px_hsl(var(--primary)/0.2)] hover:shadow-[0_0_50px_hsl(var(--primary)/0.4)] hover:scale-105"
              }`}
          >
            {isRecording ? (
              <Square className="w-8 h-8 text-white animate-in zoom-in duration-200" fill="currentColor" />
            ) : (
              <Mic className={`w-10 h-10 ${isPlaying ? "text-muted-foreground" : "text-primary-foreground"} transition-colors`} />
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
  );
}
