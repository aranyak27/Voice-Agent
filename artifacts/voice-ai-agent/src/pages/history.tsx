import { useListOpenaiConversations, useDeleteOpenaiConversation, getListOpenaiConversationsQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { format } from "date-fns";
import { Trash2, MessageSquare, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";

export default function ConversationHistory() {
  const { data: conversations, isLoading } = useListOpenaiConversations();
  const deleteConversation = useDeleteOpenaiConversation();
  const queryClient = useQueryClient();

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
        <p className="text-muted-foreground">Review past transcripts and interactions.</p>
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
            {conversations?.map((conv) => (
              <Link key={conv.id} href="/" className="group block">
                <div className="p-5 rounded-2xl bg-card/40 border border-border/50 hover:bg-card hover:border-primary/30 transition-all duration-300 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                      <MessageSquare className="w-5 h-5 text-muted-foreground group-hover:text-primary" />
                    </div>
                    <div>
                      <h3 className="font-medium text-foreground group-hover:text-primary transition-colors">
                        {conv.title || "Voice Session"}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {format(new Date(conv.createdAt), "MMM d, yyyy 'at' h:mm a")}
                      </p>
                    </div>
                  </div>
                  
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-all"
                    onClick={(e) => handleDelete(conv.id, e)}
                    disabled={deleteConversation.isPending}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
