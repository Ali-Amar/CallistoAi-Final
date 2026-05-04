/**
 * Team Management Component
 * Handles team member management and roles
 */

import React, { useState, useEffect } from 'react';
import axios from 'axios';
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
import { format } from 'date-fns';

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'developer' | 'viewer' | 'editor';
  avatar?: string;
  joinedAt: string;
  status: 'active' | 'inactive' | 'pending';
}

interface TeamManagementProps {
  onMemberAdded?: (member: TeamMember) => void;
  onMemberRemoved?: (memberId: string) => void;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

/**
 * Team Management Component
 */
export const TeamManagement: React.FC<TeamManagementProps> = ({ onMemberAdded, onMemberRemoved }) => {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'developer' | 'viewer' | 'editor'>('developer');

  const roles = [
    { value: 'admin', label: 'Admin', color: 'bg-red-100 text-red-800' },
    { value: 'developer', label: 'Developer', color: 'bg-blue-100 text-blue-800' },
    { value: 'editor', label: 'Editor', color: 'bg-purple-100 text-purple-800' },
    { value: 'viewer', label: 'Viewer', color: 'bg-gray-100 text-gray-800' },
  ];

  useEffect(() => {
    loadTeamMembers();
  }, []);

  const loadTeamMembers = async () => {
    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to fetch team members
      setMembers([]);
    } catch (error) {
      console.error('Failed to load team members:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInviteMember = async () => {
    if (!inviteEmail.trim()) return;

    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to invite team member
      const newMember: TeamMember = {
        id: `member_${Date.now()}`,
        email: inviteEmail,
        name: inviteEmail.split('@')[0],
        role: inviteRole,
        joinedAt: new Date().toISOString(),
        status: 'pending',
      };

      setMembers([...members, newMember]);
      onMemberAdded?.(newMember);
      setInviteEmail('');
      setInviteRole('developer');
      setShowInviteDialog(false);
    } catch (error) {
      console.error('Failed to invite member:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!window.confirm('Are you sure you want to remove this team member?')) {
      return;
    }

    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to remove team member
      setMembers(members.filter(m => m.id !== memberId));
      onMemberRemoved?.(memberId);
    } catch (error) {
      console.error('Failed to remove member:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateRole = async (memberId: string, newRole: TeamMember['role']) => {
    try {
      setIsLoading(true);
      // TODO: Implement backend endpoint to update member role
      setMembers(
        members.map(m => (m.id === memberId ? { ...m, role: newRole } : m))
      );
    } catch (error) {
      console.error('Failed to update role:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>
                Manage team members and their roles
              </CardDescription>
            </div>
            <Button onClick={() => setShowInviteDialog(true)}>
              Invite Member
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500">No team members yet</p>
              <p className="text-sm text-gray-400 mt-1">
                Invite team members to collaborate
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {members.map(member => (
                <div
                  key={member.id}
                  className="border rounded-lg p-4 flex items-center justify-between"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold">{member.name}</h4>
                      <Badge variant="outline">{member.email}</Badge>
                      <Badge variant={member.status === 'active' ? 'default' : 'secondary'}>
                        {member.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      Joined {format(new Date(member.joinedAt), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={member.role}
                      onChange={e => handleUpdateRole(member.id, e.target.value as TeamMember['role'])}
                      disabled={isLoading}
                      className="px-3 py-2 border rounded-md text-sm"
                    >
                      {roles.map(role => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleRemoveMember(member.id)}
                      disabled={isLoading}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Team Member</DialogTitle>
            <DialogDescription>
              Send an invitation to a team member
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Email Address</label>
              <Input
                type="email"
                placeholder="member@example.com"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                className="mt-1"
              />
            </div>

            <div>
              <label className="text-sm font-medium">Role</label>
              <select
                value={inviteRole}
                onChange={e => setInviteRole(e.target.value as 'developer' | 'viewer' | 'editor')}
                className="w-full px-3 py-2 border rounded-md mt-1"
              >
                {roles
                  .filter(r => r.value !== 'admin')
                  .map(role => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
              </select>
            </div>

            <div className="flex gap-2">
              <Button
                onClick={handleInviteMember}
                disabled={isLoading || !inviteEmail.trim()}
              >
                {isLoading ? 'Sending...' : 'Send Invitation'}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowInviteDialog(false)}
                disabled={isLoading}
              >
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default TeamManagement;
