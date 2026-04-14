import { useState } from "react";
import { Link2, Copy, CheckCheck, ExternalLink, RefreshCw, Webhook } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useListSupportTickets } from "@workspace/api-client-react";

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

function getApiBase() {
  const url = new URL(window.location.href);
  return `${url.protocol}//${url.host}${BASE}/api`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="ml-2 text-muted-foreground hover:text-primary transition-colors flex-none">
      {copied ? <CheckCheck className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

function CodeBlock({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 bg-background/60 border border-border/50 rounded-lg px-4 py-3 font-mono text-sm break-all">
      <span className="flex-1 text-primary/90">{text}</span>
      <CopyButton text={text} />
    </div>
  );
}

export default function IntegrationsPage() {
  const { toast } = useToast();
  const apiBase = getApiBase();
  const ticketsFeedUrl = `${apiBase}/support/webhook/tickets`;
  const statusCallbackTemplate = `${apiBase}/support/webhook/tickets/{id}/status`;

  const { data: tickets, isLoading, refetch, isFetching } = useListSupportTickets();

  const handleTestFeed = async () => {
    try {
      const r = await fetch(ticketsFeedUrl);
      const data = await r.json();
      toast({
        title: `Feed working — ${Array.isArray(data) ? data.length : 0} tickets`,
        description: "The Agent Console can fetch this URL to see all tickets.",
      });
    } catch {
      toast({ title: "Feed error", description: "Could not reach the ticket feed.", variant: "destructive" });
    }
  };

  const agentConsoleSnippet = `// In your Agent Console frontend
const TICKET_FEED = "${ticketsFeedUrl}";

// Fetch all voice agent tickets
const res = await fetch(TICKET_FEED);
const tickets = await res.json();

// Update a ticket status back
await fetch(\`${apiBase}/support/webhook/tickets/\${ticket.id}/status\`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ status: "resolved", note: "Resolved by agent" }),
});`;

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
            <Webhook className="w-5 h-5 text-primary" />
          </div>
          <h1 className="text-3xl font-light tracking-tight text-foreground">Integrations</h1>
        </div>
        <p className="text-muted-foreground">Connect the Agent Console to see and resolve tickets from this voice agent.</p>
      </div>

      <div className="space-y-8">

        {/* Status */}
        <div className="p-6 rounded-2xl bg-card/40 border border-border/50">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
              <h2 className="font-medium text-foreground">Agent Console</h2>
              <a href="https://Agent-console-headout.replit.app" target="_blank" rel="noopener noreferrer"
                className="text-xs text-primary hover:underline flex items-center gap-1">
                agent-console-headout.replit.app <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <span className="text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-2 py-0.5 rounded-full">Connected</span>
          </div>
          <p className="text-sm text-muted-foreground">
            The Agent Console can poll the ticket feed below to display incoming voice agent cases. When an agent resolves a case there, it calls the callback URL to update the ticket status here.
          </p>
        </div>

        {/* Ticket Feed URL */}
        <div className="p-6 rounded-2xl bg-card/40 border border-border/50 space-y-4">
          <div>
            <h2 className="font-medium text-foreground mb-1">Ticket Feed URL</h2>
            <p className="text-sm text-muted-foreground mb-3">
              Add this URL to the Agent Console. It returns all tickets in JSON with a <code className="text-primary bg-primary/10 px-1 rounded">callbackUrl</code> field for each ticket.
            </p>
            <CodeBlock text={ticketsFeedUrl} />
          </div>
          <Button variant="outline" size="sm" onClick={handleTestFeed} className="gap-2 border-border/50">
            <RefreshCw className="w-3.5 h-3.5" /> Test Feed
          </Button>
        </div>

        {/* Status Callback */}
        <div className="p-6 rounded-2xl bg-card/40 border border-border/50 space-y-4">
          <div>
            <h2 className="font-medium text-foreground mb-1">Status Update Callback</h2>
            <p className="text-sm text-muted-foreground mb-3">
              The Agent Console calls this endpoint to mark a ticket as resolved or update its status. The <code className="text-primary bg-primary/10 px-1 rounded">{"{id}"}</code> is included in each ticket from the feed above.
            </p>
            <CodeBlock text={statusCallbackTemplate} />
          </div>
          <div className="bg-background/40 border border-border/50 rounded-xl p-4 text-sm">
            <p className="text-muted-foreground font-mono text-xs mb-2">POST body (JSON):</p>
            <pre className="text-primary/80 text-xs font-mono whitespace-pre-wrap">{`{
  "status": "open" | "in_progress" | "resolved" | "closed",
  "note": "Optional resolution note"
}`}</pre>
          </div>
        </div>

        {/* Code Snippet */}
        <div className="p-6 rounded-2xl bg-card/40 border border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-foreground">Agent Console Code Snippet</h2>
            <CopyButton text={agentConsoleSnippet} />
          </div>
          <p className="text-sm text-muted-foreground">Paste this into your Agent Console project to connect it.</p>
          <pre className="bg-background/60 border border-border/50 rounded-xl p-4 text-xs font-mono text-primary/80 overflow-x-auto whitespace-pre-wrap">
            {agentConsoleSnippet}
          </pre>
        </div>

        {/* Live Ticket Preview */}
        <div className="p-6 rounded-2xl bg-card/40 border border-border/50 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-foreground">Live Ticket Preview</h2>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching} className="gap-2 border-border/50">
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Refresh
            </Button>
          </div>
          {isLoading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : !tickets?.length ? (
            <p className="text-sm text-muted-foreground">No tickets yet. Start a voice call and report an issue.</p>
          ) : (
            <div className="space-y-3">
              {tickets.slice(0, 5).map((t: any) => (
                <div key={t.id} className="flex items-center justify-between px-4 py-3 bg-background/40 border border-border/50 rounded-xl">
                  <div>
                    <p className="text-sm font-medium text-foreground">#{t.id} — {t.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{t.priority} priority · {t.status}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <CodeBlock text={`${apiBase}/support/webhook/tickets/${t.id}/status`} />
                  </div>
                </div>
              ))}
              {(tickets?.length ?? 0) > 5 && (
                <p className="text-xs text-muted-foreground text-center">
                  + {tickets.length - 5} more — <Link2 className="inline w-3 h-3" /> <a href={ticketsFeedUrl} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">see full feed</a>
                </p>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
