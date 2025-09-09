import React, { useState, useMemo, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWeekend, getDay, isBefore, startOfDay } from 'date-fns';

import { Calendar, ChevronLeft, ChevronRight, FileDown, FileText, Save, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import * as XLSX from 'xlsx';
import { cn } from '@/lib/utils';
import { UserProfile } from './timesheet/UserProfile';
import { NestedActivityGroup, sumEntriesInMonth } from './timesheet/NestedActivityGroup';
import { ActivityGroup as ActivityGroupType, SubGroup, Package, Task, UserProfile as UserProfileType, TimeEntry, ActivityGroup } from './timesheet/types';
import { useToast } from '@/hooks/use-toast';



const TimeJournal: React.FC = () => {
  const {
    toast
  } = useToast();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [startDate, setStartDate] = useState(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState(endOfMonth(new Date()));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [overtimeTasks, setOvertimeTasks] = useState<Set<string>>(new Set());
  const [overtimeModeActive, setOvertimeModeActive] = useState(false);



  // User profile data
  const [user] = useState<UserProfileType>({
    name: 'Guruprasad Morasa',
    avatar: undefined,
    email: 'guruprasad.morasa@company.com'
  });

  // Activity groups loaded from JSON
  const [activityGroups, setActivityGroups] = useState<ActivityGroupType[]>([]);
  const [leaveEntries, setLeaveEntries] = useState<TimeEntry>({});

  // Load initial data from JSON
  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch('/timesheet-data.json');
        const data = await response.json();
        setActivityGroups(data.activityGroups);
      } catch (error) {
        console.error('Failed to load timesheet data:', error);
        // Fallback to default data if JSON fails to load
        setActivityGroups([{
          id: 'leave',
          name: 'Leave',
          isCollapsed: false,
          isSimple: true
        }]);
      }
    };
    loadData();
  }, []);
  const today = new Date();

  // Get all days in the current range
  const daysInRange = useMemo(() => {
    return eachDayOfInterval({
      start: startDate,
      end: endDate
    });
  }, [startDate, endDate]);



  // pick first day in range or fallback to today
