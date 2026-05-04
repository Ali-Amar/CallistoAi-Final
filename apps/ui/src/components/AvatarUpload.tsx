/**
 * Avatar Upload Component
 * Handles user avatar upload and preview
 */

import React, { useState, useRef } from 'react';
import axios from 'axios';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useUser } from '@/context/UserContext';

interface AvatarUploadProps {
  onSuccess?: (avatarUrl: string) => void;
  onError?: (error: string) => void;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

/**
 * Avatar Upload Component
 */
export const AvatarUpload: React.FC<AvatarUploadProps> = ({ onSuccess, onError }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const { user, updateProfile } = useUser();

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      onError?.('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      onError?.('File size must be less than 5MB');
      return;
    }

    try {
      setIsLoading(true);

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setPreview(result);

        // In a real implementation, upload to server
        // For now, use data URL directly
        updateProfile({ avatar: result })
          .then(() => {
            onSuccess?.(result);
          })
          .catch(err => {
            onError?.(err instanceof Error ? err.message : 'Upload failed');
          })
          .finally(() => {
            setIsLoading(false);
          });
      };
      reader.readAsDataURL(file);
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'Upload failed');
      setIsLoading(false);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase();

  const displayAvatar = preview || user.avatar;

  return (
    <div className="flex flex-col items-center gap-4">
      <Avatar className="h-24 w-24">
        <AvatarImage src={displayAvatar} alt={user.name} />
        <AvatarFallback className="text-xl">{initials}</AvatarFallback>
      </Avatar>

      <div className="flex flex-col items-center gap-2">
        <Button
          onClick={handleUploadClick}
          disabled={isLoading}
          variant="outline"
        >
          {isLoading ? 'Uploading...' : 'Upload Avatar'}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileSelect}
          className="hidden"
        />
        <p className="text-xs text-gray-500">
          Max 5MB, PNG/JPG/GIF
        </p>
      </div>
    </div>
  );
};

export default AvatarUpload;
