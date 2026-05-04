import { motion } from "framer-motion";
import { Lock, GitBranch, Rocket, Terminal, Plug } from "lucide-react";
import { ConversationalInterface } from "@/components/dashboard/ConversationalInterface";
import { ChatPipelineGraph } from "@/components/ChatPipelineGraph";
import { LivePipeline } from "@/components/LivePipeline";
import { WorkflowChat } from "@/components/WorkflowChat";
import { WebTerminal } from "@/components/WebTerminal";
import { SecretsDragDrop } from "@/components/SecretsDragDrop";
import { IntegrationsSidebar } from "@/components/chat/IntegrationsSidebar";
import { ChatSidebar } from "@/components/ChatSidebar";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState, useCallback, useMemo } from "react";

interface ChatMessage {
  role: string;
  content: string;
  timestamp?: Date;
}

export default function Chat() {
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [activePipelineId, setActivePipelineId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [rightPanelTab, setRightPanelTab] = useState<string>("pipeline");
  const [leftPanelTab, setLeftPanelTab] = useState<string>("chat");
  const [projectId, setProjectId] = useState<string>('default-project');
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [secretRefreshKey, setSecretRefreshKey] = useState(0);

  const localSecretNames = useMemo(() => {
    try {
      const raw = localStorage.getItem('callistoSecrets');
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return Object.keys(parsed || {}).sort((a, b) => a.localeCompare(b));
    } catch {
      return [];
    }
  }, [secretRefreshKey]);

  const handleBuildTriggered = (taskId: string) => {
    setActiveTaskId(taskId);
  };

  const handleWorkflowStarted = (pipelineId: string) => {
    setActivePipelineId(pipelineId);
    setRightPanelTab("pipeline");
  };

  const handleMessagesUpdate = useCallback((messages: ChatMessage[]) => {
    setChatMessages(messages);
  }, []);

  const handleSessionCreated = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
  }, []);

  const refreshSecretsList = useCallback(() => {
    setSecretRefreshKey((key) => key + 1);
  }, []);

  const handleSelectChat = (sessionId: string) => {
    setActiveSessionId(sessionId);
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setProjectId('default-project');
  };

  return (
    <div className="h-full min-h-0 bg-[radial-gradient(circle_at_top_left,rgba(14,165,233,0.10),transparent_40%),radial-gradient(circle_at_bottom_right,rgba(16,185,129,0.12),transparent_48%)]">
      <div className="p-3 lg:p-4 h-full min-h-0 flex flex-col xl:flex-row gap-4">
        {/* Chat Sidebar */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4 }}
          className="w-full xl:w-64 min-h-0 shrink-0"
        >
          <Card className="h-full shadow-xl border border-border/70 overflow-hidden flex flex-col">
            <ChatSidebar
              currentSessionId={activeSessionId || undefined}
              onSelectChat={handleSelectChat}
              onNewChat={handleNewChat}
            />
          </Card>
        </motion.div>

        {/* Main Chat Panel */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="flex-1 min-w-0 min-h-0"
        >
          <Card className="h-full min-h-0 shadow-xl border border-border/70 overflow-hidden">
            {/* Replace the current Tabs section with this structure */}
            <Tabs value={leftPanelTab} onValueChange={setLeftPanelTab} className="h-full min-h-0 flex flex-col">
              <CardHeader className="pb-2 border-b border-border/70">
                <div className="flex items-center gap-2 mb-2">
                  <Label className="text-xs text-muted-foreground whitespace-nowrap">Project ID</Label>
                  <Input
                    className="h-6 text-xs"
                    placeholder="e.g. my-project"
                    value={projectId}
                    onChange={(e) => { setProjectId(e.target.value); setActiveSessionId(null); }}
                  />
                </div>
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="chat" className="text-xs">
                    <Terminal className="h-3 w-3 mr-1" />
                    Agent Chat
                  </TabsTrigger>
                  <TabsTrigger value="workflow" className="text-xs">
                    <Rocket className="h-3 w-3 mr-1" />
                    Workflow
                  </TabsTrigger>
                </TabsList>
              </CardHeader>

              {/* FIX: Set TabsContent to flex-1 and min-h-0. Remove the nested 'border rounded-xl' div */}
              <TabsContent value="chat" className="flex-1 min-h-0 mt-0 data-[state=inactive]:hidden">
                <ConversationalInterface
                  onBuildTriggered={handleBuildTriggered}
                  onMessagesUpdate={handleMessagesUpdate}
                  projectId={projectId}
                  sessionId={activeSessionId || undefined}
                  onSessionCreated={handleSessionCreated}
                  onPipelineStarted={handleWorkflowStarted}
                />
              </TabsContent>

              <TabsContent value="workflow" className="flex-1 min-h-0 mt-0 data-[state=inactive]:hidden">
                <WorkflowChat
                  onWorkflowStarted={handleWorkflowStarted}
                  projectId={projectId}
                />
              </TabsContent>
            </Tabs>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full xl:w-[26rem] flex-shrink-0 h-[40vh] xl:h-auto"
        >
          <Card className="h-full min-h-0 flex flex-col border border-border/70">
            <Tabs value={rightPanelTab} onValueChange={setRightPanelTab} className="h-full min-h-0 flex flex-col">
              <CardHeader className="pb-2">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="pipeline" className="text-xs">
                    <GitBranch className="h-3 w-3 mr-1" />
                    Pipeline
                  </TabsTrigger>
                  <TabsTrigger value="live" className="text-xs">
                    <Rocket className="h-3 w-3 mr-1" />
                    Live
                  </TabsTrigger>
                  <TabsTrigger value="integrations" className="text-xs">
                    <Plug className="h-3 w-3 mr-1" />
                    Integrations
                  </TabsTrigger>
                  <TabsTrigger value="terminal" className="text-xs">
                    <Terminal className="h-3 w-3 mr-1" />
                    Terminal
                  </TabsTrigger>
                  <TabsTrigger value="secrets" className="text-xs">
                    <Lock className="h-3 w-3 mr-1" />
                    Secrets
                  </TabsTrigger>
                </TabsList>
              </CardHeader>
              <CardContent className="flex-1 min-h-0 overflow-hidden p-2">
                <TabsContent value="pipeline" className="h-full mt-0 min-h-0 data-[state=inactive]:hidden">
                  <ScrollArea className="h-full">
                    <ChatPipelineGraph
                      messages={chatMessages}
                      activeTaskId={activeTaskId}
                      sessionId={activeSessionId}
                    />
                  </ScrollArea>
                </TabsContent>
                <TabsContent value="live" className="h-full mt-0 min-h-0 data-[state=inactive]:hidden">
                  <ScrollArea className="h-full">
                    <div className="p-2 h-full">
                      <LivePipeline pipelineId={activePipelineId || undefined} />
                    </div>
                  </ScrollArea>
                </TabsContent>
                <TabsContent value="integrations" className="h-full mt-0 min-h-0 data-[state=inactive]:hidden">
                  <IntegrationsSidebar />
                </TabsContent>
                <TabsContent value="terminal" className="h-full mt-0 min-h-0 data-[state=inactive]:hidden">
                  <WebTerminal
                    className="h-full"
                    sessionId={activeSessionId || undefined}
                  />
                </TabsContent>
                <TabsContent value="secrets" className="h-full mt-0 min-h-0 data-[state=inactive]:hidden">
                  <ScrollArea className="h-full">
                    <div className="p-6">
                      <h3 className="text-sm font-semibold mb-2">Quick Secret Upload</h3>
                      <p className="text-xs text-muted-foreground mb-3">
                        Drop credential files here to parse and store secrets locally. Chat workflows will only use secret names.
                      </p>
                      <SecretsDragDrop compact onSecretsExtracted={refreshSecretsList} />
                      <div className="mt-4">
                        <div className="flex items-center justify-between mb-2">
                          <h4 className="text-xs font-semibold">Available Secret Names</h4>
                          <Button size="sm" variant="outline" className="h-7 text-[10px]" onClick={refreshSecretsList}>
                            Refresh
                          </Button>
                        </div>
                        {localSecretNames.length > 0 ? (
                          <div className="space-y-1 max-h-44 overflow-auto rounded border border-border/60 p-2 bg-muted/20">
                            {localSecretNames.map((name) => (
                              <div key={name} className="text-[11px] font-mono text-muted-foreground truncate">
                                {name}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-muted-foreground">No secrets detected yet.</p>
                        )}
                      </div>
                    </div>
                  </ScrollArea>
                </TabsContent>
              </CardContent>
            </Tabs>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
