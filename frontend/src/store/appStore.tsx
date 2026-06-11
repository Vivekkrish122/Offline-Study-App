import React, { createContext, useContext, useState, useEffect } from 'react';

export interface Task {
  id: string;
  name: string;
  chapterId: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'DONE';
  version: number;
  deleted: boolean;
}

export interface Chapter {
  id: string;
  name: string;
  subjectId: string;
}

export interface Subject {
  id: string;
  name: string;
}

export interface Session {
  id: string;
  status: 'completed' | 'failed';
  duration: number; // in minutes
  reason?: 'give_up' | 'app_switch';
  timestamp: string;
}

export interface SyncOperation {
  operationId: string;
  deviceId: string;
  entityId: string;
  type: 'UPDATE_TASK' | 'DELETE_TASK' | 'COMPLETE_SESSION';
  payload: any;
  version: number;
}

export interface AppState {
  studentId: string;
  coins: number;
  streak: number;
  focusMinutes: number;
  tasks: Record<string, Task>;
  chapters: Record<string, Chapter>;
  subjects: Record<string, Subject>;
  sessions: Record<string, Session>;
}

interface ActiveSession {
  id: string;
  duration: number; // in minutes
  startTime: number; // timestamp
}

interface AppStoreContextType {
  deviceId: string;
  isOnline: boolean;
  state: AppState;
  pendingOperations: SyncOperation[];
  activeSession: ActiveSession | null;
  toggleOnline: () => void;
  startSession: (duration: number) => void;
  completeSession: () => void;
  giveUpSession: (reason: 'give_up' | 'app_switch') => void;
  updateTaskStatus: (taskId: string, status: Task['status']) => void;
  deleteTask: (taskId: string) => void;
  clearPendingOps: (syncedOpIds: string[]) => void;
  applyServerState: (serverState: AppState) => void;
}

const AppStoreContext = createContext<AppStoreContextType | undefined>(undefined);

// Initial default state seeded for offline client if local storage is empty
const INITIAL_SEEDED_STATE: AppState = {
  studentId: "student-1",
  coins: 0,
  streak: 0,
  focusMinutes: 0,
  subjects: {
    "sub-math": { "id": "sub-math", "name": "Mathematics" },
    "sub-phys": { "id": "sub-phys", "name": "Physics" }
  },
  chapters: {
    "ch-algebra": { "id": "ch-algebra", "name": "Algebra", "subjectId": "sub-math" },
    "ch-calculus": { "id": "ch-calculus", "name": "Calculus", "subjectId": "sub-math" },
    "ch-mechanics": { "id": "ch-mechanics", "name": "Mechanics", "subjectId": "sub-phys" },
    "ch-electromagnetism": { "id": "ch-electromagnetism", "name": "Electromagnetism", "subjectId": "sub-phys" }
  },
  tasks: {
    "t-quadratic": { "id": "t-quadratic", "name": "Solve quadratic equations exercise", "chapterId": "ch-algebra", "status": "NOT_STARTED", "version": 1, "deleted": false },
    "t-complex": { "id": "t-complex", "name": "Review complex numbers notes", "chapterId": "ch-algebra", "status": "NOT_STARTED", "version": 1, "deleted": false },
    "t-limits": { "id": "t-limits", "name": "Practice limits problems", "chapterId": "ch-calculus", "status": "NOT_STARTED", "version": 1, "deleted": false },
    "t-derivatives": { "id": "t-derivatives", "name": "Derivatives worksheets", "chapterId": "ch-calculus", "status": "NOT_STARTED", "version": 1, "deleted": false },
    "t-newton": { "id": "t-newton", "name": "Solve Newton's laws problems", "chapterId": "ch-mechanics", "status": "NOT_STARTED", "version": 1, "deleted": false },
    "t-kinematics": { "id": "t-kinematics", "name": "Read kinematics chapter", "chapterId": "ch-mechanics", "status": "NOT_STARTED", "version": 1, "deleted": false },
    "t-coulomb": { "id": "t-coulomb", "name": "Coulomb's law calculations", "chapterId": "ch-electromagnetism", "status": "NOT_STARTED", "version": 1, "deleted": false }
  },
  sessions: {}
};

