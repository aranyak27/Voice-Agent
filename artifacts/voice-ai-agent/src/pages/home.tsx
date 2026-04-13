import { useState, useEffect, useRef, useCallback } from "react";
import { useVoiceStream } from "@workspace/integrations-openai-ai-react";
import {
  useListOpenaiConversations,
  useCreateOpenaiConversation,
  useGetOpenaiConversation,
  useListOpenaiMessages,
} from "@workspace/api-client-react";
import { Mic, Square, Loader2, Plus, Volume2 } from "lucide-react";
import { AudioVisualizer } from "@/components/audio-visualizer";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { getListOpenaiMessagesQueryKey, getListOpenaiConversationsQueryKey } from "@workspace/api-client-react";

export default function VoiceAgent() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [activeConversationId, setActiveConversationId] = useState<number | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [userTranscript, setUserTranscript] = useState("");
  
  // Queries
  const { data: conversations, isLoading: loadingConversations } = useListOpenaiConversations();
  const createConversation = useCreateOpenaiConversation();
  const { data: messages = [], isLoading: loadingMessages } = useListOpenaiMessages(activeConversationId || 0, {
    query: { enabled: !!activeConversationId }
  });

  // Scroll ref for chat
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, liveTranscript, userTranscript]);

  // Init default conversation
  useEffect(() => {
    if (!loadingConversations && conversations) {
      if (conversations.length > 0 && !activeConversationId) {
        setActiveConversationId(conversations[0].id);
      } else if (conversations.length === 0 && !activeConversationId) {
        createConversation.mutate({ data: { title: "Voice Session" } }, {
          onSuccess: (conv) => {
            setActiveConversationId(conv.id);
            queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
          }
        });
      }
    }
  }, [conversations, loadingConversations, activeConversationId, createConversation, queryClient]);

  // Voice stream hook
  const workletPath = import.meta.env.BASE_URL + "audio-playback-worklet.js";
  const stream = useVoiceStream({
    workletPath,
    onTranscript: (_, fullText) => {
      setLiveTranscript(fullText);
    },
  });

  const isRecording = stream.isRecording;
  const isPlaying = stream.isPlaying;

  const handleToggleRecord = async () => {
    if (!activeConversationId) return;

    if (isRecording) {
      try {
        const blob = await stream.stopRecording();
        setUserTranscript("Processing...");
        if (blob) {
          await stream.streamVoiceResponse(`/api/openai/conversations/${activeConversationId}/voice-messages`, blob);
          queryClient.invalidateQueries({ queryKey: getListOpenaiMessagesQueryKey(activeConversationId) });
        }
      } catch (err) {
        console.error(err);
        toast({ title: "Recording error", description: "Failed to stop recording.", variant: "destructive" });
      } finally {
        setLiveTranscript("");
        setUserTranscript("");
      }
    } else {
      try {
        setLiveTranscript("");
        setUserTranscript("Listening...");
        await stream.startRecording();
      } catch (err) {
        console.error(err);
        toast({ title: "Microphone access denied", description: "Please allow microphone permissions.", variant: "destructive" });
      }
    }
  };

  const handleNewSession = () => {
    createConversation.mutate({ data: { title: "New Session" } }, {
      onSuccess: (conv) => {
        setActiveConversationId(conv.id);
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
      }
    });
  };

  return (
    <div className="flex-1 flex flex-col container max-w-3xl mx-auto px-4 py-8">
      {/* Header & Controls */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-light tracking-tight text-foreground flex items-center gap-3">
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
        <Button variant="outline" size="sm" onClick={handleNewSession} className="gap-2 border-border/50 bg-secondary/50 hover:bg-secondary">
          <Plus className="w-4 h-4" />
          New Session
        </Button>
      </div>

      {/* Main Interaction Area */}
      <div className="flex-1 flex flex-col bg-card/40 border border-border/50 rounded-2xl overflow-hidden backdrop-blur-sm relative">
        
        {/* Chat History */}
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6">
          {loadingMessages ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-3/4 bg-secondary/50 rounded-xl" />
              <Skeleton className="h-16 w-3/4 ml-auto bg-primary/10 rounded-xl" />
            </div>
          ) : messages.length === 0 && !liveTranscript && !userTranscript ? (
            <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-50">
              <Volume2 className="w-12 h-12 mb-4 text-primary/40" />
              <p>Press the microphone to begin.</p>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] p-4 rounded-2xl ${
                    msg.role === "user" 
                      ? "bg-primary/10 text-primary-foreground border border-primary/20 rounded-tr-sm" 
                      : "bg-secondary text-secondary-foreground border border-border/50 rounded-tl-sm"
                  }`}>
                    <p className="text-sm leading-relaxed">{msg.content || "..."}</p>
                  </div>
                </div>
              ))}
              
              {/* Live User Transcript */}
              {isRecording && (
                 <div className="flex justify-end">
                   <div className="max-w-[80%] p-4 rounded-2xl bg-primary/5 text-primary/70 border border-primary/10 rounded-tr-sm italic">
                     <p className="text-sm leading-relaxed">{userTranscript}</p>
                   </div>
                 </div>
              )}

              {/* Live AI Transcript */}
              {liveTranscript && (
                <div className="flex justify-start">
                  <div className="max-w-[80%] p-4 rounded-2xl bg-secondary/80 text-secondary-foreground border border-primary/30 shadow-[0_0_15px_rgba(var(--primary),0.1)] rounded-tl-sm">
                    <p className="text-sm leading-relaxed animate-in fade-in duration-300">{liveTranscript}</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Control Deck */}
        <div className="p-6 bg-background/50 border-t border-border/50 flex flex-col items-center justify-center gap-6 relative z-10">
          
          <AudioVisualizer isActive={isRecording} isPlaying={isPlaying} />

          <button
            onClick={handleToggleRecord}
            disabled={loadingConversations || isPlaying}
            className={`group relative w-24 h-24 flex items-center justify-center rounded-full transition-all duration-500 outline-none
              ${isRecording 
                ? "bg-destructive shadow-[0_0_40px_hsl(var(--destructive)/0.4)] scale-95" 
                : isPlaying 
                  ? "bg-secondary opacity-50 cursor-not-allowed"
                  : "bg-primary shadow-[0_0_30px_hsl(var(--primary)/0.2)] hover:shadow-[0_0_50px_hsl(var(--primary)/0.4)] hover:scale-105"
              }
            `}
          >
            {isRecording ? (
              <Square className="w-8 h-8 text-white animate-in zoom-in duration-200" fill="currentColor" />
            ) : (
              <Mic className={`w-10 h-10 ${isPlaying ? "text-muted-foreground" : "text-primary-foreground"} transition-colors`} />
            )}
            
            {/* Pulsing ring when active */}
            {isRecording && (
              <span className="absolute inset-0 rounded-full border-2 border-destructive animate-ping opacity-75" style={{ animationDuration: '1.5s' }} />
            )}
          </button>

          <p className="text-xs text-muted-foreground uppercase tracking-widest font-mono">
            {isRecording ? "Tap to Stop" : isPlaying ? "AI Speaking" : "Tap to Speak"}
          </p>
        </div>
      </div>
    </div>
  );
}
