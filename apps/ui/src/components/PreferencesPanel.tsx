/**
 * User Preferences Panel Component
 * Manages user theme, language, and notification preferences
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
import { useUser } from '@/context/UserContext';

interface Preferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  timezone: string;
  notifications: {
    email: boolean;
    slack: boolean;
    builds: boolean;
    tests: boolean;
    deployments: boolean;
  };
}

/**
 * User Preferences Panel Component
 */
export const PreferencesPanel: React.FC = () => {
  const { user } = useUser();
  const [isSaving, setIsSaving] = useState(false);
  const [preferences, setPreferences] = useState<Preferences>({
    theme: 'system',
    language: 'en',
    timezone: 'UTC',
    notifications: {
      email: true,
      slack: false,
      builds: true,
      tests: true,
      deployments: true,
    },
  });

  const handleThemeChange = (theme: 'light' | 'dark' | 'system') => {
    setPreferences(prev => ({ ...prev, theme }));
  };

  const handleLanguageChange = (language: string) => {
    setPreferences(prev => ({ ...prev, language }));
  };

  const handleTimezoneChange = (timezone: string) => {
    setPreferences(prev => ({ ...prev, timezone }));
  };

  const handleNotificationToggle = (key: keyof Preferences['notifications']) => {
    setPreferences(prev => ({
      ...prev,
      notifications: {
        ...prev.notifications,
        [key]: !prev.notifications[key],
      },
    }));
  };

  const handleSave = async () => {
    try {
      setIsSaving(true);
      // TODO: Implement backend endpoint to save preferences
      console.log('Saving preferences:', preferences);
    } catch (error) {
      console.error('Failed to save preferences:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Theme Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Theme Preferences</CardTitle>
          <CardDescription>Choose your preferred appearance</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            {(['light', 'dark', 'system'] as const).map(theme => (
              <label key={theme} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="radio"
                  name="theme"
                  value={theme}
                  checked={preferences.theme === theme}
                  onChange={() => handleThemeChange(theme)}
                  className="w-4 h-4"
                />
                <span className="text-sm capitalize">
                  {theme === 'system' ? 'System (automatic)' : theme}
                </span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Language & Timezone */}
      <Card>
        <CardHeader>
          <CardTitle>Regional Settings</CardTitle>
          <CardDescription>Set your language and timezone</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium">Language</label>
            <select
              value={preferences.language}
              onChange={e => handleLanguageChange(e.target.value)}
              className="w-full px-3 py-2 border rounded-md mt-1"
            >
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
              <option value="de">German</option>
              <option value="ja">Japanese</option>
              <option value="zh">Chinese</option>
            </select>
          </div>
          <div>
            <label className="text-sm font-medium">Timezone</label>
            <select
              value={preferences.timezone}
              onChange={e => handleTimezoneChange(e.target.value)}
              className="w-full px-3 py-2 border rounded-md mt-1"
            >
              <option value="UTC">UTC</option>
              <option value="EST">Eastern Time</option>
              <option value="CST">Central Time</option>
              <option value="MST">Mountain Time</option>
              <option value="PST">Pacific Time</option>
              <option value="GMT">GMT</option>
              <option value="IST">India Standard Time</option>
              <option value="JST">Japan Standard Time</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Notifications</CardTitle>
          <CardDescription>Manage how you receive notifications</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="flex items-center gap-3 cursor-pointer mb-4">
              <input
                type="checkbox"
                checked={preferences.notifications.email}
                onChange={() => handleNotificationToggle('email')}
                className="w-4 h-4"
              />
              <span className="text-sm">Email Notifications</span>
            </label>
          </div>
          <div className="pl-7 space-y-3 border-l">
            {(['builds', 'tests', 'deployments'] as const).map(type => (
              <label key={type} className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={preferences.notifications[type]}
                  onChange={() => handleNotificationToggle(type)}
                  className="w-4 h-4"
                  disabled={!preferences.notifications.email}
                />
                <span className="text-sm capitalize">
                  {type}
                  {!preferences.notifications.email && ' (email disabled)'}
                </span>
              </label>
            ))}
          </div>

          <div className="pt-2 border-t">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.notifications.slack}
                onChange={() => handleNotificationToggle('slack')}
                className="w-4 h-4"
              />
              <span className="text-sm">Slack Notifications</span>
            </label>
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={isSaving} className="w-full">
        {isSaving ? 'Saving...' : 'Save Preferences'}
      </Button>
    </div>
  );
};

export default PreferencesPanel;
