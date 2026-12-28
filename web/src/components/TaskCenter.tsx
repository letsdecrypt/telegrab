import { useMemo, useCallback, useEffect } from "react";
import { graphql } from "relay-runtime";
import { useLazyLoadQuery, useMutation } from "react-relay";
import {
  Button,
  Divider,
  Drawer,
  Progress,
  Scrollbar,
  Tag,
} from "@animal-island/react";
import {
  ListTodo,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Activity,
  Trash2,
  RotateCcw,
  Ban,
} from "@/lib/icons";
import { cn } from "@/lib/utils";
import useTaskSubscription from "../hooks/useTaskSubscription";
import { useTaskActions } from "../hooks/useTaskActions";
import useTaskStore, {
  type Task,
  type TaskStatus,
  type TaskType,
  type ActiveTask,
} from "../stores/taskStore";
import { TASK_TYPE_LABELS } from "@/constants";
import type { TaskCenterQuery } from "./__generated__/TaskCenterQuery.graphql";
import type { TaskCenterCleanupMutation } from "./__generated__/TaskCenterCleanupMutation.graphql";

const TasksQuery = graphql`
  query TaskCenterQuery {
    tasks {
      id
      taskType
      status
      createdAt
      result
      error
      retryCount
    }
    activeTasks {
      taskId
      taskType
      progress
    }
  }
`;

const CleanupCompletedMutation = graphql`
  mutation TaskCenterCleanupMutation($input: CleanUpInput!) {
    cleanupCompleted(input: $input) {
      removedCount
      remainingCompleted
    }
  }
`;

const statusConfig: Record<
  TaskStatus,
  {
    label: string;
    icon: React.ReactNode;
    color: "default" | "app-blue" | "app-green" | "app-red" | "purple";
    variant: "solid" | "soft" | "outlined" | "dashed";
  }
> = {
  PENDING: {
    label: "Pending",
    icon: <Clock />,
    color: "default",
    variant: "soft",
  },
  PROCESSING: {
    label: "Processing",
    icon: <Loader2 className="animate-spin" />,
    color: "app-blue",
    variant: "soft",
  },
  COMPLETED: {
    label: "Completed",
    icon: <CheckCircle2 />,
    color: "app-green",
    variant: "soft",
  },
  FAILED: {
    label: "Failed",
    icon: <XCircle />,
    color: "app-red",
    variant: "soft",
  },
  CANCELLED: {
    label: "Cancelled",
    icon: <Ban />,
    color: "purple",
    variant: "outlined",
  },
};

