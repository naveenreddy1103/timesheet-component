import React from 'react';
import { ChevronDown, ChevronRight, Plus, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ActivityGroup as ActivityGroupType, SubGroup, Package, Task, TimeEntry } from './types';
import { format, isSameDay, isWeekend, isBefore, startOfDay, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';

import { cn } from '@/lib/utils';


// ✅ Helper: sum only entries for the active month
export const sumEntriesInMonth = (entries: TimeEntry, monthDate: Date) => {
  const start = startOfMonth(monthDate);
  const end = endOfMonth(monthDate);
  return Object.entries(entries).reduce((sum, [dateKey, hours]) => {
    const entryDate = new Date(dateKey);
    if (isWithinInterval(entryDate, { start, end })) {
      return sum + hours;
    }
    return sum;
  }, 0);
};




interface NestedActivityGroupProps {
  group: ActivityGroupType;
  daysInRange: Date[];
  onToggleGroupCollapse: (groupId: string) => void;
  onToggleSubGroupCollapse: (groupId: string, subGroupId: string) => void;
  onTaskChange: (groupId: string, subGroupId: string, packageId: string, taskId: string, dateKey: string, value: string) => void;
  onAddTask: (groupId: string, subGroupId: string, packageId: string) => void;
  onDeleteTask: (groupId: string, subGroupId: string, packageId: string, taskId: string) => void;
  onTaskNameChange: (groupId: string, subGroupId: string, packageId: string, taskId: string, newName: string) => void;
  onTaskEditToggle: (groupId: string, subGroupId: string, packageId: string, taskId: string, isEditing: boolean) => void;
  onPinTask: (groupId: string, subGroupId: string, packageId: string, taskId: string) => void;
  onCreateOvertimeTask: (groupId: string, subGroupId: string, packageId: string, task: Task) => void;
  overtimeModeActive: boolean;
  overtimeTasks: Set<string>;
  calculateTaskTotal: (task: Task) => number;
  calculatePackageTotal: (pkg: Package) => number;
  calculateSubGroupTotal: (subGroup: SubGroup) => number;
  calculateGroupTotal: (group: ActivityGroupType) => number;
  leaveEntries?: TimeEntry;
  onLeaveEntryChange?: (dateKey: string, value: string) => void;
}

export const NestedActivityGroup: React.FC<NestedActivityGroupProps> = ({
  group,
  daysInRange,
  onToggleGroupCollapse,
  onToggleSubGroupCollapse,
  onTaskChange,
  onAddTask,
  onDeleteTask,
  onTaskNameChange,
  onTaskEditToggle,
  onPinTask,
  onCreateOvertimeTask,
  overtimeModeActive,
  overtimeTasks,
  calculateTaskTotal,
  calculatePackageTotal,
  calculateSubGroupTotal,
  calculateGroupTotal,
  leaveEntries,
  onLeaveEntryChange
}) => {
  const today = new Date();
const monthDate = daysInRange[0] ?? new Date(); // use first day in range or today
const groupTotal = calculateGroupTotal(group, monthDate);


  // Render simple Leave section
  if (group.isSimple) {
    const leaveTotal = leaveEntries ? Object.values(leaveEntries).reduce((sum, hours) => sum + hours, 0) : 0;
    
    return (
      <tr className="bg-timesheet-group-bg">
        <td className="sticky left-0 bg-timesheet-group-bg border-r border-timesheet-border p-2 pl-6">
          <span className="font-medium text-foreground">{group.name}</span>
        </td>
        <td className="p-2 text-center font-medium bg-timesheet-group-bg border-r border-timesheet-border">
          <span className="text-timesheet-total">{leaveTotal}</span>
        </td>
        {daysInRange.map(day => {
          const dateKey = format(day, 'yyyy-MM-dd');
          const isPast = isBefore(day, today) && !isSameDay(day, today);
          const isWeekendDay = isWeekend(day);
          const value = leaveEntries?.[dateKey] || '';
          
          return (
            <td key={`${group.id}-${day.toISOString()}`} className={cn(
              "bg-timesheet-group-bg border-r border-timesheet-border w-12 h-8 p-1", 
              isSameDay(day, today) && "bg-timesheet-today",
              isWeekendDay && "bg-timesheet-weekend"
            )}>
              {isWeekendDay ? (
                <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">-</div>
              ) : (
                <Input
                  type="text"
                  value={value}
                  onChange={(e) => onLeaveEntryChange?.(dateKey, e.target.value)}
                  disabled={isPast}
                  className="h-6 w-full text-xs text-center border-none bg-transparent focus:bg-background p-0"
                />
              )}
            </td>
          );
        })}
      </tr>
    );
  }
  

  return (
    <>
      {/* Main Group Header */}
      <tr className="bg-timesheet-group-bg">
        <td className="sticky left-0 bg-timesheet-group-bg border-r border-timesheet-border">
          <div className="flex items-center p-2">
            <Button 
              variant="ghost" 
              size="sm" 
              className="h-6 px-2 font-medium text-foreground hover:bg-timesheet-row-hover" 
              onClick={() => onToggleGroupCollapse(group.id)}
            >
              {group.isCollapsed ? <ChevronRight className="h-4 w-4 mr-1" /> : <ChevronDown className="h-4 w-4 mr-1" />}
              {group.name}
            </Button>
          </div>
        </td>
        <td className="p-2 text-center font-medium bg-timesheet-group-bg border-r border-timesheet-border">
          <span className="text-timesheet-total">{groupTotal}</span>
        </td>
        {daysInRange.map(day => {
          const dateKey = format(day, 'yyyy-MM-dd');
          const dailyTotal = group.subGroups?.reduce((sum, subGroup) => {
            return sum + subGroup.packages.reduce((pkgSum, pkg) => {
              return pkgSum + pkg.tasks.reduce((taskSum, task) => {
                return taskSum + (task.entries[dateKey] || 0);
              }, 0) + (pkg.entries[dateKey] || 0);
            }, 0);
          }, 0) || 0;
          
          return (
            <td key={`${group.id}-${day.toISOString()}`} className={cn("bg-timesheet-group-bg border-r border-timesheet-border text-center p-1 w-12 h-8 text-xs font-medium",
              isSameDay(day, today) && "bg-timesheet-today",
              isWeekend(day) && "bg-timesheet-weekend"
            )}>
              {dailyTotal > 0 ? dailyTotal : ''}
            </td>
          );
        })}
      </tr>

      {/* SubGroups */}
      {!group.isCollapsed && group.subGroups?.map(subGroup => {
        const subGroupTotal = calculateSubGroupTotal(subGroup);
        
        return (
          <React.Fragment key={subGroup.id}>
            {/* SubGroup Header */}
            <tr className="bg-timesheet-row-hover/30">
              <td className="sticky left-0 bg-timesheet-row-hover/30 border-r border-timesheet-border">
                <div className="flex items-center p-2 pl-6">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 px-2 font-medium text-foreground hover:bg-timesheet-row-hover" 
                    onClick={() => onToggleSubGroupCollapse(group.id, subGroup.id)}
                  >
                    {subGroup.isCollapsed ? <ChevronRight className="h-3 w-3 mr-1" /> : <ChevronDown className="h-3 w-3 mr-1" />}
                    {subGroup.name}
                  </Button>
                </div>
              </td>
              <td className="p-2 text-center font-medium bg-timesheet-row-hover/30 border-r border-timesheet-border">
                <span className="text-timesheet-total text-sm">{subGroupTotal}</span>
              </td>
              {daysInRange.map(day => {
                const dateKey = format(day, 'yyyy-MM-dd');
                const dailyTotal = subGroup.packages.reduce((sum, pkg) => {
                  return sum + pkg.tasks.reduce((taskSum, task) => {
                    return taskSum + (task.entries[dateKey] || 0);
                  }, 0) + (pkg.entries[dateKey] || 0);
                }, 0);
                
                return (
                  <td key={`${subGroup.id}-${day.toISOString()}`} className={cn("bg-timesheet-row-hover/30 border-r border-timesheet-border text-center p-1 w-12 h-8 text-xs",
                    isSameDay(day, today) && "bg-timesheet-today",
                    isWeekend(day) && "bg-timesheet-weekend"
                  )}>
                    {dailyTotal > 0 ? dailyTotal : ''}
                  </td>
                );
              })}
            </tr>

            {/* Packages */}
            {!subGroup.isCollapsed && subGroup.packages.map(pkg => {
              const packageTotal = calculatePackageTotal(pkg);
              
              return (
                <React.Fragment key={pkg.id}>
                  {/* Package Header */}
                  <tr className="hover:bg-timesheet-row-hover group/package">
                    <td className="sticky left-0 bg-background border-r border-timesheet-border">
                      <div className="flex items-center justify-between p-2 pl-12">
                        <span className="text-sm text-foreground">{pkg.name}</span>
                        <div className="opacity-0 group-hover/package:opacity-100 transition-opacity flex items-center gap-1">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 w-6 p-0 text-blue-600 hover:bg-blue-100 font-bold" 
                            onClick={() => onAddTask(group.id, subGroup.id, pkg.id)}
                            title="Add Task"
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="h-6 w-6 p-0 text-gray-400 cursor-not-allowed opacity-50" 
                            disabled
                            aria-disabled="true"
                            title="Remove task — not implemented"
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </td>
                    <td className="p-2 text-center border-r border-timesheet-border">
                      <span className="text-sm text-timesheet-total">{packageTotal}</span>
                    </td>
                    {daysInRange.map(day => (
                      <td key={`${pkg.id}-${day.toISOString()}`} className={cn("border-r border-timesheet-border w-12 h-8",
                        isSameDay(day, today) && "bg-timesheet-today",
                        isWeekend(day) && "bg-timesheet-weekend"
                      )}>
                        <span className="text-sm text-muted-foreground text-center block">-</span>
                      </td>
                    ))}
                  </tr>

                  {/* Tasks */}
                  {pkg.tasks.map(task => {
                    const taskTotal = calculateTaskTotal(task);
                    
                    return (
                      <tr 
                        key={task.id} 
                        className={cn(
                          "group/task hover:bg-timesheet-row-hover/50"
                        )}
                      >
                        <td className="sticky left-0 bg-background border-r border-timesheet-border">
                          <div className="flex items-center justify-between p-2 pl-20">
                            <div className="flex items-center gap-2 flex-1">
                              {overtimeModeActive && (
                                <button
                                  className="text-orange-500 hover:text-orange-600 transition-colors"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onCreateOvertimeTask(group.id, subGroup.id, pkg.id, task);
                                  }}
                                  title="Create overtime task"
                                >
                                  🐦‍🔥
                                </button>
                              )}
                              {task.isEditing ? (
                                <input
                                  type="text"
                                  defaultValue={task.name}
                                  className="text-sm text-foreground bg-transparent border-b border-input focus:border-primary outline-none"
                                  autoFocus
                                  onBlur={(e) => onTaskNameChange(group.id, subGroup.id, pkg.id, task.id, e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      onTaskNameChange(group.id, subGroup.id, pkg.id, task.id, e.currentTarget.value);
                                    }
                                    if (e.key === 'Escape') {
                                      onTaskEditToggle(group.id, subGroup.id, pkg.id, task.id, false);
                                    }
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                />
                              ) : (
                                <span 
                                  className="text-sm text-foreground cursor-pointer hover:bg-muted/50 px-1 py-0.5 rounded"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onTaskEditToggle(group.id, subGroup.id, pkg.id, task.id, true);
                                  }}
                                >
                                  {task.name.startsWith('OVT:') ? (
                                    <>
                                      <span className="text-orange-500 font-semibold">OVT:</span>
                                      <span className="ml-1">{task.name.substring(4)}</span>
                                    </>
                                  ) : (
                                    task.name
                                  )}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover/task:opacity-100 transition-opacity">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className={cn("h-6 w-6 p-0 hover:bg-blue-100", task.isPinned ? "text-blue-600" : "text-gray-400")} 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPinTask(group.id, subGroup.id, pkg.id, task.id);
                                }}
                                title={task.isPinned ? "Unpin task" : "Pin task to top"}
                              >
                                📌
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                className="h-6 w-6 p-0 text-red-600 hover:bg-red-100" 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteTask(group.id, subGroup.id, pkg.id, task.id);
                                }}
                                title="Remove task"
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </td>
                        <td className="p-2 text-center border-r border-timesheet-border">
                          <span className="text-sm text-muted-foreground">-</span>
                        </td>
                        {daysInRange.map(day => {
                          const dateKey = format(day, 'yyyy-MM-dd');
                          const isToday = isSameDay(day, today);
                          const isWeekendDay = isWeekend(day);
                          const isPastDate = isBefore(day, startOfDay(today));
                          const value = task.entries[dateKey] || '';
                          
                          return (
                            <td key={`${task.id}-${dateKey}`} className={cn("border-r border-timesheet-border w-12 h-8 p-0",
                              isToday && "bg-timesheet-today",
                              isWeekendDay && "bg-timesheet-weekend"
                            )}>
                              {isWeekendDay ? (
                                <div className="flex items-center justify-center h-full text-muted-foreground text-sm">-</div>
                              ) : (
                                <input 
                                  type="text" 
                                  value={value} 
                                  onChange={(e) => onTaskChange(group.id, subGroup.id, pkg.id, task.id, dateKey, e.target.value)}
                                  disabled={isPastDate}
                                  className={cn(
                                    "w-full h-full text-center text-xs bg-transparent border-none outline-none",
                                    "hover:bg-timesheet-row-hover/50 focus:bg-background focus:ring-1 focus:ring-timesheet-input-focus",
                                    "transition-all duration-150",
                                    isPastDate && "opacity-50 cursor-not-allowed bg-gray-100"
                                  )}
                                  placeholder=""
                                  onClick={(e) => e.stopPropagation()}
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </React.Fragment>
              );
            })}
          </React.Fragment>
        );
      })}
    </>
  );
};
