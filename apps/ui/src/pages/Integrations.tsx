/**
 * Integrations Page
 * Manage cloud provider integrations - GCP, AWS, Azure
 * Create integrations from documentation URLs and generate IaC templates
 */

import React, { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Cloud,
  Plus,
  Search,
  RefreshCw,
  Trash2,
  ExternalLink,
  Code,
  Terminal,
  FileText,
  ChevronRight,
  Copy,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Loader2,
  Settings,
  Eye,
  Download,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import {
  useIntegrations,
  useIntegrationInstructions,
  useIntegrationTemplates,
  useCloudDocSearch,
  useIaCGenerator,
  useRuntimeIntegrationHealth,
} from '@/hooks/use-integrations';
import {
  Integration,
  IntegrationProvider,
  IntegrationType,
  IaCTemplate,
  CloudProviderInstruction,
  PROVIDER_INFO,
  TYPE_INFO,
  STATUS_INFO,
} from '@/api/integrations';

// Provider icons
const ProviderIcon: React.FC<{ provider: IntegrationProvider; size?: number }> = ({ provider, size = 24 }) => {
  const icons: Record<IntegrationProvider, React.ReactNode> = {
    gcp: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3L4 9v6l8 6 8-6V9l-8-6zm0 2.236L18.09 9 12 12.764 5.91 9 12 5.236z" />
      </svg>
    ),
    aws: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M7.2 8.5c0-.4.1-.7.2-1 .2-.3.4-.5.7-.6.3-.1.6-.2 1-.2h.3l.3.1v.8c-.2-.1-.4-.1-.5-.1-.3 0-.5.1-.6.2-.1.2-.2.4-.2.8v.1h1.3v.8H8.4v3.8h-1V9.4h-.7v-.8h.5v-.1zm4.8 0c0-.4.1-.7.2-1 .2-.3.4-.5.7-.6.3-.1.6-.2 1-.2h.3l.3.1v.8c-.2-.1-.4-.1-.5-.1-.3 0-.5.1-.6.2-.1.2-.2.4-.2.8v.1h1.3v.8h-1.3v3.8h-1V9.4h-.7v-.8h.5v-.1z" />
      </svg>
    ),
    azure: (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
        <path d="M13.05 4.24L7.89 18.52c-.06.15-.13.29-.19.44h-.01c-.17-.38-.39-.88-.66-1.5l-3.24-7.45c-.05-.12-.16-.2-.29-.2H1c-.18 0-.32.14-.32.32 0 .06.02.12.05.17l5.17 11.74c.04.09.13.16.23.16h1.5c.1 0 .19-.06.23-.16l5.99-13.52c.07-.17 0-.37-.16-.44-.05-.02-.1-.04-.16-.04h-1.48Z" />
      </svg>
    ),
    other: <Cloud size={size} />,
  };
  return <>{icons[provider]}</>;
};

// Status badge component
const StatusBadge: React.FC<{ status: Integration['status'] }> = ({ status }) => {
  const variants: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
    active: 'default',
    inactive: 'secondary',
    processing: 'outline',
    error: 'destructive',
  };

  const icons = {
    active: <CheckCircle className="w-3 h-3 mr-1" />,
    inactive: <XCircle className="w-3 h-3 mr-1" />,
    processing: <Loader2 className="w-3 h-3 mr-1 animate-spin" />,
    error: <AlertTriangle className="w-3 h-3 mr-1" />,
  };

  return (
    <Badge variant={variants[status]}>
      {icons[status]}
      {STATUS_INFO[status].name}
    </Badge>
  );
};

