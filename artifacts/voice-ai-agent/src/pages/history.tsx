import { useListOpenaiConversations, useDeleteOpenaiConversation, getListOpenaiConversationsQueryKey } from "@workspace/api-client-react";
import { Link, useSearch } from "wouter";
import { format } from "date-fns";
import { Trash2, MessageSquare, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useRef } from "react";

const STATUS_BADGE: Record<string, string> = {
  open: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  resolved: "text-green-400 bg-green-500/10 border-green-500/20",
  escalated: "text-orange-400 bg-orange-500/10 border-orange-500/20",
  closed: "text-muted-foreground bg-secondary border-border/50",
};

export default function ConversationHistory() {
  const { data: conversations, isLoading } = useListOpenaiConversations();
  const deleteConversation = useDeleteOpenaiConversation();
  const queryClient = useQueryClient();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const highlightId = params.get("conversationId") ? Number(params.get("conversationId")) : null;
  const highlightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (highlightRef.current) {
      highlightRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [conversations]);

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    deleteConversation.mutate({ id }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListOpenaiConversationsQueryKey() });
      }
    });
  };

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <div className="mb-10">
        <h1 className="text-3xl font-light tracking-tight text-foreground mb-2">Session History</h1>
        <p className="text-muted-foreground">Review past conversations and support transcripts.</p>
      </div>

      <div className="space-y-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="p-6 rounded-2xl bg-card border border-border/50 flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-5 w-48 bg-secondary" />
                <Skeleton className="h-4 w-32 bg-secondary/50" />
              </div>
            </div>
          ))
        ) : conversations?.length === 0 ? (
          <div className="p-12 text-center border border-border/50 border-dashed rounded-2xl bg-card/30">
            <Mic className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-medium text-foreground mb-2">No history yet</h3>
            <p className="text-muted-foreground mb-6">Start a new voice session to record transcripts here.</p>
            <Link href="/" className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground shadow hover:bg-primary/90 h-9 px-4 py-2">
              Start Session
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {conversations?.map((conv) => {
              const isHighlighted = conv.id === highlightId;
              return (
                <div
                  key={conv.id}
                  ref={isHighlighted ? highlightRef : undefined}
                  className={`group p-5 rounded-2xl border transition-all duration-300 flex items-center justify-between ${
                    isHighlighted
                      ? "bg-primary/5 border-primary/40 ring-1 ring-primary/30"
                      : "bg-card/40 border-border/50 hover:bg-card hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center group-hover:bg-primary/10 group-hover:text-primary transition-colors flex-none">
                      <MessageSquare className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className={`font-medium truncate ${isHighlighted ? "text-primary" : "text-foreground group-hover:text-primary"} transition-colors`}>
                          {conv.title || "Voice Session"}
                        </h3>
                        {conv.status && conv.status !== "open" && (
                          <span className={`flex-none px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[conv.status] ?? "text-muted-foreground bg-secondary border-border/50"}`}>
                            {conv.status}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {format(new Date(conv.createdAt), "MMM d, yyyy 'at' h:mm a")}
                      </p>
                      {conv.summary && (
                        <p className="text-xs text-muted-foreground/70 mt-1 truncate">{conv.summary}</p>
                      )}
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-all flex-none"
                    onClick={(e) => handleDelete(conv.id, e)}
                    disabled={deleteConversation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
