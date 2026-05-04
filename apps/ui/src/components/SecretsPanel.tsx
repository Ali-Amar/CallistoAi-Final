/**
 * Secrets Management UI Component
 * Secure credential management for frontend
 */

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Trash2, Copy, Eye, EyeOff, CheckCircle, AlertCircle } from 'lucide-react';

interface Credential {
  id: string;
  name: string;
  type: CredentialType;
  description?: string;
  createdAt: string;
  updatedAt: string;
  lastAccessedAt?: string;
  isActive: boolean;
}

export enum CredentialType {
  GITHUB = 'github',
  GITLAB = 'gitlab',
  JIRA = 'jira',
  JENKINS = 'jenkins',
  AWS = 'aws',
  AZURE = 'azure',
  DATABASE = 'database',
  SSH_KEY = 'ssh_key',
  API_KEY = 'api_key',
  OAUTH_TOKEN = 'oauth_token',
  CUSTOM = 'custom',
}

const CREDENTIAL_TEMPLATES: Record<CredentialType, { fields: string[]; description: string }> = {
  [CredentialType.GITHUB]: {
    fields: ['token'],
    description: 'GitHub Personal Access Token',
  },
  [CredentialType.GITLAB]: {
    fields: ['host', 'token'],
    description: 'GitLab API Token',
  },
  [CredentialType.JIRA]: {
    fields: ['host', 'username', 'token'],
    description: 'Jira Cloud API Token',
  },
  [CredentialType.JENKINS]: {
    fields: ['host', 'username', 'apiToken'],
    description: 'Jenkins API Token',
  },
  [CredentialType.AWS]: {
    fields: ['accessKeyId', 'secretAccessKey', 'region'],
    description: 'AWS Access Keys',
  },
  [CredentialType.AZURE]: {
    fields: ['tenantId', 'clientId', 'clientSecret'],
    description: 'Azure Service Principal',
  },
  [CredentialType.DATABASE]: {
    fields: ['host', 'port', 'username', 'password', 'database'],
    description: 'Database Connection Credentials',
  },
  [CredentialType.SSH_KEY]: {
    fields: ['privateKey', 'passphrase'],
    description: 'SSH Private Key',
  },
  [CredentialType.API_KEY]: {
    fields: ['apiKey', 'apiSecret'],
    description: 'API Key and Secret',
  },
  [CredentialType.OAUTH_TOKEN]: {
    fields: ['accessToken', 'refreshToken', 'expiresIn'],
    description: 'OAuth Token',
  },
  [CredentialType.CUSTOM]: {
    fields: [],
    description: 'Custom Credential',
  },
};

interface CredentialFormData {
  name: string;
  description: string;
  type: CredentialType;
  fields: Record<string, string>;
}