function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Determine device ID: ?device=A or ?device=B (default to A)
  const urlParams = new URLSearchParams(window.location.search);
  const deviceId = urlParams.get('device') === 'B' ? 'B' : 'A';

  const stateKey = `app_${deviceId}_state`;
  const opsKey = `app_${deviceId}_pending_ops`;
  const onlineKey = `app_${deviceId}_online_mock`;
  const activeSessionKey = `app_${deviceId}_active_session`;

  // Local storage utilities
  const loadStateFromStorage = (): AppState => {
    const data = localStorage.getItem(stateKey);
    return data ? JSON.parse(data) : INITIAL_SEEDED_STATE;
  };

  const loadOpsFromStorage = (): SyncOperation[] => {
    const data = localStorage.getItem(opsKey);
    return data ? JSON.parse(data) : [];
  };

  const loadOnlineFromStorage = (): boolean => {
    const data = localStorage.getItem(onlineKey);
    return data !== 'offline'; // default to online
  };

  const loadActiveSessionFromStorage = (): ActiveSession | null => {
    const data = localStorage.getItem(activeSessionKey);
    return data ? JSON.parse(data) : null;
  };

  const [state, setState] = useState<AppState>(loadStateFromStorage);
  const [pendingOperations, setPendingOperations] = useState<SyncOperation[]>(loadOpsFromStorage);
  const [isOnline, setIsOnline] = useState<boolean>(loadOnlineFromStorage);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(loadActiveSessionFromStorage);

  // Sync to local storage whenever states change
  useEffect(() => {
    localStorage.setItem(stateKey, JSON.stringify(state));
  }, [state, stateKey]);

  useEffect(() => {
    localStorage.setItem(opsKey, JSON.stringify(pendingOperations));
  }, [pendingOperations, opsKey]);

  useEffect(() => {
    localStorage.setItem(onlineKey, isOnline ? 'online' : 'offline');
  }, [isOnline, onlineKey]);

  useEffect(() => {
    if (activeSession) {
      localStorage.setItem(activeSessionKey, JSON.stringify(activeSession));
    } else {
      localStorage.removeItem(activeSessionKey);
    }
  }, [activeSession, activeSessionKey]);

  // Operations
  const toggleOnline = () => {
    setIsOnline(prev => !prev);
  };

  const startSession = (duration: number) => {
    const session: ActiveSession = {
      id: generateUUID(),
      duration,
      startTime: Date.now()
    };
    setActiveSession(session);
  };

  const completeSession = () => {
    if (!activeSession) return;

    const sessionData: Session = {
      id: activeSession.id,
      status: 'completed',
      duration: activeSession.duration,
      timestamp: new Date().toISOString()
    };

    // Update local state instantly offline
    setState(prev => ({
      ...prev,
      coins: prev.coins + 50,
      streak: prev.streak + 1,
      focusMinutes: prev.focusMinutes + activeSession.duration,
      sessions: {
        ...prev.sessions,
        [sessionData.id]: sessionData
      }
    }));

    // Record complete session operation
    const op: SyncOperation = {
      operationId: generateUUID(),
      deviceId,
      entityId: sessionData.id,
      type: 'COMPLETE_SESSION',
      payload: sessionData,
      version: 1
    };

    setPendingOperations(prev => [...prev, op]);
    setActiveSession(null);
  };

  const giveUpSession = (reason: 'give_up' | 'app_switch') => {
    if (!activeSession) return;

    const sessionData: Session = {
      id: activeSession.id,
      status: 'failed',
      duration: activeSession.duration,
      reason,
      timestamp: new Date().toISOString()
    };

    // Update state instantly offline
    setState(prev => ({
      ...prev,
      sessions: {
        ...prev.sessions,
        [sessionData.id]: sessionData
      }
    }));

    // Record session failed operation
    const op: SyncOperation = {
      operationId: generateUUID(),
      deviceId,
      entityId: sessionData.id,
      type: 'COMPLETE_SESSION',
      payload: sessionData,
      version: 1
    };

    setPendingOperations(prev => [...prev, op]);
    setActiveSession(null);
  };

  const updateTaskStatus = (taskId: string, status: Task['status']) => {
    const task = state.tasks[taskId];
    if (!task) return;

    const nextVersion = task.version + 1;

    // Update state instantly offline
    setState(prev => {
      const updatedTasks = { ...prev.tasks };
      if (updatedTasks[taskId]) {
        updatedTasks[taskId] = {
          ...updatedTasks[taskId],
          status,
          version: nextVersion,
          deleted: false // Updates restore deleted tasks if version is higher
        };
      }
      return {
        ...prev,
        tasks: updatedTasks
      };
    });

    // Record update task operation
    const op: SyncOperation = {
      operationId: generateUUID(),
      deviceId,
      entityId: taskId,
      type: 'UPDATE_TASK',
      payload: { status },
      version: nextVersion
    };

    setPendingOperations(prev => [...prev, op]);
  };

  const deleteTask = (taskId: string) => {
    const task = state.tasks[taskId];
    if (!task) return;

    const nextVersion = task.version + 1;

    // Update state instantly offline
    setState(prev => {
      const updatedTasks = { ...prev.tasks };
      if (updatedTasks[taskId]) {
        updatedTasks[taskId] = {
          ...updatedTasks[taskId],
          deleted: true,
          version: nextVersion
        };
      }
      return {
        ...prev,
        tasks: updatedTasks
      };
    });

    // Record delete task operation
    const op: SyncOperation = {
      operationId: generateUUID(),
      deviceId,
      entityId: taskId,
      type: 'DELETE_TASK',
      payload: {},
      version: nextVersion
    };

    setPendingOperations(prev => [...prev, op]);
  };

  const clearPendingOps = (syncedOpIds: string[]) => {
    setPendingOperations(prev => prev.filter(op => !syncedOpIds.includes(op.operationId)));
  };

  const applyServerState = (serverState: AppState) => {
    setState(serverState);
  };

  return (
    <AppStoreContext.Provider value={{
      deviceId,
      isOnline,
      state,
      pendingOperations,
      activeSession,
      toggleOnline,
      startSession,
      completeSession,
      giveUpSession,
      updateTaskStatus,
      deleteTask,
      clearPendingOps,
      applyServerState
    }}>
      {children}
    </AppStoreContext.Provider>
  );
};

export const useAppStore = () => {
  const context = useContext(AppStoreContext);
  if (context === undefined) {
    throw new Error('useAppStore must be used within an AppStoreProvider');
  }
  return context;
};
