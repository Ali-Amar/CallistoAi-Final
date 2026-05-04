import { useEffect, useMemo, useState } from 'react';
import { agentsAPI, type AppAgentDescriptor, type AppAgentExecutionResult, type AppAgentId } from '@/api/agents';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const DOCUMENTATION_PROMPT_PRESETS = {
  login: 'Find official GCP login and authentication setup with OAuth/service-account token flow and API prerequisites',
  cli: 'Find official gcloud CLI connection setup: auth login, set project, verify account, and troubleshoot connectivity',
  iac: 'Find IaC acceptor references including GCP Cloud Run setup handler, Cloud Storage handler, and GKE setup handler APIs and commands',
};

function prettyJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function toInputObject(raw: string): Record<string, unknown> {
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Input must be a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function getErrorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const candidate = error as {
      message?: string;
      response?: { data?: { error?: string } };
    };

    if (candidate.response?.data?.error) {
      return candidate.response.data.error;
    }

    if (candidate.message) {
      return candidate.message;
    }
  }

  return 'Unknown error';
}

export function AgentControlPanel() {
  const [agents, setAgents] = useState<AppAgentDescriptor[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<AppAgentId | ''>('');
  const [payloadByAgent, setPayloadByAgent] = useState<Record<string, string>>({});
  const [resultByAgent, setResultByAgent] = useState<Record<string, AppAgentExecutionResult>>({});
  const [loadingAgentId, setLoadingAgentId] = useState<AppAgentId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadAgents = async () => {
      try {
        const response = await agentsAPI.listAgents();
        const nextAgents = response.agents;
        const payloads: Record<string, string> = {};

        nextAgents.forEach((agent) => {
          payloads[agent.id] = prettyJson(agent.defaultInput || {});
        });

        setAgents(nextAgents);
        setPayloadByAgent(payloads);
        setSelectedAgentId((previous) => {
          if (previous && nextAgents.some((agent) => agent.id === previous)) {
            return previous;
          }
          return nextAgents[0]?.id || '';
        });
      } catch (error: unknown) {
        setErrorMessage(getErrorMessage(error) || 'Failed to load agent registry');
      }
    };

    loadAgents();
  }, []);

  const selectedAgent = useMemo(
    () => agents.find((agent) => agent.id === selectedAgentId),
    [agents, selectedAgentId]
  );

  const runAgent = async (agentId: AppAgentId) => {
    try {
      setErrorMessage(null);
      setLoadingAgentId(agentId);

      const payloadText = payloadByAgent[agentId] || '{}';
      const input = toInputObject(payloadText);
      const result = await agentsAPI.executeAgent(agentId, input);

      setResultByAgent((current) => ({
        ...current,
        [agentId]: result,
      }));
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error) || 'Agent execution failed');
    } finally {
      setLoadingAgentId(null);
    }
  };

  const updatePayload = (agentId: AppAgentId, value: string) => {
    setPayloadByAgent((current) => ({
      ...current,
      [agentId]: value,
    }));
  };

  const applyDocumentationPreset = (preset: 'login' | 'cli' | 'iac') => {
    if (!selectedAgent || selectedAgent.id !== 'documentation-reader-agent') {
      return;
    }

    const currentPayload = payloadByAgent[selectedAgent.id] || '{}';
    let parsedPayload: Record<string, unknown> = {};

    try {
      parsedPayload = toInputObject(currentPayload);
    } catch {
      parsedPayload = {};
    }

    const existingPrompts = Array.isArray(parsedPayload.prompts)
      ? parsedPayload.prompts.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [];

    const nextPrompts = Array.from(new Set([...existingPrompts, DOCUMENTATION_PROMPT_PRESETS[preset]]));

    updatePayload(
      selectedAgent.id,
      prettyJson({
        ...parsedPayload,
        provider: parsedPayload.provider || 'gcp',
        targetAction: parsedPayload.targetAction || 'setup',
        useDefaultPrompts: true,
        prompts: nextPrompts,
      })
    );
  };

  const applyIntegrationsPreset = () => {
    if (!selectedAgent || selectedAgent.id !== 'integrations-agent') {
      return;
    }

    updatePayload(
      selectedAgent.id,
      prettyJson({
        userId: 'service-agent-user',
        integrationName: 'dynamic-gcp-runtime-integration',
        sourceUrl: 'https://cloud.google.com/docs',
        provider: 'gcp',
        integrationType: 'documentation',
        targetAction: 'setup',
        useDocumentationReader: true,
        prompts: [
          DOCUMENTATION_PROMPT_PRESETS.login,
          DOCUMENTATION_PROMPT_PRESETS.cli,
          DOCUMENTATION_PROMPT_PRESETS.iac,
        ],
      })
    );
  };

  return (
    <Card className="border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-transparent">
      <CardHeader>
        <CardTitle>Agent Registry and MCP Tool Controls</CardTitle>
        <CardDescription>
          Select an agent from the registry dropdown and run it, or execute any card directly for per-agent testing.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {errorMessage && (
          <Alert variant="destructive">
            <AlertTitle>Agent Error</AlertTitle>
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="space-y-2 lg:col-span-1">
            <p className="text-sm font-medium">Agent Registry</p>
            <Select value={selectedAgentId || undefined} onValueChange={(value) => setSelectedAgentId(value as AppAgentId)}>
              <SelectTrigger>
                <SelectValue placeholder="Select an agent" />
              </SelectTrigger>
              <SelectContent>
                {agents.map((agent) => (
                  <SelectItem key={agent.id} value={agent.id}>
                    {agent.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2 lg:col-span-2">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium">Selected Agent Input (JSON)</p>
              {selectedAgent && (
                <Button
                  onClick={() => runAgent(selectedAgent.id)}
                  disabled={loadingAgentId === selectedAgent.id}
                >
                  {loadingAgentId === selectedAgent.id ? 'Running...' : `Run ${selectedAgent.name}`}
                </Button>
              )}
            </div>
            <Textarea
              className="min-h-[170px] font-mono text-xs"
              value={selectedAgent ? payloadByAgent[selectedAgent.id] || '{}' : '{}'}
              onChange={(event) => {
                if (selectedAgent) {
                  updatePayload(selectedAgent.id, event.target.value);
                }
              }}
            />

            {selectedAgent?.id === 'documentation-reader-agent' && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => applyDocumentationPreset('login')}>
                  Add Login Prompt
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applyDocumentationPreset('cli')}>
                  Add CLI Prompt
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => applyDocumentationPreset('iac')}>
                  Add IaC + GCP Handlers Prompt
                </Button>
              </div>
            )}

            {selectedAgent?.id === 'integrations-agent' && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={applyIntegrationsPreset}>
                  Load Dynamic Integration Preset
                </Button>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {agents.map((agent) => {
            const latestResult = resultByAgent[agent.id];
            const resultLabel = latestResult
              ? (latestResult.success ? 'Success' : 'Failed')
              : 'Not run';

            return (
              <Card key={agent.id} className="border-muted-foreground/20">
                <CardHeader className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-base leading-tight">{agent.name}</CardTitle>
                    <Badge variant="outline">MCP Tool</Badge>
                  </div>
                  <CardDescription>{agent.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">{agent.category}</Badge>
                    {agent.workerTopic && <Badge variant="outline">{agent.workerTopic}</Badge>}
                  </div>

                  <p className="text-xs text-muted-foreground">Status: {resultLabel}</p>
                  {latestResult?.summary && (
                    <p className="text-xs text-muted-foreground line-clamp-3">{latestResult.summary}</p>
                  )}

                  <Button
                    className="w-full"
                    variant={selectedAgentId === agent.id ? 'default' : 'outline'}
                    onClick={() => {
                      setSelectedAgentId(agent.id);
                      runAgent(agent.id);
                    }}
                    disabled={loadingAgentId === agent.id}
                  >
                    {loadingAgentId === agent.id ? 'Running...' : 'Run Agent Test'}
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {selectedAgent && resultByAgent[selectedAgent.id] && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Latest Result: {selectedAgent.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-xs overflow-auto rounded-md border p-3 bg-muted/30">
                {prettyJson(resultByAgent[selectedAgent.id])}
              </pre>
            </CardContent>
          </Card>
        )}
      </CardContent>
    </Card>
  );
}

export default AgentControlPanel;