export function SecretsPanel() {
  const { toast } = useToast();
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCredential, setSelectedCredential] = useState<Credential | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [visibleFields, setVisibleFields] = useState<Set<string>>(new Set());
  const [testingId, setTestingId] = useState<string | null>(null);

  useEffect(() => {
    loadCredentials();
  }, []);

  const getConfigHeaders = () => ({
    'x-config-token': localStorage.getItem('callistoConfigToken') || '',
  });

  const loadCredentials = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/secrets', {
        headers: getConfigHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to load credentials');
      }

      const data = await response.json();
      setCredentials(data.secrets || []);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load credentials',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddCredential = async (formData: CredentialFormData) => {
    try {
      const response = await fetch('/api/secrets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getConfigHeaders(),
        },
        body: JSON.stringify({
          name: formData.name,
          description: formData.description,
          type: formData.type,
          credentialData: formData.fields,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save credential');
      }

      toast({
        title: 'Success',
        description: 'Credential saved securely',
      });

      setShowAddForm(false);
      loadCredentials();
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error ? error.message : 'Failed to save credential',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteCredential = async (credentialId: string) => {
    try {
      const response = await fetch(`/api/secrets/${credentialId}`, {
        method: 'DELETE',
        headers: getConfigHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to delete credential');
      }

      toast({
        title: 'Success',
        description: 'Credential deleted',
      });

      loadCredentials();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete credential',
        variant: 'destructive',
      });
    }
  };

  const handleTestCredential = async (credentialId: string) => {
    try {
      setTestingId(credentialId);
      const response = await fetch(`/api/secrets/${credentialId}/test`, {
        method: 'POST',
        headers: getConfigHeaders(),
      });

      if (!response.ok) {
        throw new Error('Failed to test credential');
      }

      const result = await response.json();
      toast({
        title: result.isValid ? 'Valid' : 'Invalid',
        description: result.message,
        variant: result.isValid ? 'default' : 'destructive',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to test credential',
        variant: 'destructive',
      });
    } finally {
      setTestingId(null);
    }
  };

  const toggleFieldVisibility = (fieldId: string) => {
    const newVisible = new Set(visibleFields);
    if (newVisible.has(fieldId)) {
      newVisible.delete(fieldId);
    } else {
      newVisible.add(fieldId);
    }
    setVisibleFields(newVisible);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Secrets Manager</h2>
          <p className="text-gray-500 mt-1">
            Securely store and manage your API keys and credentials
          </p>
        </div>
        <Button onClick={() => setShowAddForm(true)} className="gap-2">
          Add Credential
        </Button>
      </div>

      {/* Privacy Notice */}
      <Card className="border-blue-200 bg-blue-50">
        <CardContent className="pt-6">
          <div className="flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-900">
              <strong>Privacy & Security:</strong> All credentials are encrypted end-to-end using AES-256 encryption.
              They are never logged, shared with AI models, or transmitted insecurely. Your secrets are protected
              at all times.
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Add Credential Form */}
      {showAddForm && (
        <CredentialForm
          onSubmit={handleAddCredential}
          onCancel={() => setShowAddForm(false)}
        />
      )}

      {/* Credentials List */}
      <div className="grid gap-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin" />
          </div>
        ) : credentials.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center text-gray-500">
              No credentials saved yet. Add one to get started.
            </CardContent>
          </Card>
        ) : (
          credentials.map(cred => (
            <Card key={cred.id}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg">{cred.name}</CardTitle>
                    {cred.description && (
                      <CardDescription className="mt-1">{cred.description}</CardDescription>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleTestCredential(cred.id)}
                      disabled={testingId === cred.id}
                    >
                      {testingId === cred.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        'Test'
                      )}
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm">
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogTitle>Delete Credential</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete this credential? This action cannot be undone.
                        </AlertDialogDescription>
                        <div className="flex gap-3 justify-end">
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDeleteCredential(cred.id)}
                            className="bg-destructive"
                          >
                            Delete
                          </AlertDialogAction>
                        </div>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm text-gray-600">
                  <div>
                    <span className="font-semibold">Type:</span> {cred.type}
                  </div>
                  <div>
                    <span className="font-semibold">Created:</span> {new Date(cred.createdAt).toLocaleDateString()}
                  </div>
                  {cred.lastAccessedAt && (
                    <div>
                      <span className="font-semibold">Last Used:</span> {new Date(cred.lastAccessedAt).toLocaleDateString()}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

interface CredentialFormProps {
  onSubmit: (data: CredentialFormData) => void;
  onCancel: () => void;
}

function CredentialForm({ onSubmit, onCancel }: CredentialFormProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<CredentialType>(CredentialType.API_KEY);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [visibleFields, setVisibleFields] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Initialize fields based on credential type
    const template = CREDENTIAL_TEMPLATES[type];
    const newFields: Record<string, string> = {};
    template.fields.forEach(field => {
      newFields[field] = '';
    });
    setFields(newFields);
  }, [type]);

  const handleFieldChange = (fieldName: string, value: string) => {
    setFields(prev => ({
      ...prev,
      [fieldName]: value,
    }));
  };

  const toggleFieldVisibility = (fieldName: string) => {
    const newVisible = new Set(visibleFields);
    if (newVisible.has(fieldName)) {
      newVisible.delete(fieldName);
    } else {
      newVisible.add(fieldName);
    }
    setVisibleFields(newVisible);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name,
      description,
      type,
      fields,
    });
  };

  const template = CREDENTIAL_TEMPLATES[type];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add New Credential</CardTitle>
        <CardDescription>{template.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name */}
          <div className="space-y-2">
            <Label htmlFor="name">Credential Name</Label>
            <Input
              id="name"
              placeholder="e.g., Production GitHub Token"
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description (Optional)</Label>
            <Input
              id="description"
              placeholder="What is this credential for?"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          {/* Type */}
          <div className="space-y-2">
            <Label htmlFor="type">Credential Type</Label>
            <select
              id="type"
              value={type}
              onChange={e => setType(e.target.value as CredentialType)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              {Object.entries(CREDENTIAL_TEMPLATES).map(([key, val]) => (
                <option key={key} value={key}>
                  {val.description}
                </option>
              ))}
            </select>
          </div>

          {/* Credential Fields */}
          <div className="space-y-4 border-t pt-4">
            {template.fields.map(fieldName => (
              <div key={fieldName} className="space-y-2">
                <Label htmlFor={fieldName} className="flex items-center justify-between">
                  <span>{fieldName.replace(/([A-Z])/g, ' $1').trim()}</span>
                  <button
                    type="button"
                    onClick={() => toggleFieldVisibility(fieldName)}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    {visibleFields.has(fieldName) ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                  </button>
                </Label>
                <Input
                  id={fieldName}
                  type={visibleFields.has(fieldName) ? 'text' : 'password'}
                  placeholder={`Enter ${fieldName}`}
                  value={fields[fieldName] || ''}
                  onChange={e => handleFieldChange(fieldName, e.target.value)}
                  required
                  autoComplete="off"
                />
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4">
            <Button type="submit" className="flex-1">
              Save Credential Securely
            </Button>
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>

          {/* Security Notice */}
          <div className="bg-gray-50 p-3 rounded text-xs text-gray-600 flex gap-2">
            <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-green-600" />
            <div>
              Your credential will be encrypted with AES-256 before being sent to the server. The server will
              then encrypt it again and store it securely in Vault.
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default SecretsPanel;
