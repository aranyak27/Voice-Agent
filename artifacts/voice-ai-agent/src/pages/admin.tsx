import { useState, useEffect } from "react";
import { useGetSupportConfig, useUpdateSupportConfig } from "@workspace/api-client-react";
import { Settings, Save, RefreshCw, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function AdminPage() {
  const { toast } = useToast();
  const { data, isLoading, isError, refetch } = useGetSupportConfig();
  const updateConfig = useUpdateSupportConfig();

  const [configText, setConfigText] = useState("");
  const [kbText, setKbText] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (data) {
      setConfigText(data.config ?? "");
      setKbText(data.knowledgeBase ?? "");
      setDirty(false);
    }
  }, [data]);

  const handleSave = () => {
    updateConfig.mutate(
      { data: { config: configText, knowledgeBase: kbText } },
      {
        onSuccess: () => {
          toast({ title: "Configuration saved", description: "The agent will use the updated config on next start." });
          setDirty(false);
        },
        onError: () => {
          toast({ title: "Failed to save", description: "Check server logs.", variant: "destructive" });
        },
      }
    );
  };

  const handleReset = () => {
    if (data) {
      setConfigText(data.config ?? "");
      setKbText(data.knowledgeBase ?? "");
      setDirty(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col container max-w-4xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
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
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="gap-2 text-muted-foreground"
            >
              <RefreshCw className="w-4 h-4" />
              Reset
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleSave}
            disabled={!dirty || updateConfig.isPending}
            className="gap-2"
            data-testid="button-save-config"
          >
            <Save className="w-4 h-4" />
            {updateConfig.isPending ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>

      {dirty && (
        <div className="flex items-center gap-2 p-3 mb-6 rounded-xl bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-sm">
          <AlertCircle className="w-4 h-4 flex-none" />
          You have unsaved changes. The agent will use the new config on next restart.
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
          <Button variant="ghost" size="sm" onClick={() => refetch()} className="mt-2">
            Try again
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <Tabs defaultValue="config" className="flex-1 flex flex-col">
          <TabsList className="mb-4 bg-secondary/50 border border-border/50 w-fit">
            <TabsTrigger value="config" className="data-[state=active]:bg-background">
              Agent Config
            </TabsTrigger>
            <TabsTrigger value="kb" className="data-[state=active]:bg-background">
              Knowledge Base
            </TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="flex-1 flex flex-col mt-0">
            <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <span className="font-mono bg-secondary px-1.5 py-0.5 rounded">config/agent_config.yaml</span>
              <span>— YAML format. Controls agent name, persona, tone, and escalation rules.</span>
            </div>
            <textarea
              value={configText}
              onChange={(e) => {
                setConfigText(e.target.value);
                setDirty(true);
              }}
              data-testid="textarea-agent-config"
              spellCheck={false}
              className="flex-1 min-h-[500px] w-full rounded-xl border border-border/50 bg-card/40 p-4 font-mono text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 resize-none"
            />
          </TabsContent>

          <TabsContent value="kb" className="flex-1 flex flex-col mt-0">
            <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
              <span className="font-mono bg-secondary px-1.5 py-0.5 rounded">config/knowledge_base.md</span>
              <span>— Markdown format. FAQs, policies, and product information the agent uses to answer questions.</span>
            </div>
            <textarea
              value={kbText}
              onChange={(e) => {
                setKbText(e.target.value);
                setDirty(true);
              }}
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
