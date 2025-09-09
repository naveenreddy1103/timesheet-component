export interface TimeEntry {
  [dateKey: string]: number;
}

export interface Task {
  id: string;
  name: string;
  entries: TimeEntry;
  isEditing?: boolean;
  isPinned?: boolean;
}

export interface Package {
  id: string;
  name: string;
  entries: TimeEntry;
  tasks: Task[];
  isCollapsed?: boolean;
}

export interface SubGroup {
  id: string;
  name: string;
  isCollapsed: boolean;
  packages: Package[];
}

export interface ActivityGroup {
  id: string;
  name: string;
  isCollapsed: boolean;
  subGroups?: SubGroup[];
  isSimple?: boolean; // for Leave section
}

export interface UserProfile {
  name: string;
  avatar?: string;
  email?: string;
}

// Legacy interfaces for backward compatibility
export interface SubTask {
  id: string;
  name: string;
  entries: TimeEntry;
  isEditing?: boolean;
}

export interface Activity {
  id: string;
  name: string;
  entries: TimeEntry;
  isEditing?: boolean;
  subTasks?: SubTask[];
}