function TaskItem({
  task,
  activeTask,
  onRetry,
  onCancel,
}: {
  task: Task;
  activeTask?: ActiveTask;
  onRetry?: (taskId: string) => void;
  onCancel?: (taskId: string) => void;
}) {
  const status = statusConfig[task.status];
  const canRetry =
    !!onRetry && (task.status === "FAILED" || task.status === "CANCELLED");
  const canCancel = !!onCancel && task.status === "PENDING";

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">
            {TASK_TYPE_LABELS[task.taskType] || task.taskType}
          </p>
          <p className="text-xs text-muted-foreground">
            ID: {task.id.slice(0, 8)}...
            {task.retryCount ? ` · retry #${task.retryCount}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {canRetry && (
            <Button
              type="text"
              size="small"
              title="Retry task"
              onClick={() => onRetry!(task.id)}
              icon={<RotateCcw />}
            />
          )}
          {canCancel && (
            <Button
              type="text"
              size="small"
              title="Cancel task"
              onClick={() => onCancel!(task.id)}
              icon={<Ban />}
            />
          )}
          <Tag size="small" color={status.color} variant={status.variant}>
            {status.icon}
            {status.label}
          </Tag>
        </div>
      </div>

      {task.status === "PROCESSING" && activeTask && (
        <Progress
          percent={
            activeTask.progress !== null && activeTask.progress !== undefined
              ? Math.min(100, Math.max(0, activeTask.progress))
              : 100
          }
          size="small"
          showInfo
          ariaLabel="Task progress"
        />
      )}

      {task.status === "PROCESSING" && !activeTask && (
        <Progress
          percent={100}
          size="small"
          showInfo={false}
          wave
          ariaLabel="Task processing"
        />
      )}

      {task.result && (
        <p className="text-xs text-green-600 dark:text-green-400">
          Result: {task.result}
        </p>
      )}

      {task.error && (
        <p className="text-xs text-destructive">Error: {task.error}</p>
      )}

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Clock className="h-3 w-3" />
        <span>
          {task.createdAt
            ? new Date(task.createdAt).toLocaleString()
            : "Unknown"}
        </span>
      </div>
    </div>
  );
}

function TaskCenter() {
  useTaskSubscription();
  const { retryTask, cancelTask } = useTaskActions();
  const {
    tasks,
    activeTasks,
    isOpen,
    setIsOpen,
    cleanupCompleted,
    setTasks,
    setActiveTasks,
    stats,
  } = useTaskStore();
  const [commitCleanup] = useMutation<TaskCenterCleanupMutation>(
    CleanupCompletedMutation,
  );

  // Load initial tasks
  const data = useLazyLoadQuery<TaskCenterQuery>(TasksQuery, {});

  // Initialize store with query data
  useEffect(() => {
    if (data?.tasks) {
      setTasks(
        data.tasks.map((task) => ({
          id: task.id,
          taskType: task.taskType as TaskType,
          status: task.status as TaskStatus,
          createdAt: task.createdAt,
          result: task.result,
          error: task.error,
          retryCount: task.retryCount,
        })),
      );
    }
    if (data?.activeTasks) {
      setActiveTasks(
        data.activeTasks.map((task) => ({
          taskId: task.taskId,
          taskType: task.taskType as TaskType,
          description: "",
          workerId: 0,
          startedAt: "",
          durationSecs: 0,
          progress: task.progress,
        })),
      );
    }
  }, [data, setTasks, setActiveTasks]);

  // Get tasks from store
  const allTasks = useMemo(() => {
    return Array.from(tasks.values()).sort(
      (a, b) =>
        new Date(b.createdAt || 0).getTime() -
        new Date(a.createdAt || 0).getTime(),
    );
  }, [tasks]);

  // Use stats from store instead of calculating locally
  const taskStats = stats;

  // Create active tasks map for quick lookup
  const activeTasksMap = useMemo(() => {
    const map = new Map<string, ActiveTask>();
    activeTasks.forEach((task) => {
      map.set(task.taskId, task);
    });
    return map;
  }, [activeTasks]);

  const handleCleanup = useCallback(() => {
    commitCleanup({
      variables: { input: { keepRecent: 0 } },
      onCompleted: () => {
        cleanupCompleted();
      },
    });
  }, [commitCleanup, cleanupCompleted]);

  return (
    <>
      {/* Floating trigger button */}
      <Button
        type="primary"
        size="large"
        className={cn(
          "fixed bottom-22 right-6 z-40 rounded-full shadow-lg",
          taskStats.processing > 0 && "animate-pulse",
        )}
        onClick={() => setIsOpen(true)}
        aria-label="Open Task Center"
        icon={<Activity />}
      >
        {taskStats.processing > 0 ? taskStats.processing : undefined}
      </Button>

      <Drawer
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title="Task Center"
        placement="right"
        width="min(85vw, 448px)"
        pushBackground={false}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between px-1 pb-2">
            <p className="text-xs text-muted-foreground">
              Monitor and manage background tasks
            </p>
            {taskStats.completed + taskStats.failed > 0 && (
              <Button
                type="text"
                size="small"
                onClick={handleCleanup}
                icon={<Trash2 />}
              >
                Clear
              </Button>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-2 px-4 pb-2">
            <div className="rounded-lg border p-2 text-center">
              <p className="text-2xl font-bold">{taskStats.total}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
            <div className="rounded-lg border p-2 text-center">
              <p className="text-2xl font-bold text-primary">
                {taskStats.processing}
              </p>
              <p className="text-xs text-muted-foreground">Active</p>
            </div>
            <div className="rounded-lg border p-2 text-center">
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                {taskStats.completed}
              </p>
              <p className="text-xs text-muted-foreground">Done</p>
            </div>
            <div className="rounded-lg border p-2 text-center">
              <p className="text-2xl font-bold text-destructive">
                {taskStats.failed}
              </p>
              <p className="text-xs text-muted-foreground">Failed</p>
            </div>
          </div>

          <Divider type="thin" animated={false} />

          {/* Task list */}
          <Scrollbar maxHeight="calc(100vh - 280px)">
            <div className="p-4 space-y-3">
              {allTasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <ListTodo className="h-12 w-12 text-muted-foreground/50 mb-4" />
                  <p className="text-muted-foreground">No tasks yet</p>
                  <p className="text-sm text-muted-foreground/70">
                    Tasks will appear here when you add albums or perform
                    actions
                  </p>
                </div>
              ) : (
                allTasks.map((task) => (
                  <TaskItem
                    key={task.id}
                    task={task}
                    activeTask={activeTasksMap.get(task.id)}
                    onRetry={retryTask}
                    onCancel={cancelTask}
                  />
                ))
              )}
            </div>
          </Scrollbar>
        </div>
      </Drawer>
    </>
  );
}

export default TaskCenter;
