import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import { devtools } from "zustand/middleware";

export type TaskStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";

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

interface TaskState {
  tasks: Map<string, Task>;
  activeTasks: Map<string, ActiveTask>;
  isOpen: boolean;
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

export const useTaskStore = create<TaskState & TaskActions>()(
  devtools(
    immer((set) => ({
      tasks: new Map(),
      activeTasks: new Map(),
      isOpen: false,

      setTask: (task) =>
        set(
          (state) => {
            state.tasks.set(task.id, task);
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
          },
          false,
          { type: "setTasks", tasks },
        ),

      removeTask: (taskId) =>
        set(
          (state) => {
            state.tasks.delete(taskId);
          },
          false,
          { type: "removeTask", taskId },
        ),

      cleanupCompleted: () =>
        set(
          (state) => {
            removeCompletedFromStore(state);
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
          { type: "removeActiveTask", tasks },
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
