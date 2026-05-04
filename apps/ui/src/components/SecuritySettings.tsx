/**
 * Security Settings Panel Component
 * Manages user security settings
 */

import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface SecureSession {
  id: string;
  ipAddress: string;
  userAgent: string;
  lastActivity: string;
  isCurrent: boolean;
}

/**
 * Security Settings Panel Component
 */
export const SecuritySettings: React.FC = () => {
  const [sessions, setSessions] = useState<SecureSession[]>([
    {
      id: 'session_1',
      ipAddress: '192.168.1.1',
      userAgent: 'Chrome on Windows',
      lastActivity: new Date().toISOString(),
      isCurrent: true,
    },
  ]);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleLogoutAllOtherSessions = async () => {
    if (!window.confirm('Are you sure? You will be logged out of all other sessions.')) {
      return;
    }

    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to logout all other sessions
      setSessions(sessions.filter(s => s.isCurrent));
    } catch (error) {
      console.error('Failed to logout sessions:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogoutSession = async (sessionId: string) => {
    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to logout specific session
      setSessions(sessions.filter(s => s.id !== sessionId));
    } catch (error) {
      console.error('Failed to logout session:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnable2FA = async () => {
    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to enable 2FA
      setTwoFactorEnabled(true);
    } catch (error) {
      console.error('Failed to enable 2FA:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisable2FA = async () => {
    if (!window.confirm('Are you sure? Two-factor authentication will be disabled.')) {
      return;
    }

    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to disable 2FA
      setTwoFactorEnabled(false);
    } catch (error) {
      console.error('Failed to disable 2FA:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Two-Factor Authentication */}
      <Card>
        <CardHeader>
          <CardTitle>Two-Factor Authentication</CardTitle>
          <CardDescription>
            Add an extra layer of security to your account
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Two-Factor Authentication</p>
              <p className="text-sm text-gray-500">
                {twoFactorEnabled
                  ? 'Your account is protected with 2FA'
                  : 'Enable 2FA to secure your account'}
              </p>
            </div>
            <Badge variant={twoFactorEnabled ? 'default' : 'secondary'}>
              {twoFactorEnabled ? 'Enabled' : 'Disabled'}
            </Badge>
          </div>
          {!twoFactorEnabled ? (
            <Button onClick={handleEnable2FA} disabled={isLoading}>
              {isLoading ? 'Enabling...' : 'Enable 2FA'}
            </Button>
          ) : (
            <Button
              variant="destructive"
              onClick={handleDisable2FA}
              disabled={isLoading}
            >
              {isLoading ? 'Disabling...' : 'Disable 2FA'}
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Active Sessions */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Active Sessions</CardTitle>
              <CardDescription>
                Manage your active login sessions
              </CardDescription>
            </div>
            {sessions.length > 1 && (
              <Button
                variant="outline"
                onClick={handleLogoutAllOtherSessions}
                disabled={isLoading}
              >
                Logout Other Sessions
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {sessions.map(session => (
              <div
                key={session.id}
                className="border rounded-lg p-4 flex items-center justify-between"
              >
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold">{session.userAgent}</h4>
                    {session.isCurrent && (
                      <Badge variant="default">Current</Badge>
                    )}
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-gray-500">
                    <p>IP: {session.ipAddress}</p>
                    <p>Last active: {new Date(session.lastActivity).toLocaleString()}</p>
                  </div>
                </div>
                {!session.isCurrent && (
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleLogoutSession(session.id)}
                    disabled={isLoading}
                  >
                    Logout
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Recent Logins */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Login Activity</CardTitle>
          <CardDescription>
            Last 5 login attempts to your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="border-b pb-3 text-sm">
              <div className="flex items-center justify-between">
                <p className="font-medium">Successful Login</p>
                <Badge variant="default">Success</Badge>
              </div>
              <p className="text-gray-500 text-xs mt-1">
                Chrome on Windows • 192.168.1.1 • Today at 10:30 AM
              </p>
            </div>
            <div className="border-b pb-3 text-sm">
              <div className="flex items-center justify-between">
                <p className="font-medium">Successful Login</p>
                <Badge variant="default">Success</Badge>
              </div>
              <p className="text-gray-500 text-xs mt-1">
                Safari on macOS • 192.168.1.50 • Yesterday at 3:45 PM
              </p>
            </div>
            <div className="text-sm">
              <div className="flex items-center justify-between">
                <p className="font-medium">Failed Login Attempt</p>
                <Badge variant="destructive">Failed</Badge>
              </div>
              <p className="text-gray-500 text-xs mt-1">
                Firefox on Linux • 10.0.0.1 • 2 days ago
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* IP Whitelist */}
      <Card>
        <CardHeader>
          <CardTitle>IP Address Whitelist</CardTitle>
          <CardDescription>
            Restrict login access to specific IP addresses (optional)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800">
              When enabled, only logins from whitelisted IP addresses will be allowed.
            </p>
          </div>
          <Button variant="outline">Configure IP Whitelist</Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default SecuritySettings;