const Integrations: React.FC = () => {
  const { toast } = useToast();
  const {
    integrations,
    total,
    loading,
    error,
    stats,
    statsLoading,
    addIntegration,
    removeIntegration,
    refreshIntegration,
    fetchIntegrations,
    fetchStats,
    clearError,
  } = useIntegrations();

  const { search: searchDocs, results: searchResults, searching } = useCloudDocSearch();
  const { generate: generateTemplate, template: generatedTemplate, generating } = useIaCGenerator();
  const runtimeHealthQuery = useRuntimeIntegrationHealth(true);
  const runtimeHealthByIntegration = new Map((runtimeHealthQuery.data?.checks || []).map((entry) => [entry.integrationId, entry]));

  // Dialog states
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showDetailsDialog, setShowDetailsDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showSearchDialog, setShowSearchDialog] = useState(false);
  const [showGenerateDialog, setShowGenerateDialog] = useState(false);

  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Integration | null>(null);

  // Form state for creating integration
  const [formData, setFormData] = useState({
    name: '',
    provider: 'gcp' as IntegrationProvider,
    type: 'documentation' as IntegrationType,
    sourceUrl: '',
    description: '',
  });

  // Search form state
  const [searchForm, setSearchForm] = useState({
    provider: 'gcp' as 'gcp' | 'aws' | 'azure',
    query: '',
  });

  // Generate form state
  const [generateForm, setGenerateForm] = useState({
    docUrl: '',
    resourceType: '',
    format: 'terraform' as 'terraform' | 'pulumi' | 'cloudformation',
  });

  // Filter state
  const [filters, setFilters] = useState({
    provider: 'all' as IntegrationProvider | 'all',
    type: 'all' as IntegrationType | 'all',
    search: '',
  });

  // Fetch instructions and templates for selected integration
  const { data: instructionsData } = useIntegrationInstructions(selectedIntegration?.id || null);
  const { data: templatesData } = useIntegrationTemplates(selectedIntegration?.id || null);

  // Handlers
  const handleCreateIntegration = async () => {
    if (!formData.name || !formData.sourceUrl) {
      toast({
        title: 'Validation Error',
        description: 'Name and documentation URL are required',
        variant: 'destructive',
      });
      return;
    }

    const result = await addIntegration(formData);
    if (result) {
      toast({
        title: 'Integration Created',
        description: `${formData.name} is being processed. Instructions will be available shortly.`,
      });
      setShowCreateDialog(false);
      setFormData({
        name: '',
        provider: 'gcp',
        type: 'documentation',
        sourceUrl: '',
        description: '',
      });
    }
  };

  const handleDeleteIntegration = async () => {
    if (!deleteTarget) return;

    const success = await removeIntegration(deleteTarget.id);
    if (success) {
      toast({
        title: 'Integration Deleted',
        description: `${deleteTarget.name} has been removed`,
      });
    }
    setShowDeleteDialog(false);
    setDeleteTarget(null);
  };

  const handleRefreshIntegration = async (integration: Integration) => {
    const success = await refreshIntegration(integration.id);
    if (success) {
      toast({
        title: 'Reprocessing Started',
        description: `${integration.name} is being reprocessed`,
      });
    }
  };

  const handleSearch = async () => {
    if (!searchForm.query) return;
    await searchDocs(searchForm);
  };

  const handleGenerate = async () => {
    if (!generateForm.docUrl || !generateForm.resourceType) return;
    await generateTemplate(generateForm);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: 'Copied',
      description: 'Content copied to clipboard',
    });
  };

  const downloadTemplate = (template: IaCTemplate) => {
    const extensions: Record<string, string> = {
      terraform: '.tf',
      pulumi: '.ts',
      cloudformation: '.yaml',
      bicep: '.bicep',
      yaml: '.yaml',
    };
    const blob = new Blob([template.content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infrastructure${extensions[template.format]}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <div>
          <h1 className="text-3xl font-bold">Cloud Integrations</h1>
          <p className="text-muted-foreground mt-1">
            Connect and manage cloud provider integrations for GCP, AWS, and Azure
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowSearchDialog(true)}>
            <Search className="w-4 h-4 mr-2" />
            Search Docs
          </Button>
          <Button variant="outline" onClick={() => setShowGenerateDialog(true)}>
            <Code className="w-4 h-4 mr-2" />
            Generate IaC
          </Button>
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Integration
          </Button>
        </div>
      </motion.div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Integrations
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.total || 0}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats?.byStatus?.active || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Processing
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {stats?.byStatus?.processing || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Providers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              {Object.entries(stats?.byProvider || {}).map(([provider, count]) => (
                <Badge key={provider} variant="outline">
                  {provider}: {count}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Runtime Health
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <div className="text-2xl font-bold text-green-600">
                {runtimeHealthQuery.data?.summary.healthy || 0}
              </div>
              <div className="text-sm text-muted-foreground">/
                {' '}
                {runtimeHealthQuery.data?.summary.total || 0}
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => runtimeHealthQuery.refetch()}
                disabled={runtimeHealthQuery.isFetching}
              >
                <RefreshCw className={`w-4 h-4 ${runtimeHealthQuery.isFetching ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label>Search</Label>
              <Input
                placeholder="Search integrations..."
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              />
            </div>
            <div className="w-40">
              <Label>Provider</Label>
              <Select
                value={filters.provider}
                onValueChange={(value) => setFilters({ ...filters, provider: value as IntegrationProvider | 'all' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All providers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All providers</SelectItem>
                  <SelectItem value="gcp">GCP</SelectItem>
                  <SelectItem value="aws">AWS</SelectItem>
                  <SelectItem value="azure">Azure</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="w-40">
              <Label>Type</Label>
              <Select
                value={filters.type}
                onValueChange={(value) => setFilters({ ...filters, type: value as IntegrationType | 'all' })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="All types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All types</SelectItem>
                  <SelectItem value="documentation">Documentation</SelectItem>
                  <SelectItem value="api">API</SelectItem>
                  <SelectItem value="cli">CLI</SelectItem>
                  <SelectItem value="iac">IaC</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                const queryFilters = {
                  ...filters,
                  provider: filters.provider === 'all' ? undefined : filters.provider,
                  type: filters.type === 'all' ? undefined : filters.type,
                };
                fetchIntegrations(queryFilters);
                fetchStats();
              }}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Integrations Table */}
      <Card>
        <CardHeader>
          <CardTitle>Integrations</CardTitle>
          <CardDescription>
            {total} integration{total !== 1 ? 's' : ''} found
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center p-8">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : integrations.length === 0 ? (
            <div className="text-center p-8 text-muted-foreground">
              <Cloud className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>No integrations found</p>
              <Button variant="link" onClick={() => setShowCreateDialog(true)}>
                Create your first integration
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Provider</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Runtime</TableHead>
                  <TableHead>Instructions</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {integrations.map((integration) => (
                  <TableRow key={integration.id}>
                    <TableCell>
                      <div className="font-medium">{integration.name}</div>
                      {integration.description && (
                        <div className="text-sm text-muted-foreground truncate max-w-xs">
                          {integration.description}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <ProviderIcon provider={integration.provider} size={20} />
                        <span className="capitalize">{integration.provider}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{TYPE_INFO[integration.type].name}</Badge>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={integration.status} />
                    </TableCell>
                    <TableCell>
                      {runtimeHealthByIntegration.get(integration.id)?.status === 'healthy' ? (
                        <Badge variant="default">Connected</Badge>
                      ) : runtimeHealthByIntegration.get(integration.id)?.status === 'unhealthy' ? (
                        <Badge variant="destructive">Disconnected</Badge>
                      ) : (
                        <Badge variant="secondary">Unknown</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {integration.instructions?.length || 0} instructions
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {new Date(integration.createdAt).toLocaleDateString()}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setSelectedIntegration(integration);
                            setShowDetailsDialog(true);
                          }}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRefreshIntegration(integration)}
                          disabled={integration.status === 'processing'}
                        >
                          <RefreshCw className={`w-4 h-4 ${integration.status === 'processing' ? 'animate-spin' : ''}`} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => window.open(integration.sourceUrl, '_blank')}
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDeleteTarget(integration);
                            setShowDeleteDialog(true);
                          }}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create Integration Dialog */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create New Integration</DialogTitle>
            <DialogDescription>
              Add a cloud provider documentation URL to extract instructions and generate IaC templates
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Name</Label>
              <Input
                placeholder="e.g., GCP Cloud Run Setup"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Provider</Label>
                <Select
                  value={formData.provider}
                  onValueChange={(value) => setFormData({ ...formData, provider: value as IntegrationProvider })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gcp">Google Cloud Platform</SelectItem>
                    <SelectItem value="aws">Amazon Web Services</SelectItem>
                    <SelectItem value="azure">Microsoft Azure</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value as IntegrationType })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="documentation">Documentation</SelectItem>
                    <SelectItem value="api">API</SelectItem>
                    <SelectItem value="cli">CLI</SelectItem>
                    <SelectItem value="iac">Infrastructure as Code</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label>Documentation URL</Label>
              <Input
                placeholder="https://cloud.google.com/run/docs/quickstarts"
                value={formData.sourceUrl}
                onChange={(e) => setFormData({ ...formData, sourceUrl: e.target.value })}
              />
            </div>

            <div>
              <Label>Description (optional)</Label>
              <Textarea
                placeholder="Describe what this integration is for..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateIntegration} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Integration
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Integration Details Dialog */}
      <Dialog open={showDetailsDialog} onOpenChange={setShowDetailsDialog}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ProviderIcon provider={selectedIntegration?.provider || 'other'} size={24} />
              {selectedIntegration?.name}
            </DialogTitle>
            <DialogDescription>
              {selectedIntegration?.description || 'Integration details and generated content'}
            </DialogDescription>
          </DialogHeader>

          {selectedIntegration && (
            <Tabs defaultValue="instructions">
              <TabsList>
                <TabsTrigger value="instructions">
                  <Terminal className="w-4 h-4 mr-2" />
                  Instructions
                </TabsTrigger>
                <TabsTrigger value="templates">
                  <Code className="w-4 h-4 mr-2" />
                  IaC Templates
                </TabsTrigger>
                <TabsTrigger value="info">
                  <FileText className="w-4 h-4 mr-2" />
                  Info
                </TabsTrigger>
              </TabsList>

              <TabsContent value="instructions" className="space-y-4">
                {selectedIntegration.instructions?.length > 0 ? (
                  selectedIntegration.instructions.map((instruction, index) => (
                    <Card key={index}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center justify-between">
                          <span>
                            {instruction.service} - {instruction.action}
                          </span>
                          <Badge variant="outline">{instruction.provider}</Badge>
                        </CardTitle>
                        <CardDescription>{instruction.description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {instruction.cliCommand && (
                          <div className="bg-muted rounded-md p-3 font-mono text-sm relative group">
                            <code>{instruction.cliCommand}</code>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => copyToClipboard(instruction.cliCommand!)}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                        {instruction.apiEndpoint && (
                          <div className="mt-2">
                            <Badge variant="secondary" className="mr-2">
                              {instruction.httpMethod}
                            </Badge>
                            <code className="text-sm">{instruction.apiEndpoint}</code>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    <Terminal className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No instructions available</p>
                    <p className="text-sm">
                      {selectedIntegration.status === 'processing'
                        ? 'Instructions are being extracted...'
                        : 'Try reprocessing the integration'}
                    </p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="templates" className="space-y-4">
                {selectedIntegration.iacTemplates?.length > 0 ? (
                  selectedIntegration.iacTemplates.map((template, index) => (
                    <Card key={index}>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm flex items-center justify-between">
                          <span className="capitalize">{template.format} Template</span>
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => copyToClipboard(template.content)}
                            >
                              <Copy className="w-4 h-4 mr-1" />
                              Copy
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => downloadTemplate(template)}
                            >
                              <Download className="w-4 h-4 mr-1" />
                              Download
                            </Button>
                          </div>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <pre className="bg-muted rounded-md p-4 overflow-x-auto text-sm max-h-96">
                          <code>{template.content}</code>
                        </pre>
                        {template.resources.length > 0 && (
                          <div className="mt-4">
                            <Label className="text-xs text-muted-foreground">Resources</Label>
                            <div className="flex gap-2 mt-1 flex-wrap">
                              {template.resources.map((resource) => (
                                <Badge key={resource} variant="secondary">
                                  {resource}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <div className="text-center p-8 text-muted-foreground">
                    <Code className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No IaC templates available</p>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="info">
                <Card>
                  <CardContent className="pt-6 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-xs text-muted-foreground">Status</Label>
                        <div className="mt-1">
                          <StatusBadge status={selectedIntegration.status} />
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Type</Label>
                        <div className="mt-1">
                          <Badge variant="outline">
                            {TYPE_INFO[selectedIntegration.type].name}
                          </Badge>
                        </div>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Created</Label>
                        <p className="text-sm">
                          {new Date(selectedIntegration.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <Label className="text-xs text-muted-foreground">Updated</Label>
                        <p className="text-sm">
                          {new Date(selectedIntegration.updatedAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Source URL</Label>
                      <a
                        href={selectedIntegration.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary hover:underline flex items-center gap-1"
                      >
                        {selectedIntegration.sourceUrl}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>

      {/* Search Docs Dialog */}
      <Dialog open={showSearchDialog} onOpenChange={setShowSearchDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Search Cloud Documentation</DialogTitle>
            <DialogDescription>
              Search cloud provider documentation using Tavily AI
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-4">
              <div className="w-40">
                <Label>Provider</Label>
                <Select
                  value={searchForm.provider}
                  onValueChange={(value) => setSearchForm({ ...searchForm, provider: value as 'gcp' | 'aws' | 'azure' })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="gcp">GCP</SelectItem>
                    <SelectItem value="aws">AWS</SelectItem>
                    <SelectItem value="azure">Azure</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1">
                <Label>Query</Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., How to deploy Cloud Run container"
                    value={searchForm.query}
                    onChange={(e) => setSearchForm({ ...searchForm, query: e.target.value })}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  <Button onClick={handleSearch} disabled={searching}>
                    {searching ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                  </Button>
                </div>
              </div>
            </div>

            {searchResults && (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {searchResults.answer && (
                  <Alert>
                    <AlertTitle>AI Answer</AlertTitle>
                    <AlertDescription>{searchResults.answer}</AlertDescription>
                  </Alert>
                )}
                {searchResults.results?.map((result: any, index: number) => (
                  <Card key={index}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">
                        <a
                          href={result.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline flex items-center gap-1"
                        >
                          {result.title}
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground">{result.content}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Generate IaC Dialog */}
      <Dialog open={showGenerateDialog} onOpenChange={setShowGenerateDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Generate IaC Template</DialogTitle>
            <DialogDescription>
              Generate Infrastructure as Code from documentation
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Documentation URL</Label>
              <Input
                placeholder="https://cloud.google.com/run/docs/deploying"
                value={generateForm.docUrl}
                onChange={(e) => setGenerateForm({ ...generateForm, docUrl: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Resource Type</Label>
                <Input
                  placeholder="e.g., Cloud Run Container"
                  value={generateForm.resourceType}
                  onChange={(e) => setGenerateForm({ ...generateForm, resourceType: e.target.value })}
                />
              </div>
              <div>
                <Label>Format</Label>
                <Select
                  value={generateForm.format}
                  onValueChange={(value) => setGenerateForm({ ...generateForm, format: value as any })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="terraform">Terraform</SelectItem>
                    <SelectItem value="pulumi">Pulumi</SelectItem>
                    <SelectItem value="cloudformation">CloudFormation</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Button onClick={handleGenerate} disabled={generating} className="w-full">
              {generating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Code className="w-4 h-4 mr-2" />
                  Generate Template
                </>
              )}
            </Button>

            {generatedTemplate && (
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label>Generated Template</Label>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => copyToClipboard(generatedTemplate.content)}
                    >
                      <Copy className="w-4 h-4 mr-1" />
                      Copy
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => downloadTemplate(generatedTemplate)}
                    >
                      <Download className="w-4 h-4 mr-1" />
                      Download
                    </Button>
                  </div>
                </div>
                <pre className="bg-muted rounded-md p-4 overflow-x-auto text-sm max-h-96">
                  <code>{generatedTemplate.content}</code>
                </pre>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Integration?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete "{deleteTarget?.name}" and all associated instructions
              and templates. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteIntegration} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Integrations;
