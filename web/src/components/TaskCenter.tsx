import { useMemo, useCallback, useEffect } from "react";
import { graphql } from "relay-runtime";
import { useLazyLoadQuery, useMutation } from "react-relay";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import useTaskSubscription from "../hooks/useTaskSubscription";
import { useTaskActions } from "../hooks/useTaskActions";
import useTaskStore, {
  type Task,
  type TaskStatus,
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
      innerId
      status
      createdAt
      completedAt
      result
      error
      retryCount
    }
    activeTasks {
      taskId
      taskType
      description
      workerId
      startedAt
      durationSecs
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
    variant: "default" | "secondary" | "destructive" | "outline";
  }
> = {
  PENDING: {
    label: "Pending",
    icon: <Clock className="h-3 w-3" />,
    variant: "secondary",
  },
  PROCESSING: {
    label: "Processing",
    icon: <Loader2 className="h-3 w-3 animate-spin" />,
    variant: "default",
  },
  COMPLETED: {
    label: "Completed",
    icon: <CheckCircle2 className="h-3 w-3" />,
    variant: "outline",
  },
  FAILED: {
    label: "Failed",
    icon: <XCircle className="h-3 w-3" />,
    variant: "destructive",
  },
  CANCELLED: {
    label: "Cancelled",
    icon: <Ban className="h-3 w-3" />,
    variant: "outline",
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
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              title="Retry task"
              onClick={() => onRetry!(task.id)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
          {canCancel && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              title="Cancel task"
              onClick={() => onCancel!(task.id)}
            >
              <Ban className="h-3.5 w-3.5" />
            </Button>
          )}
          <Badge variant={status.variant} className="gap-1">
            {status.icon}
            {status.label}
          </Badge>
        </div>
      </div>

      {task.status === "PROCESSING" && activeTask && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">
              {activeTask.progress !== null && activeTask.progress !== undefined
                ? `${Math.round(activeTask.progress)}%`
                : "Processing..."}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{
                width: `${activeTask.progress !== null && activeTask.progress !== undefined ? activeTask.progress : 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {task.status === "PROCESSING" && !activeTask && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">Processing...</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-secondary">
            <div className="h-full w-1/3 rounded-full bg-primary animate-pulse" />
          </div>
        </div>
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
      setTasks(data.tasks as Task[]);
    }
    if (data?.activeTasks) {
      setActiveTasks(data.activeTasks as ActiveTask[]);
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
        size="icon"
        className={cn(
          "fixed bottom-22 right-6 z-40 rounded-full shadow-lg",
          taskStats.processing > 0 && "animate-pulse",
        )}
        onClick={() => setIsOpen(true)}
        aria-label="Open Task Center"
      >
        <Activity
          className={cn("h-5 w-5", taskStats.processing > 0 && "text-primary")}
        />
        {taskStats.processing > 0 && (
          <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] font-medium text-primary-foreground flex items-center justify-center">
            {taskStats.processing}
          </span>
        )}
      </Button>

      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent
          showCloseButton={false}
          side="right"
          className="!w-[85vw] !max-w-[85vw] sm:!max-w-md p-0"
        >
          <SheetHeader className="p-4 pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ListTodo className="h-5 w-5" />
                <SheetTitle>Task Center</SheetTitle>
              </div>
              {taskStats.completed + taskStats.failed > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-muted-foreground gap-1"
                  onClick={handleCleanup}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
            </div>
            <SheetDescription>
              Monitor and manage background tasks
            </SheetDescription>
          </SheetHeader>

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

          <Separator />

          {/* Task list */}
          <ScrollArea className="flex-1 h-[calc(100vh-280px)]">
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
          </ScrollArea>
        </SheetContent>
      </Sheet>
    </>
  );
}

export default TaskCenter;
