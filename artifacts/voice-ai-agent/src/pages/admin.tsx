import { useState, useEffect } from "react";
import { useGetSupportConfig, useUpdateSupportConfig } from "@workspace/api-client-react";
import { Settings, Save, RefreshCw, AlertCircle, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import yaml from "js-yaml";

interface AgentConfig {
  company: {
    name: string;
    tagline: string;
    website: string;
  };
  agent: {
    name: string;
    persona: string;
    tone: string;
    greeting: string;
    farewell: string;
  };
  support: {
    max_turns_before_escalation: number;
    escalation_triggers: string[];
    ticket_triggers: string[];
  };
}

const DEFAULT_CONFIG: AgentConfig = {
  company: { name: "", tagline: "", website: "" },
  agent: { name: "Aria", persona: "", tone: "warm and professional", greeting: "", farewell: "" },
  support: { max_turns_before_escalation: 6, escalation_triggers: [], ticket_triggers: [] },
};

function TagEditor({ label, tags, onChange }: { label: string; tags: string[]; onChange: (t: string[]) => void }) {
  const [input, setInput] = useState("");

  const add = () => {
    const v = input.trim();
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setInput("");
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      <div className="flex flex-wrap gap-2 min-h-[36px] p-2 rounded-lg border border-border/50 bg-card/30">
        {tags.map((t) => (
          <span key={t} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-xs font-medium text-secondary-foreground">
            {t}
            <button onClick={() => onChange(tags.filter((x) => x !== t))} className="hover:text-destructive transition-colors outline-none">
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          placeholder="Type and press Enter…"
          className="flex-1 min-w-[120px] bg-transparent text-xs outline-none text-foreground placeholder:text-muted-foreground/50"
        />
        {input.trim() && (
          <button onClick={add} className="text-primary hover:text-primary/80 outline-none">
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, multiline = false, placeholder = "" }: {
  label: string; value: string; onChange: (v: string) => void; multiline?: boolean; placeholder?: string;
}) {
  const base = "w-full rounded-lg border border-border/50 bg-card/30 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/50";
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-muted-foreground">{label}</label>
      {multiline ? (
        <textarea rows={4} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${base} resize-none`} />
      ) : (
        <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={base} />
      )}
    </div>
  );
}

export default function AdminPage() {
  const { toast } = useToast();
  const { data, isLoading, isError, refetch } = useGetSupportConfig();
  const updateConfig = useUpdateSupportConfig();

  const [cfg, setCfg] = useState<AgentConfig>(DEFAULT_CONFIG);
  const [kbText, setKbText] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!data) return;
    try {
      const parsed = yaml.load(data.config ?? "") as AgentConfig | undefined;
      if (parsed && typeof parsed === "object") {
        setCfg({
          company: { ...DEFAULT_CONFIG.company, ...parsed.company },
          agent: { ...DEFAULT_CONFIG.agent, ...parsed.agent },
          support: {
            ...DEFAULT_CONFIG.support,
            ...parsed.support,
            escalation_triggers: parsed.support?.escalation_triggers ?? [],
            ticket_triggers: parsed.support?.ticket_triggers ?? [],
          },
        });
      }
    } catch {
      // ignore parse errors
    }
    setKbText(data.knowledgeBase ?? "");
    setDirty(false);
  }, [data]);

  const patch = (path: string[], value: unknown) => {
    setCfg((prev) => {
      const next = structuredClone(prev);
      let obj: Record<string, unknown> = next as unknown as Record<string, unknown>;
      for (let i = 0; i < path.length - 1; i++) obj = obj[path[i]] as Record<string, unknown>;
      obj[path[path.length - 1]] = value;
      return next;
    });
    setDirty(true);
  };

  const handleSave = () => {
    const configYaml = yaml.dump(cfg, { lineWidth: 100, quotingType: '"' });
    updateConfig.mutate(
      { data: { config: configYaml, knowledgeBase: kbText } },
      {
        onSuccess: () => {
          toast({ title: "Configuration saved", description: "The agent will use the updated config on next restart." });
          setDirty(false);
        },
        onError: () => {
          toast({ title: "Failed to save", variant: "destructive" });
        },
      }
    );
  };

  const handleReset = () => {
    if (data) {
      try {
        const parsed = yaml.load(data.config ?? "") as AgentConfig | undefined;
        if (parsed && typeof parsed === "object") setCfg({ ...DEFAULT_CONFIG, ...parsed });
      } catch {}
      setKbText(data.knowledgeBase ?? "");
      setDirty(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col container max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Settings className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-light tracking-tight text-foreground">Admin Configuration</h1>
            <p className="text-sm text-muted-foreground">Customize the agent persona, knowledge base, and support rules</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <Button variant="ghost" size="sm" onClick={handleReset} className="gap-2 text-muted-foreground">
              <RefreshCw className="w-4 h-4" /> Reset
            </Button>
          )}
          <Button size="sm" onClick={handleSave} disabled={!dirty || updateConfig.isPending} className="gap-2" data-testid="button-save-config">
            <Save className="w-4 h-4" />
            {updateConfig.isPending ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>

      {dirty && (
        <div className="flex items-center gap-2 p-3 mb-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-none" />
          Unsaved changes — the agent uses the new config on next restart.
        </div>
      )}

      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-10 w-64 rounded-lg bg-secondary/50" />
          <Skeleton className="h-96 rounded-xl bg-secondary/50" />
        </div>
      )}

      {isError && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground opacity-60">
          <p>Failed to load configuration.</p>
          <Button variant="ghost" size="sm" onClick={() => refetch()} className="mt-2">Try again</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <Tabs defaultValue="company" className="flex-1 flex flex-col">
          <TabsList className="mb-4 bg-secondary/50 border border-border/50 w-fit flex-wrap h-auto gap-1 p-1">
            <TabsTrigger value="company" className="data-[state=active]:bg-background text-xs">Company</TabsTrigger>
            <TabsTrigger value="agent" className="data-[state=active]:bg-background text-xs">Agent Persona</TabsTrigger>
            <TabsTrigger value="support" className="data-[state=active]:bg-background text-xs">Support Rules</TabsTrigger>
            <TabsTrigger value="kb" className="data-[state=active]:bg-background text-xs">Knowledge Base</TabsTrigger>
          </TabsList>

          <TabsContent value="company" className="mt-0">
            <div className="bg-card/40 border border-border/50 rounded-xl p-6 space-y-4">
              <p className="text-xs text-muted-foreground mb-2">The agent uses your company name and details in conversations.</p>
              <Field label="Company Name" value={cfg.company.name} onChange={(v) => patch(["company", "name"], v)} placeholder="Acme Corp" />
              <Field label="Tagline" value={cfg.company.tagline} onChange={(v) => patch(["company", "tagline"], v)} placeholder="Delightful products, exceptional support" />
              <Field label="Website URL" value={cfg.company.website} onChange={(v) => patch(["company", "website"], v)} placeholder="https://acmecorp.com" />
            </div>
          </TabsContent>

          <TabsContent value="agent" className="mt-0">
            <div className="bg-card/40 border border-border/50 rounded-xl p-6 space-y-4">
              <p className="text-xs text-muted-foreground mb-2">Define your AI agent's identity, personality, and how it greets and says goodbye.</p>
              <Field label="Agent Name" value={cfg.agent.name} onChange={(v) => patch(["agent", "name"], v)} placeholder="Aria" />
              <Field label="Persona" value={cfg.agent.persona} onChange={(v) => patch(["agent", "persona"], v)} multiline placeholder="You are a friendly and professional customer support specialist..." />
              <Field label="Tone" value={cfg.agent.tone} onChange={(v) => patch(["agent", "tone"], v)} placeholder="warm, professional, and concise" />
              <Field label="Greeting" value={cfg.agent.greeting} onChange={(v) => patch(["agent", "greeting"], v)} placeholder="Hi there! How can I help you today?" />
              <Field label="Farewell" value={cfg.agent.farewell} onChange={(v) => patch(["agent", "farewell"], v)} placeholder="Thank you for contacting us. Have a great day!" />
            </div>
          </TabsContent>

          <TabsContent value="support" className="mt-0">
            <div className="bg-card/40 border border-border/50 rounded-xl p-6 space-y-6">
              <p className="text-xs text-muted-foreground">Configure escalation logic, auto-ticket triggers, and turn limits.</p>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-muted-foreground">Max turns before escalation</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={cfg.support.max_turns_before_escalation}
                  onChange={(e) => patch(["support", "max_turns_before_escalation"], Number(e.target.value))}
                  className="w-24 rounded-lg border border-border/50 bg-card/30 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
                <p className="text-xs text-muted-foreground/60">Number of customer turns after which Aria proactively offers to escalate.</p>
              </div>

              <TagEditor
                label="Escalation trigger phrases"
                tags={cfg.support.escalation_triggers}
                onChange={(t) => { patch(["support", "escalation_triggers"], t); }}
              />
              <p className="text-xs text-muted-foreground/60 -mt-4">When a customer says any of these phrases, the agent immediately offers to escalate to a human.</p>

              <TagEditor
                label="Auto-ticket trigger keywords"
                tags={cfg.support.ticket_triggers}
                onChange={(t) => { patch(["support", "ticket_triggers"], t); }}
              />
              <p className="text-xs text-muted-foreground/60 -mt-4">When these keywords appear in the conversation, the agent proactively suggests creating a ticket.</p>
            </div>
          </TabsContent>

          <TabsContent value="kb" className="flex-1 flex flex-col mt-0">
            <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <span className="font-mono bg-secondary px-1.5 py-0.5 rounded">config/knowledge_base.md</span>
              <span>— Markdown. FAQs, policies, and SLA info the agent uses to answer questions.</span>
            </div>
            <textarea
              value={kbText}
              onChange={(e) => { setKbText(e.target.value); setDirty(true); }}
              data-testid="textarea-knowledge-base"
              spellCheck={false}
              className="flex-1 min-h-[500px] w-full rounded-xl border border-border/50 bg-card/40 p-4 font-mono text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
            />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
