import React from 'react';
import { Search, User, Settings, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { UserProfile as UserProfileType } from './types';
interface UserProfileProps {
  user: UserProfileType;
  onProfileClick?: () => void;
  onSettingsClick?: () => void;
  onLogoutClick?: () => void;
}
export const UserProfile: React.FC<UserProfileProps> = ({
  user,
  onProfileClick,
  onSettingsClick,
  onLogoutClick
}) => {
  return <div className="flex items-center justify-between p-4 bg-background border-b border-timesheet-border">
      
      
      {/* <div className="flex items-center gap-2 text-sm text-text-secondary">
        <Button variant="ghost" size="sm" className="h-8 px-3">
          Overtime
        </Button>
        <Button variant="ghost" size="sm" className="h-8 px-3">
          Prefill
        </Button>
      </div> */}
    </div>;
};