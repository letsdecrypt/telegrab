import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";

export type TaskStatus =
  | "PENDING"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type TaskType =
  | "ALBUM_PARSE"
  | "ALBUM_DOWNLOAD"
  | "IMAGE_DOWNLOAD"
  | "CBZ_ARCHIVE"
  | "SCAN_DIR"
  | "REMOVE_CBZ"
  | "FS_CBZ_ADDED"
  | "FS_CBZ_REMOVED"
  | "HTML_PARSE_ALL";

export interface Task {
  id: string;
  innerId?: string | null;
  taskType: TaskType;
  status: TaskStatus;
  createdAt?: string | null;
  completedAt?: string | null;
  result?: string | null;
  error?: string | null;
  retryCount?: number | null;
}

export interface ActiveTask {
  taskId: string;
  taskType: TaskType;
  description: string;
  workerId: number;
  startedAt: string;
  durationSecs: number;
  progress?: number | null;
}

interface TaskStats {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  failed: number;
  cancelled: number;
}

interface TaskState {
  tasks: Map<string, Task>;
  activeTasks: Map<string, ActiveTask>;
  isOpen: boolean;
  stats: TaskStats;
}

interface TaskActions {
  setTask: (task: Task) => void;
  setTasks: (tasks: Task[]) => void;
  removeTask: (taskId: string) => void;
  cleanupCompleted: () => void;
  setActiveTask: (task: ActiveTask) => void;
  setActiveTasks: (tasks: ActiveTask[]) => void;
  removeActiveTask: (taskId: string) => void;
  setIsOpen: (isOpen: boolean) => void;
  toggleOpen: () => void;
  recalculateStats: () => void;
}

// Keep store cleanup as a fast local helper — the server mutation
// is the source of truth and should be called first.
function removeCompletedFromStore(state: { tasks: Map<string, Task> }) {
  const toDelete: string[] = [];
  for (const [id, task] of state.tasks.entries()) {
    if (task.status === "COMPLETED" || task.status === "FAILED") {
      toDelete.push(id);
    }
  }
  toDelete.forEach((id) => state.tasks.delete(id));
}

// Calculate stats from tasks map
function calculateStats(tasks: Map<string, Task>): TaskStats {
  const stats: TaskStats = {
    total: tasks.size,
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  };
  for (const task of tasks.values()) {
    switch (task.status) {
      case "PENDING":
        stats.pending++;
        break;
      case "PROCESSING":
        stats.processing++;
        break;
      case "COMPLETED":
        stats.completed++;
        break;
      case "FAILED":
        stats.failed++;
        break;
      case "CANCELLED":
        stats.cancelled++;
        break;
    }
  }
  return stats;
}

export const useTaskStore = create<TaskState & TaskActions>()(
  devtools(
    immer((set) => ({
      tasks: new Map(),
      activeTasks: new Map(),
      isOpen: false,
      stats: {
    total: 0,
    pending: 0,
    processing: 0,
    completed: 0,
    failed: 0,
    cancelled: 0,
  },

      recalculateStats: () =>
        set(
          (state) => {
            state.stats = calculateStats(state.tasks);
          },
          false,
          "recalculateStats",
        ),

      setTask: (task) =>
        set(
          (state) => {
            state.tasks.set(task.id, task);
            state.stats = calculateStats(state.tasks);
          },
          false,
          { type: "setTask", task },
        ),

      setTasks: (tasks) =>
        set(
          (state) => {
            tasks.forEach((task) => {
              if (!state.tasks.has(task.id)) {
                state.tasks.set(task.id, task);
              }
            });
            state.stats = calculateStats(state.tasks);
          },
          false,
          { type: "setTasks", tasks },
        ),

      removeTask: (taskId) =>
        set(
          (state) => {
            state.tasks.delete(taskId);
            state.stats = calculateStats(state.tasks);
          },
          false,
          { type: "removeTask", taskId },
        ),

      cleanupCompleted: () =>
        set(
          (state) => {
            removeCompletedFromStore(state);
            state.stats = calculateStats(state.tasks);
          },
          false,
          "cleanupCompleted",
        ),

      setActiveTask: (task) =>
        set(
          (state) => {
            state.activeTasks.set(task.taskId, task);
          },
          false,
          { type: "setActiveTask", task },
        ),

      setActiveTasks: (tasks) =>
        set(
          (state) => {
            tasks.forEach((task) => {
              state.activeTasks.set(task.taskId, task);
            });
          },
          false,
          { type: "setActiveTasks", tasks },
        ),

      removeActiveTask: (taskId) =>
        set(
          (state) => {
            state.activeTasks.delete(taskId);
          },
          false,
          { type: "removeActiveTask", taskId },
        ),

      setIsOpen: (isOpen) =>
        set(
          (state) => {
            state.isOpen = isOpen;
          },
          false,
          { type: "setIsOpen", isOpen },
        ),

      toggleOpen: () =>
        set(
          (state) => {
            state.isOpen = !state.isOpen;
          },
          false,
          "toggleOpen",
        ),
    })),
    { name: "TaskStore" },
  ),
);

export default useTaskStore;