const monthDate = daysInRange[0] ?? new Date();

  // Calculate totals for new nested structure
  const calculateTaskTotal = (task: Task, monthDate: Date) => {
    return sumEntriesInMonth(task.entries, monthDate)
  };

  const calculatePackageTotal = (pkg: Package, monthDate: Date) => {
    const taskSum = pkg.tasks.reduce((sum, task) => sum + calculateTaskTotal(task, monthDate), 0);
    const pkgSum = sumEntriesInMonth(pkg.entries, monthDate);
    return taskSum + pkgSum;
  };

  const calculateSubGroupTotal = (subGroup: SubGroup, monthDate: Date) => {
    return subGroup.packages.reduce((sum, pkg) => sum + calculatePackageTotal(pkg, monthDate), 0);
  };

  const calculateGroupTotal = (group: ActivityGroup, monthDate: Date) => {
    if (group.isSimple) return 0; // Leave handled separately
    return group.subGroups?.reduce((sum, subGroup) => sum + calculateSubGroupTotal(subGroup, monthDate), 0) || 0;
  };

  const grandTotal = activityGroups.reduce(
  (sum, group) => sum + calculateGroupTotal(group, monthDate),
  0
);


  const expectedHours = daysInRange.reduce((sum, day) => {
    return sum + (isWeekend(day) ? 0 : 8);
  }, 0);


  // Handle task changes for new nested structure
  const handleTaskChange = (groupId: string, subGroupId: string, packageId: string, taskId: string, dateKey: string, value: string) => {
    const numValue = parseFloat(value) || 0;
    setActivityGroups(prev => {
      const updated = prev.map(group => {
        if (group.id === groupId && group.subGroups) {
          return {
            ...group,
            subGroups: group.subGroups.map(subGroup => {
              if (subGroup.id === subGroupId) {
                return {
                  ...subGroup,
                  packages: subGroup.packages.map(pkg => {
                    if (pkg.id === packageId) {
                      return {
                        ...pkg,
                        tasks: pkg.tasks.map(task => {
                          if (task.id === taskId) {
                            return {
                              ...task,
                              entries: {
                                ...task.entries,
                                [dateKey]: numValue
                              }
                            };
                          }
                          return task;
                        })
                      };
                    }
                    return pkg;
                  })
                };
              }
              return subGroup;
            })
          };
        }
        return group;
      });
      return updated;
    });
    setHasUnsavedChanges(true);
  };

  // Handle group collapse/expand
  const handleToggleGroupCollapse = (groupId: string) => {
    setActivityGroups(prev => prev.map(group => group.id === groupId ? {
      ...group,
      isCollapsed: !group.isCollapsed
    } : group));
  };

  // Handle subgroup collapse/expand
  const handleToggleSubGroupCollapse = (groupId: string, subGroupId: string) => {
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => subGroup.id === subGroupId ? {
            ...subGroup,
            isCollapsed: !subGroup.isCollapsed
          } : subGroup)
        };
      }
      return group;
    }));
  };

  // Handle add task
  const handleAddTask = (groupId: string, subGroupId: string, packageId: string) => {
    const newTask: Task = {
      id: `task-${Date.now()}`,
      name: `task `,
      entries: {},
      isEditing: true
    };
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => {
            if (subGroup.id === subGroupId) {
              return {
                ...subGroup,
                packages: subGroup.packages.map(pkg => pkg.id === packageId ? {
                  ...pkg,
                  tasks: [...pkg.tasks, newTask]
                } : pkg)
              };
            }
            return subGroup;
          })
        };
      }
      return group;
    }));
    setHasUnsavedChanges(true);
  };

  // Handle delete task
  const handleDeleteTask = (groupId: string, subGroupId: string, packageId: string, taskId: string) => {
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => {
            if (subGroup.id === subGroupId) {
              return {
                ...subGroup,
                packages: subGroup.packages.map(pkg => pkg.id === packageId ? {
                  ...pkg,
                  tasks: pkg.tasks.filter(t => t.id !== taskId)
                } : pkg)
              };
            }
            return subGroup;
          })
        };
      }
      return group;
    }));
    setHasUnsavedChanges(true);
  };

  // Handle task name change
  const handleTaskNameChange = (groupId: string, subGroupId: string, packageId: string, taskId: string, newName: string) => {
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => {
            if (subGroup.id === subGroupId) {
              return {
                ...subGroup,
                packages: subGroup.packages.map(pkg => {
                  if (pkg.id === packageId) {
                    return {
                      ...pkg,
                      tasks: pkg.tasks.map(task => task.id === taskId ? {
                        ...task,
                        name: newName,
                        isEditing: false
                      } : task)
                    };
                  }
                  return pkg;
                })
              };
            }
            return subGroup;
          })
        };
      }
      return group;
    }));
    setHasUnsavedChanges(true);
  };

  // Handle task editing toggle
  const handleTaskEditToggle = (groupId: string, subGroupId: string, packageId: string, taskId: string, isEditing: boolean) => {
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => {
            if (subGroup.id === subGroupId) {
              return {
                ...subGroup,
                packages: subGroup.packages.map(pkg => {
                  if (pkg.id === packageId) {
                    return {
                      ...pkg,
                      tasks: pkg.tasks.map(task => task.id === taskId ? {
                        ...task,
                        isEditing
                      } : task)
                    };
                  }
                  return pkg;
                })
              };
            }
            return subGroup;
          })
        };
      }
      return group;
    }));
  };

  // Handle pin task (move to top of task list)
  const handlePinTask = (groupId: string, subGroupId: string, packageId: string, taskId: string) => {
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => {
            if (subGroup.id === subGroupId) {
              return {
                ...subGroup,
                packages: subGroup.packages.map(pkg => {
                  if (pkg.id === packageId) {
                    const taskToPin = pkg.tasks.find(t => t.id === taskId);
                    if (taskToPin) {
                      const otherTasks = pkg.tasks.filter(t => t.id !== taskId);
                      const updatedTask = {
                        ...taskToPin,
                        isPinned: !taskToPin.isPinned
                      };

                      // Sort tasks: pinned tasks first, then regular tasks
                      const allTasks = [updatedTask, ...otherTasks];
                      const sortedTasks = [...allTasks.filter(t => t.isPinned), ...allTasks.filter(t => !t.isPinned)];
                      return {
                        ...pkg,
                        tasks: sortedTasks
                      };
                    }
                  }
                  return pkg;
                })
              };
            }
            return subGroup;
          })
        };
      }
      return group;
    }));
    setHasUnsavedChanges(true);
  };

  // Navigation functions
  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setStartDate(startOfMonth(today));
    setEndDate(endOfMonth(today));
  };
  const goToPreviousMonth = () => {
    const prevMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
    setCurrentDate(prevMonth);
    setStartDate(startOfMonth(prevMonth));
    setEndDate(endOfMonth(prevMonth));
  };
  const goToNextMonth = () => {
    const nextMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1);
    setCurrentDate(nextMonth);
    setStartDate(startOfMonth(nextMonth));
    setEndDate(endOfMonth(nextMonth));
  };

  // Overtime functionality
  const handleOvertimeToggle = () => {
    setOvertimeModeActive(!overtimeModeActive);
    toast({
      title: overtimeModeActive ? "Overtime Mode Disabled" : "Overtime Mode Enabled",
      description: overtimeModeActive ? "Fire symbols hidden from all tasks." : "Click the fire symbol next to any task to create an overtime task."
    });
  };

  // Handle creating OVT task when fire symbol is clicked
  const handleCreateOvertimeTask = (groupId: string, subGroupId: string, packageId: string, originalTask: Task) => {
    const overtimeTask: Task = {
      id: `ovt-${originalTask.id}-${Date.now()}`,
      name: `OVT: ${originalTask.name}`,
      entries: {},
      isEditing: false
    };
    setActivityGroups(prev => prev.map(group => {
      if (group.id === groupId && group.subGroups) {
        return {
          ...group,
          subGroups: group.subGroups.map(subGroup => {
            if (subGroup.id === subGroupId) {
              return {
                ...subGroup,
                packages: subGroup.packages.map(pkg => {
                  if (pkg.id === packageId) {
                    const taskIndex = pkg.tasks.findIndex(t => t.id === originalTask.id);
                    const newTasks = [...pkg.tasks];
                    newTasks.splice(taskIndex + 1, 0, overtimeTask);
                    return {
                      ...pkg,
                      tasks: newTasks
                    };
                  }
                  return pkg;
                })
              };
            }
            return subGroup;
          })
        };
      }
      return group;
    }));
    setHasUnsavedChanges(true);
  };

  // Handle leave entry change
  const handleLeaveEntryChange = (dateKey: string, value: string) => {
    // Allow empty string or convert to number
    if (value === '') {
      setLeaveEntries(prev => ({
        ...prev,
        [dateKey]: 0
      }));
    } else {
      const numValue = parseFloat(value);
      if (!isNaN(numValue) && numValue >= 0) {
        setLeaveEntries(prev => ({
          ...prev,
          [dateKey]: numValue
        }));
      }
    }
    setHasUnsavedChanges(true);
  };

  // Save/Cancel functions
  const handleSave = async () => {
    // Validate that we have reasonable hours
    if (grandTotal > expectedHours * 1.5) {
      toast({
        title: "Warning",
        description: "Total hours significantly exceed expected hours. Please review your entries.",
        variant: "destructive"
      });
      return;
    }
    try {
      const saveData = {
        savedData: {
          lastSaved: new Date().toISOString(),
          activityGroups,
          leaveEntries,
          totalHours: grandTotal,
          overtimeTasks: Array.from(overtimeTasks)
        }
      };

      // In a real app, you'd save to backend. For now, we'll download as JSON.
      const dataStr = JSON.stringify(saveData, null, 2);
      const dataBlob = new Blob([dataStr], {
        type: 'application/json'
      });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `timesheet-save-${format(new Date(), 'yyyy-MM-dd')}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      setHasUnsavedChanges(false);
      toast({
        title: "Success",
        description: "Timesheet saved successfully!"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save timesheet data.",
        variant: "destructive"
      });
    }
  };
  const handleCancel = () => {
    // Reset to initial state or last saved state
    setHasUnsavedChanges(false);
    toast({
      title: "Changes discarded",
      description: "All unsaved changes have been discarded."
    });
  };

  // Export functions
  const exportToExcel = () => {
    const headers = ['Activity', 'Total', ...daysInRange.map(day => format(day, 'dd'))];
    const dayNames = ['', '', ...daysInRange.map(day => format(day, 'EEE'))];
    const data = [dayNames, headers, [`${grandTotal} / 176`, expectedHours, ...daysInRange.map(day => isWeekend(day) ? 0 : 8)]];

    // Add group data for new nested structure
    activityGroups.forEach(group => {
      // Add group header
      data.push([group.name.toUpperCase(), calculateGroupTotal(group), ...Array(daysInRange.length).fill('')]);

      // Add subgroups and packages
      if (group.subGroups) {
        group.subGroups.forEach(subGroup => {
          data.push([`  ${subGroup.name}`, calculateSubGroupTotal(subGroup), ...Array(daysInRange.length).fill('')]);
          subGroup.packages.forEach(pkg => {
            data.push([`    ${pkg.name}`, calculatePackageTotal(pkg), ...daysInRange.map(day => {
              const dateKey = format(day, 'yyyy-MM-dd');
              return pkg.entries[dateKey] || '';
            })]);
            pkg.tasks.forEach(task => {
              data.push([`      ${task.name}`, calculateTaskTotal(task), ...daysInRange.map(day => {
                const dateKey = format(day, 'yyyy-MM-dd');
                return task.entries[dateKey] || '';
              })]);
            });
          });
        });
      }
    });
    const ws = XLSX.utils.aoa_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Timesheet');
    XLSX.writeFile(wb, `timesheet-${format(startDate, 'yyyy-MM')}.xlsx`);
  };
  const exportToPDF = () => {
    toast({
      title: "Coming Soon",
      description: "PDF export functionality is under development."
    });
  };

  // Day name helpers
  const getDayName = (day: Date) => {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return dayNames[getDay(day)];
  };
  
  return <div className="h-screen flex flex-col bg-background">
    {/* User Profile Header */}
    <UserProfile user={user} onProfileClick={() => console.log('Profile clicked')} onSettingsClick={() => console.log('Settings clicked')} onLogoutClick={() => console.log('Logout clicked')} />

    {/* Main Content */}
    <div className="flex-1 flex flex-col mx-5">
      {/* Toolbar */}
      <div className="flex items-center justify-between p-4 border-b border-timesheet-border bg-background">
        <div className="flex items-center gap-4">
          <Button variant="outline" size="sm" onClick={goToToday}>
            Today
          </Button>

          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={goToPreviousMonth}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={goToNextMonth}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <Calendar className="h-4 w-4 mr-1" />
                  {format(startDate, 'MMMM d, yyyy')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <CalendarComponent mode="single" selected={startDate} onSelect={date => date && setStartDate(date)} disabled={date => date.getMonth() !== currentDate.getMonth() || date.getFullYear() !== currentDate.getFullYear()} className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <Calendar className="h-4 w-4 mr-1" />
                  {format(endDate, 'MMMM d, yyyy')}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <CalendarComponent mode="single" selected={endDate} onSelect={date => date && setEndDate(date)} disabled={date => date.getMonth() !== currentDate.getMonth() || date.getFullYear() !== currentDate.getFullYear()} className="p-3 pointer-events-auto" />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleOvertimeToggle}>
            Overtime
          </Button>

          <Button variant="outline" size="sm" onClick={exportToExcel}>
            <FileDown className="h-4 w-4 mr-1" />
            Excel
          </Button>

          {hasUnsavedChanges && <div className="flex items-center gap-2 ml-4">
            <Button variant="outline" size="sm" onClick={handleCancel}>
              <RotateCcw className="h-4 w-4 mr-1" />
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave}>
              <Save className="h-4 w-4 mr-1" />
              Save
            </Button>
          </div>}
        </div>
      </div>

      {/* Timesheet Table */}
      <div className="flex-1">
        <div>
          <table className="w-full border-collapse bg-background text-sm">
            {/* Sticky Header */}
            <thead className="sticky top-0 bg-timesheet-header z-10">
              <tr>
                <th className="sticky left-0 bg-timesheet-header border-r border-timesheet-border text-left p-2 min-w-[200px] font-medium text-foreground">
                  Activities
                </th>
                <th className="bg-timesheet-header border-r border-timesheet-border text-center p-2 w-16 font-medium text-foreground">
                  Σ
                </th>
                {daysInRange.map(day => <th key={format(day, 'yyyy-MM-dd')} className={cn("bg-timesheet-header border-r border-timesheet-border text-center p-1 w-12 font-medium text-xs", isSameDay(day, today) && "bg-timesheet-today", isWeekend(day) && "bg-timesheet-weekend")}>
                  <div className="flex flex-col">
                    <span className="text-xs font-medium">{getDayName(day)}</span>
                    <span className="text-xs">{format(day, 'dd')}</span>
                  </div>
                </th>)}
              </tr>
            </thead>

            <tbody>
              {/* Summary Row */}
              <tr className="bg-timesheet-group-bg border-b-2 border-timesheet-border">
                <td className="sticky left-0 bg-timesheet-group-bg border-r border-timesheet-border p-2 font-medium">
                  <span className="text-timesheet-total"></span>
                  {/* <span className="text-timesheet-total">{grandTotal} / 176</span> */}
                </td>
                <td className="bg-timesheet-group-bg border-r border-timesheet-border text-center p-2 font-medium">
                  <span className="text-timesheet-total">{grandTotal}/{expectedHours}</span>
                </td>
                {daysInRange.map(day => {
                  const dateKey = format(day, 'yyyy-MM-dd');
                  const dailyTotal = activityGroups.reduce((daySum, group) => {
                    if (group.isSimple) return daySum;
                    return daySum + (group.subGroups?.reduce((subSum, subGroup) => {
                      return subSum + subGroup.packages.reduce((pkgSum, pkg) => {
                        return pkgSum + pkg.tasks.reduce((taskSum, task) => {
                          return taskSum + (task.entries[dateKey] || 0);
                        }, 0) + (pkg.entries[dateKey] || 0);
                      }, 0);
                    }, 0) || 0);
                  }, 0);
                  return <td key={`summary-${dateKey}`} className={cn("bg-timesheet-group-bg border-r border-timesheet-border text-center p-2 text-sm font-medium", isSameDay(day, today) && "bg-timesheet-today", isWeekend(day) && "bg-timesheet-weekend")}>
                    {isWeekend(day) ? '-' : dailyTotal || ''}
                  </td>;
                })}
              </tr>

              {/* Activity Groups */}
              {activityGroups.map(group => <NestedActivityGroup key={group.id} group={group}
                daysInRange={daysInRange} onToggleGroupCollapse={handleToggleGroupCollapse}
                onToggleSubGroupCollapse={handleToggleSubGroupCollapse}
                onTaskChange={handleTaskChange} onAddTask={handleAddTask} onDeleteTask={handleDeleteTask}
                onTaskNameChange={handleTaskNameChange} onTaskEditToggle={handleTaskEditToggle}
                onPinTask={handlePinTask} onCreateOvertimeTask={handleCreateOvertimeTask}
                overtimeModeActive={overtimeModeActive} overtimeTasks={overtimeTasks}
                calculateTaskTotal={calculateTaskTotal} calculatePackageTotal={calculatePackageTotal}
                calculateSubGroupTotal={calculateSubGroupTotal} calculateGroupTotal={calculateGroupTotal}
                leaveEntries={leaveEntries} onLeaveEntryChange={handleLeaveEntryChange} />)
                }
            </tbody>
          </table>
        </div>
      </div>

      {/* Save notification */}
      {hasUnsavedChanges && <div className="fixed bottom-4 right-4 bg-warning-bg border border-timesheet-border rounded-lg p-3 shadow-lg">
        <p className="text-sm text-foreground mb-2">Save changes before leaving</p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleCancel}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSave}>
            Save
          </Button>
        </div>
      </div>}
    </div>
  </div>;
};
export default TimeJournal;