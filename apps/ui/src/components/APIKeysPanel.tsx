/**
 * API Keys Management Component
 * Handles creating, viewing, and revoking API keys
 */

import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface APIKey {
  id: string;
  name: string;
  key: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt?: string;
  expiresAt?: string;
  isActive: boolean;
}

interface APIKeysPanelProps {
  onKeyCreated?: (key: APIKey) => void;
  onKeyRevoked?: (keyId: string) => void;
}

/**
 * API Keys Panel Component
 */
export const APIKeysPanel: React.FC<APIKeysPanelProps> = ({ onKeyCreated, onKeyRevoked }) => {
  const [apiKeys, setApiKeys] = useState<APIKey[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showNewKeyDialog, setShowNewKeyDialog] = useState(false);
  const [keyName, setKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(['build', 'read']);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<APIKey | null>(null);

  const availableScopes = [
    { id: 'read', label: 'Read' },
    { id: 'write', label: 'Write' },
    { id: 'build', label: 'Trigger Builds' },
    { id: 'test', label: 'Run Tests' },
    { id: 'deploy', label: 'Deploy' },
    { id: 'admin', label: 'Admin' },
  ];

  useEffect(() => {
    // Load API keys from backend
    loadApiKeys();
  }, []);

  const loadApiKeys = async () => {
    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to fetch API keys
      setApiKeys([]);
    } catch (error) {
      console.error('Failed to load API keys:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateKey = async () => {
    if (!keyName.trim()) {
      return;
    }

    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to create API key
      const createdKey: APIKey = {
        id: `key_${Date.now()}`,
        name: keyName,
        key: `sk_test_${Math.random().toString(36).substring(2, 40)}`,
        scopes: selectedScopes,
        createdAt: new Date().toISOString(),
        isActive: true,
      };

      setNewKey(createdKey);
      setApiKeys([...apiKeys, createdKey]);
      onKeyCreated?.(createdKey);
    } catch (error) {
      console.error('Failed to create API key:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!window.confirm('Are you sure you want to revoke this API key? This action cannot be undone.')) {
      return;
    }

    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to revoke API key
      setApiKeys(apiKeys.filter(k => k.id !== keyId));
      onKeyRevoked?.(keyId);
    } catch (error) {
      console.error('Failed to revoke API key:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKeyId(key);
    setTimeout(() => setCopiedKeyId(null), 2000);
  };

  const handleScopeToggle = (scope: string) => {
    setSelectedScopes(prev =>
      prev.includes(scope)
        ? prev.filter(s => s !== scope)
        : [...prev, scope]
    );
  };

  const resetForm = () => {
    setKeyName('');
    setSelectedScopes(['build', 'read']);
    setNewKey(null);
    setShowNewKeyDialog(false);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>API Keys</CardTitle>
              <CardDescription>
                Manage API keys for programmatic access
              </CardDescription>
            </div>
            <Button onClick={() => setShowNewKeyDialog(true)}>
              Create New Key
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {apiKeys.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">No API keys yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Create your first API key to get started
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {apiKeys.map(key => (
                <div
                  key={key.id}
                  className="border rounded-lg p-4 flex items-center justify-between"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{key.name}</h4>
                      <Badge variant={key.isActive ? 'default' : 'secondary'}>
                        {key.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center gap-2 text-sm">
                        <code className="bg-gray-100 px-2 py-1 rounded text-xs">
                          {key.key.substring(0, 20)}...
                        </code>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleCopyKey(key.key)}
                        >
                          {copiedKeyId === key.key ? '✓ Copied' : 'Copy'}
                        </Button>
                      </div>
                      <p className="text-xs text-gray-500">
                        Created: {format(new Date(key.createdAt), 'MMM d, yyyy')}
                      </p>
                      {key.lastUsedAt && (
                        <p className="text-xs text-gray-500">
                          Last used: {format(new Date(key.lastUsedAt), 'MMM d, yyyy HH:mm')}
                        </p>
                      )}
                    </div>
                    <div className="mt-2 flex gap-1 flex-wrap">
                      {key.scopes.map(scope => (
                        <Badge key={scope} variant="outline" className="text-xs">
                          {scope}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleRevokeKey(key.id)}
                    disabled={isLoading}
                  >
                    Revoke
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create New Key Dialog */}
      <Dialog open={showNewKeyDialog} onOpenChange={setShowNewKeyDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>
              Create a new API key to access CallistoAI programmatically
            </DialogDescription>
          </DialogHeader>

          {newKey ? (
            // Show generated key
            <div className="space-y-4">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h3 className="font-semibold text-yellow-900 mb-2">Save Your API Key</h3>
                <p className="text-sm text-yellow-800 mb-4">
                  This is the only time the key will be displayed. Store it securely.
                </p>
                <div className="bg-white border rounded p-3">
                  <code className="text-sm break-all font-mono">{newKey.key}</code>
                </div>
                <Button
                  size="sm"
                  className="mt-2"
                  onClick={() => handleCopyKey(newKey.key)}
                >
                  {copiedKeyId === newKey.key ? '✓ Copied' : 'Copy to Clipboard'}
                </Button>
              </div>
              <Button onClick={resetForm} className="w-full">
                Done
              </Button>
            </div>
          ) : (
            // Show form
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Key Name</label>
                <Input
                  placeholder="e.g., CI/CD Pipeline, Mobile App"
                  value={keyName}
                  onChange={e => setKeyName(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-2 block">Scopes</label>
                <div className="space-y-2">
                  {availableScopes.map(scope => (
                    <label key={scope.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedScopes.includes(scope.id)}
                        onChange={() => handleScopeToggle(scope.id)}
                      />
                      <span className="text-sm">{scope.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={handleCreateKey}
                  disabled={isLoading || !keyName.trim() || selectedScopes.length === 0}
                >
                  {isLoading ? 'Creating...' : 'Create Key'}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setShowNewKeyDialog(false)}
                  disabled={isLoading}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default APIKeysPanel;
