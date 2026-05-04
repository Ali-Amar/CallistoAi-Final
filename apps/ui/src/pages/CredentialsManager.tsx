/**
 * CredentialsManager Page
 * Secure credential management with placeholder system
 * AI/LLM only sees placeholders, never actual credential values
 */

import React, { useState, useCallback, useRef } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useCredentials } from '@/hooks/use-credentials';
import { FileDropZone, FileDropZoneRef } from '@/components/FileDropZone';
import { ParsedCredential, groupCredentialsByType } from '@/lib/file-parser';
import {
  CredentialType,
  Credential,
  CreateCredentialRequest,
  CREDENTIAL_TYPE_INFO,
  getRequiredFields,
  getFieldLabel,
  isTextareaField,
  isPasswordField,
} from '@/api/credentials';
import {
  Plus,
  Key,
  Shield,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Activity,
  Lock,
  Loader2,
  Info,
  Upload,
  FileUp,
} from 'lucide-react';

const CredentialsManager: React.FC = () => {
  const { toast } = useToast();
  const {
    credentials,
    loading,
    error,
    testResult,
    testing,
    fetchCredentials,
    addCredential,
    editCredential,
    removeCredential,
    validateCredential,
    clearError,
    clearTestResult,
  } = useCredentials();

  // Dialog states
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showTestDialog, setShowTestDialog] = useState(false);
  const [selectedCredential, setSelectedCredential] = useState<Credential | null>(null);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  
  // File import states
  const [addDialogTab, setAddDialogTab] = useState<'manual' | 'import'>('manual');
  const [importedCredentials, setImportedCredentials] = useState<ParsedCredential[]>([]);
  const [selectedImportCredentials, setSelectedImportCredentials] = useState<Set<number>>(new Set());
  const [isImporting, setIsImporting] = useState(false);
  const fileDropRef = useRef<FileDropZoneRef>(null);
  // Form state
  const [formData, setFormData] = useState<{
    name: string;
    description: string;
    type: CredentialType;
    credentialData: Record<string, string>;
    tags: string;
  }>({
    name: '',
    description: '',
    type: CredentialType.GITHUB,
    credentialData: {},
    tags: '',
  });

  // Reset form
  const resetForm = useCallback(() => {
    setFormData({
      name: '',
      description: '',
      type: CredentialType.GITHUB,
      credentialData: {},
      tags: '',
    });
    setShowPasswords({});
    setImportedCredentials([]);
    setSelectedImportCredentials(new Set());
    setAddDialogTab('manual');
    fileDropRef.current?.clearResults();
  }, []);

  // Handle credentials from file drop
  const handleCredentialsParsed = useCallback((credentials: ParsedCredential[]) => {
    setImportedCredentials(credentials);
    // Select all by default
    setSelectedImportCredentials(new Set(credentials.map((_, i) => i)));
  }, []);

  // Toggle import credential selection
  const toggleImportCredential = useCallback((index: number) => {
    setSelectedImportCredentials(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  }, []);

  // Import selected credentials
  const handleImportCredentials = async () => {
    const credentialsToImport = importedCredentials.filter((_, i) => selectedImportCredentials.has(i));
    if (credentialsToImport.length === 0) {
      toast({
        title: 'No credentials selected',
        description: 'Please select at least one credential to import.',
        variant: 'destructive',
      });
      return;
    }

    setIsImporting(true);
    let successCount = 0;
    let failCount = 0;

    // Group credentials by type to combine related fields
    const groupedByType = groupCredentialsByType(credentialsToImport);

    for (const [type, creds] of Object.entries(groupedByType)) {
      // Combine all fields of the same type into one credential
      const credentialData: Record<string, string> = {};
      creds.forEach(c => {
        credentialData[c.field] = c.value;
      });

      const request: CreateCredentialRequest = {
        name: `imported_${type}_${Date.now()}`,
        description: `Imported from ${creds[0].source}`,
        type: type as CredentialType,
        credentialData,
        tags: ['imported', 'auto-detected'],
      };

      const result = await addCredential(request);
      if (result) {
        successCount++;
      } else {
        failCount++;
      }
    }

    setIsImporting(false);

    if (successCount > 0) {
      toast({
        title: 'Import complete',
        description: `Successfully imported ${successCount} credential(s).${failCount > 0 ? ` ${failCount} failed.` : ''}`,
      });
      setShowAddDialog(false);
      resetForm();
    } else {
      toast({
        title: 'Import failed',
        description: 'Could not import any credentials.',
        variant: 'destructive',
      });
    }
  };

  // Handle form type change
  const handleTypeChange = useCallback((type: CredentialType) => {
    setFormData((prev) => ({
      ...prev,
      type,
      credentialData: {},
    }));
  }, []);

  // Handle credential data change
  const handleCredentialDataChange = useCallback((field: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      credentialData: {
        ...prev.credentialData,
        [field]: value,
      },
    }));
  }, []);

  // Submit new credential
  const handleSubmit = async () => {
    const requiredFields = getRequiredFields(formData.type);
    const missingFields = requiredFields.filter((f) => !formData.credentialData[f]);

    if (missingFields.length > 0) {
      toast({
        title: 'Missing required fields',
        description: `Please fill in: ${missingFields.map(getFieldLabel).join(', ')}`,
        variant: 'destructive',
      });
      return;
    }

    const request: CreateCredentialRequest = {
      name: formData.name,
      description: formData.description || undefined,
      type: formData.type,
      credentialData: formData.credentialData,
      tags: formData.tags ? formData.tags.split(',').map((t) => t.trim()) : undefined,
    };

    const result = await addCredential(request);
    if (result) {
      toast({
        title: 'Credential stored securely',
        description: `Placeholder: ${result.placeholder}`,
      });
      setShowAddDialog(false);
      resetForm();
    }
  };

  // Delete credential
  const handleDelete = async () => {
    if (!selectedCredential) return;
    const success = await removeCredential(selectedCredential.id);
    if (success) {
      toast({
        title: 'Credential deleted',
        description: 'The credential has been permanently removed.',
      });
      setShowDeleteDialog(false);
      setSelectedCredential(null);
    }
  };

  // Test credential
  const handleTest = async (credential: Credential) => {
    setSelectedCredential(credential);
    setShowTestDialog(true);
    await validateCredential(credential.id);
  };

  // Copy placeholder to clipboard
  const copyPlaceholder = useCallback((placeholder: string) => {
    navigator.clipboard.writeText(placeholder);
    toast({
      title: 'Copied to clipboard',
      description: 'Placeholder copied. Use this in your pipeline configurations.',
    });
  }, [toast]);

  // Toggle password visibility
  const togglePassword = useCallback((field: string) => {
    setShowPasswords((prev) => ({
      ...prev,
      [field]: !prev[field],
    }));
  }, []);

  // Format date
  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  return (
    <AppLayout>
      <div className="container mx-auto py-6 space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Shield className="h-8 w-8 text-primary" />
              Credentials Manager
            </h1>
            <p className="text-muted-foreground mt-1">
              Securely store and manage your API keys, tokens, and credentials
            </p>
          </div>
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Credential
          </Button>
        </div>

        {/* Security Notice */}
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertTitle>End-to-End Encryption</AlertTitle>
          <AlertDescription>
            All credentials are encrypted before storage. AI agents only see placeholders like{' '}
            <code className="bg-muted px-1 rounded">{'${GITHUB_TOKEN_myrepo}'}</code>, never actual values.
          </AlertDescription>
        </Alert>

        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              {error}
              <Button variant="link" onClick={clearError} className="ml-2 p-0 h-auto">
                Dismiss
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Credentials</CardTitle>
              <Key className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{credentials.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Active</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {credentials.filter((c) => c.isActive).length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Validated</CardTitle>
              <Shield className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {credentials.filter((c) => c.isValid === true).length}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Total Usage</CardTitle>
              <Activity className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {credentials.reduce((sum, c) => sum + c.usageCount, 0)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Credentials Table */}
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Stored Credentials</CardTitle>
                <CardDescription>
                  Manage your encrypted credentials. Click placeholder to copy.
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={fetchCredentials} disabled={loading}>
                <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading && credentials.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : credentials.length === 0 ? (
              <div className="text-center py-8">
                <Key className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No credentials stored</h3>
                <p className="text-muted-foreground mb-4">
                  Add your first credential to get started
                </p>
                <Button onClick={() => setShowAddDialog(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Credential
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Placeholder</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Used</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {credentials.map((credential) => {
                    const typeInfo = CREDENTIAL_TYPE_INFO[credential.type];
                    return (
                      <TableRow key={credential.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span>{typeInfo?.icon}</span>
                            <div>
                              <div>{credential.name}</div>
                              {credential.description && (
                                <div className="text-xs text-muted-foreground">
                                  {credential.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={typeInfo?.color}>
                            {typeInfo?.label || credential.type}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="font-mono text-xs"
                            onClick={() => copyPlaceholder(credential.placeholder)}
                          >
                            <code>{credential.placeholder}</code>
                            <Copy className="ml-2 h-3 w-3" />
                          </Button>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {credential.isActive ? (
                              <Badge variant="default" className="bg-green-500">
                                Active
                              </Badge>
                            ) : (
                              <Badge variant="secondary">Inactive</Badge>
                            )}
                            {credential.isValid === true && (
                              <CheckCircle2 className="h-4 w-4 text-green-500" />
                            )}
                            {credential.isValid === false && (
                              <XCircle className="h-4 w-4 text-red-500" />
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {formatDate(credential.lastAccessedAt)}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{credential.usageCount}</Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleTest(credential)}
                              disabled={testing}
                            >
                              <RefreshCw className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedCredential(credential);
                                setShowDeleteDialog(true);
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Add Credential Dialog */}
        <Dialog open={showAddDialog} onOpenChange={(open) => { setShowAddDialog(open); if (!open) resetForm(); }}>
          <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Key className="h-5 w-5" />
                Add New Credential
              </DialogTitle>
              <DialogDescription>
                Store a new credential securely. Values are encrypted before storage.
              </DialogDescription>
            </DialogHeader>

            <Tabs value={addDialogTab} onValueChange={(v) => setAddDialogTab(v as 'manual' | 'import')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual" className="flex items-center gap-2">
                  <Key className="h-4 w-4" />
                  Manual Entry
                </TabsTrigger>
                <TabsTrigger value="import" className="flex items-center gap-2">
                  <FileUp className="h-4 w-4" />
                  Import from File
                </TabsTrigger>
              </TabsList>

              {/* Manual Entry Tab */}
              <TabsContent value="manual" className="space-y-4 mt-4">
                {/* Name */}
                <div className="space-y-2">
                  <Label htmlFor="name">Name *</Label>
                  <Input
                    id="name"
                    placeholder="e.g., my_github_repo"
                    value={formData.name}
                    onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                  />
                  <p className="text-xs text-muted-foreground">
                    Used in placeholder: {formData.name ? `\${${CREDENTIAL_TYPE_INFO[formData.type]?.label.toUpperCase().replace(' ', '_')}_TOKEN_${formData.name.toUpperCase()}}` : '...'}
                  </p>
                </div>

                {/* Type */}
                <div className="space-y-2">
                  <Label htmlFor="type">Credential Type *</Label>
                  <Select value={formData.type} onValueChange={(v) => handleTypeChange(v as CredentialType)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CREDENTIAL_TYPE_INFO).map(([type, info]) => (
                        <SelectItem key={type} value={type}>
                          <span className="flex items-center gap-2">
                            {info.icon} {info.label}
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Description */}
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Input
                    id="description"
                    placeholder="Optional description"
                    value={formData.description}
                    onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                  />
                </div>

                {/* Dynamic credential fields */}
                <div className="space-y-4 border-t pt-4">
                  <h4 className="font-medium flex items-center gap-2">
                    <Lock className="h-4 w-4" />
                    Credential Data (Encrypted)
                  </h4>
                  {getRequiredFields(formData.type).map((field) => (
                    <div key={field} className="space-y-2">
                      <Label htmlFor={field}>
                        {getFieldLabel(field)} *
                      </Label>
                      {isTextareaField(field) ? (
                        <Textarea
                          id={field}
                          placeholder={`Enter ${getFieldLabel(field).toLowerCase()}`}
                          value={formData.credentialData[field] || ''}
                          onChange={(e) => handleCredentialDataChange(field, e.target.value)}
                          className="font-mono text-sm"
                          rows={4}
                        />
                      ) : (
                        <div className="relative">
                          <Input
                            id={field}
                            type={isPasswordField(field) && !showPasswords[field] ? 'password' : 'text'}
                            placeholder={`Enter ${getFieldLabel(field).toLowerCase()}`}
                            value={formData.credentialData[field] || ''}
                            onChange={(e) => handleCredentialDataChange(field, e.target.value)}
                            className="font-mono pr-10"
                          />
                          {isPasswordField(field) && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="absolute right-0 top-0 h-full px-3"
                              onClick={() => togglePassword(field)}
                            >
                              {showPasswords[field] ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Tags */}
                <div className="space-y-2">
                  <Label htmlFor="tags">Tags</Label>
                  <Input
                    id="tags"
                    placeholder="Comma-separated tags (e.g., production, ci-cd)"
                    value={formData.tags}
                    onChange={(e) => setFormData((prev) => ({ ...prev, tags: e.target.value }))}
                  />
                </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleSubmit} disabled={loading || !formData.name}>
                    {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shield className="mr-2 h-4 w-4" />}
                    Store Securely
                  </Button>
                </DialogFooter>
              </TabsContent>

              {/* Import from File Tab */}
              <TabsContent value="import" className="space-y-4 mt-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertTitle>Drag & Drop Credential Files</AlertTitle>
                  <AlertDescription>
                    Drop .env, .txt, .pdf, or .docx files containing credentials. The system will
                    automatically detect and categorize them.
                  </AlertDescription>
                </Alert>

                <FileDropZone
                  ref={fileDropRef}
                  acceptedTypes={['.env', '.txt', '.pdf', '.docx']}
                  multiple={true}
                  showParsedResults={true}
                  showCredentialPreview={true}
                  onCredentialsSelected={handleCredentialsParsed}
                  onFileParsed={(result) => {
                    if (result.credentials.length > 0) {
                      setImportedCredentials(prev => [...prev, ...result.credentials]);
                      // Select all new credentials
                      setSelectedImportCredentials(prev => {
                        const newSet = new Set(prev);
                        const startIndex = prev.size;
                        result.credentials.forEach((_, i) => newSet.add(startIndex + i));
                        return newSet;
                      });
                    }
                  }}
                  onError={(error) => {
                    toast({
                      title: 'File parsing error',
                      description: error,
                      variant: 'destructive',
                    });
                  }}
                />

                {importedCredentials.length > 0 && (
                  <Card className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-medium">
                        Select Credentials to Import ({selectedImportCredentials.size}/{importedCredentials.length})
                      </h4>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedImportCredentials(new Set(importedCredentials.map((_, i) => i)))}
                        >
                          Select All
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedImportCredentials(new Set())}
                        >
                          Deselect All
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {importedCredentials.map((cred, index) => (
                        <div
                          key={`${cred.name}-${index}`}
                          className={`flex items-center gap-3 p-2 rounded-md cursor-pointer transition-colors ${
                            selectedImportCredentials.has(index) ? 'bg-primary/10 border border-primary/30' : 'bg-muted hover:bg-muted/80'
                          }`}
                          onClick={() => toggleImportCredential(index)}
                        >
                          <input
                            type="checkbox"
                            checked={selectedImportCredentials.has(index)}
                            onChange={() => toggleImportCredential(index)}
                            className="h-4 w-4"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm truncate">{cred.name}</span>
                              <Badge variant="secondary" className="text-xs">{cred.type}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {cred.field} • Confidence: {Math.round(cred.confidence * 100)}%
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowAddDialog(false)}>
                    Cancel
                  </Button>
                  <Button
                    onClick={handleImportCredentials}
                    disabled={isImporting || selectedImportCredentials.size === 0}
                  >
                    {isImporting ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="mr-2 h-4 w-4" />
                    )}
                    Import {selectedImportCredentials.size} Credential(s)
                  </Button>
                </DialogFooter>
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Credential?</AlertDialogTitle>
              <AlertDialogDescription>
                This will permanently delete the credential "{selectedCredential?.name}" and revoke
                access for any pipelines using placeholder{' '}
                <code className="bg-muted px-1 rounded">{selectedCredential?.placeholder}</code>.
                This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-red-500 hover:bg-red-600">
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Test Result Dialog */}
        <Dialog open={showTestDialog} onOpenChange={(open) => { setShowTestDialog(open); if (!open) clearTestResult(); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Credential Test Result</DialogTitle>
              <DialogDescription>
                Testing: {selectedCredential?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              {testing ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  <span className="ml-2">Testing credential...</span>
                </div>
              ) : testResult ? (
                <div className="space-y-4">
                  <div
                    className={`flex items-center gap-2 p-4 rounded-lg ${
                      testResult.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
                    }`}
                  >
                    {testResult.success ? (
                      <CheckCircle2 className="h-6 w-6" />
                    ) : (
                      <XCircle className="h-6 w-6" />
                    )}
                    <div>
                      <div className="font-medium">
                        {testResult.success ? 'Credential Valid' : 'Credential Invalid'}
                      </div>
                      <div className="text-sm">{testResult.message}</div>
                    </div>
                  </div>
                  {testResult.details && (
                    <div className="bg-muted p-3 rounded-lg">
                      <h4 className="text-sm font-medium mb-2">Details</h4>
                      <pre className="text-xs overflow-auto">
                        {JSON.stringify(testResult.details, null, 2)}
                      </pre>
                    </div>
                  )}
                  <div className="text-sm text-muted-foreground">
                    Tested at: {formatDate(testResult.testedAt)}
                  </div>
                </div>
              ) : null}
            </div>
            <DialogFooter>
              <Button onClick={() => setShowTestDialog(false)}>Close</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </AppLayout>
  );
};

export default CredentialsManager;
