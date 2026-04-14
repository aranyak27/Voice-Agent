import { useState } from "react";
import { useListSupportTickets, useUpdateSupportTicket, useDeleteSupportTicket } from "@workspace/api-client-react";
import { getListSupportTicketsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Ticket, RefreshCw, Trash2, ChevronDown, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { SupportTicket } from "@workspace/api-zod";

const PRIORITY_COLORS: Record<string, string> = {
  high: "text-red-400 bg-red-500/10 border-red-500/20",
  medium: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  low: "text-green-400 bg-green-500/10 border-green-500/20",
};

const STATUS_COLORS: Record<string, string> = {
  open: "text-blue-400 bg-blue-500/10 border-blue-500/20",
  in_progress: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
  resolved: "text-green-400 bg-green-500/10 border-green-500/20",
  closed: "text-muted-foreground bg-secondary border-border/50",
};

function TicketRow({ ticket }: { ticket: SupportTicket }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const updateTicket = useUpdateSupportTicket();
  const deleteTicket = useDeleteSupportTicket();
  const [expanded, setExpanded] = useState(false);

  const handleStatusChange = (status: string) => {
    updateTicket.mutate(
      { id: ticket.id, data: { status } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSupportTicketsQueryKey() });
        },
        onError: () => {
          toast({ title: "Failed to update ticket", variant: "destructive" });
        },
      }
    );
  };

  const handleDelete = () => {
    deleteTicket.mutate(
      { id: ticket.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListSupportTicketsQueryKey() });
          toast({ title: `Ticket #${ticket.id} deleted` });
        },
        onError: () => {
          toast({ title: "Failed to delete ticket", variant: "destructive" });
        },
      }
    );
  };

  const createdAt = new Date(ticket.createdAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className="bg-card/40 border border-border/50 rounded-xl overflow-hidden hover:border-border transition-colors"
      data-testid={`ticket-row-${ticket.id}`}
    >
      <div
        className="p-4 flex items-start gap-4 cursor-pointer select-none"
        onClick={() => setExpanded((e) => !e)}
      >
        <div className="flex-none w-10 h-10 rounded-lg bg-secondary flex items-center justify-center text-muted-foreground font-mono text-sm">
          #{ticket.id}
        </div>

        <div className="flex-1 min-w-0">
          <p className="font-medium text-foreground truncate">{ticket.title}</p>
          <p className="text-xs text-muted-foreground mt-0.5">{createdAt}</p>
        </div>

        <div className="flex-none flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
              PRIORITY_COLORS[ticket.priority] ?? "text-muted-foreground bg-secondary border-border/50"
            }`}
          >
            {ticket.priority}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
              STATUS_COLORS[ticket.status] ?? "text-muted-foreground bg-secondary border-border/50"
            }`}
          >
            {ticket.status.replace("_", " ")}
          </span>
          <ChevronDown
            className={`w-4 h-4 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {expanded && (
        <div className="px-4 pb-4 border-t border-border/50 pt-4 space-y-4">
          {ticket.description && (
            <p className="text-sm text-muted-foreground leading-relaxed">{ticket.description}</p>
          )}

          {ticket.conversationId && (
            <div className="flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Linked to conversation</span>
              <a
                href={`${import.meta.env.BASE_URL}history?conversationId=${ticket.conversationId}`.replace(/\/+/g, "/").replace("/?", "?")}
                className="text-xs text-primary hover:underline font-medium"
              >
                #{ticket.conversationId} →
              </a>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">Move to:</span>
            {(["open", "in_progress", "resolved", "closed"] as const).map((s) => (
              <button
                key={s}
                disabled={ticket.status === s}
                onClick={() => handleStatusChange(s)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all disabled:opacity-40 disabled:cursor-not-allowed
                  ${STATUS_COLORS[s] ?? "text-muted-foreground bg-secondary border-border/50"}
                  enabled:hover:opacity-80`}
              >
                {s.replace("_", " ")}
              </button>
            ))}

            <button
              onClick={handleDelete}
              disabled={deleteTicket.isPending}
              className="ml-auto flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-destructive border border-destructive/20 bg-destructive/5 hover:bg-destructive/10 transition-colors disabled:opacity-40"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TicketsPage() {
  const queryClient = useQueryClient();
  const { data: tickets, isLoading, isError } = useListSupportTickets();
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const filtered =
    filterStatus === "all"
      ? tickets ?? []
      : (tickets ?? []).filter((t) => t.status === filterStatus);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getListSupportTicketsQueryKey() });
  };

  const open = tickets?.filter((t) => t.status === "open").length ?? 0;
  const inProgress = tickets?.filter((t) => t.status === "in_progress").length ?? 0;
  const resolved = tickets?.filter((t) => t.status === "resolved" || t.status === "closed").length ?? 0;

  return (
    <div className="flex-1 flex flex-col container max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Ticket className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-light tracking-tight text-foreground">Support Tickets</h1>
            <p className="text-sm text-muted-foreground">
              {tickets?.length ?? 0} total · {open} open · {inProgress} in progress · {resolved} resolved
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          className="gap-2 border-border/50 bg-secondary/50 hover:bg-secondary"
          data-testid="button-refresh-tickets"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      <div className="flex items-center gap-2 mb-6 flex-wrap">
        {(["all", "open", "in_progress", "resolved", "closed"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              filterStatus === s
                ? "bg-primary/10 border-primary/30 text-primary"
                : "bg-secondary/50 border-border/50 text-muted-foreground hover:text-foreground hover:bg-secondary"
            }`}
          >
            {s === "all" ? "All" : s.replace("_", " ")}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl bg-secondary/50" />
          ))}
        </div>
      )}

      {isError && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground opacity-60">
          <p>Failed to load tickets.</p>
          <Button variant="ghost" size="sm" onClick={handleRefresh} className="mt-2">
            Try again
          </Button>
        </div>
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground opacity-50">
          <Ticket className="w-12 h-12 mb-4 text-primary/30" />
          <p className="text-sm">
            {filterStatus === "all" ? "No tickets yet. Aria will create them automatically." : `No ${filterStatus.replace("_", " ")} tickets.`}
          </p>
        </div>
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="space-y-3">
          {filtered.map((ticket) => (
            <TicketRow key={ticket.id} ticket={ticket} />
          ))}
        </div>
      )}
    </div>
  );
}
