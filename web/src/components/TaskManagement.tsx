import { useMemo, useCallback, useEffect } from "react";
import { graphql } from "relay-runtime";
import { useLazyLoadQuery, useMutation } from "react-relay";
import {
  ListTodo,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Trash2,
  RotateCcw,
  Ban,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { HEADER_HEIGHT } from "@/constants";
import useTaskSubscription from "@/hooks/useTaskSubscription";
import { useTaskActions } from "@/hooks/useTaskActions";
import useTaskStore, {
  type Task,
  type ActiveTask,
} from "@/stores/taskStore";
import { TASK_TYPE_LABELS } from "@/constants";
import type { TaskManagementQuery } from "./__generated__/TaskManagementQuery.graphql";
import type { TaskManagementCleanupMutation } from "./__generated__/TaskManagementCleanupMutation.graphql";

const TasksQuery = graphql`
  query TaskManagementQuery {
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

const CleanupMutation = graphql`
  mutation TaskManagementCleanupMutation($input: CleanUpInput!) {
    cleanupCompleted(input: $input) {
      removedCount
      remainingCompleted
    }
  }
`;

const statusConfig: Record<
  string,
  { label: string; icon: React.ReactNode; variant: "default" | "secondary" | "destructive" | "outline" }
> = {
  PENDING: { label: "Pending", icon: <Clock className="h-3 w-3" />, variant: "secondary" },
  PROCESSING: { label: "Processing", icon: <Loader2 className="h-3 w-3 animate-spin" />, variant: "default" },
  COMPLETED: { label: "Completed", icon: <CheckCircle2 className="h-3 w-3" />, variant: "outline" },
  FAILED: { label: "Failed", icon: <XCircle className="h-3 w-3" />, variant: "destructive" },
  CANCELLED: { label: "Cancelled", icon: <Ban className="h-3 w-3" />, variant: "outline" },
};

function TaskRow({
  task,
  onRetry,
  onCancel,
}: {
  task: Task;
  onRetry: (id: string) => void;
  onCancel: (id: string) => void;
}) {
  const status = statusConfig[task.status] ?? statusConfig.PENDING;
  return (
    <tr className="border-b last:border-0">
      <td className="py-2 pr-2 font-mono text-xs text-muted-foreground">
        {task.id.slice(0, 8)}
      </td>
      <td className="py-2 pr-2 text-sm whitespace-nowrap">
        {TASK_TYPE_LABELS[task.taskType] || task.taskType}
      </td>
      <td className="py-2 pr-2">
        <Badge variant={status.variant} className="gap-1">
          {status.icon}
          {status.label}
        </Badge>
      </td>
      <td className="py-2 pr-2 text-xs text-muted-foreground whitespace-nowrap">
        {task.createdAt ? new Date(task.createdAt).toLocaleString() : "-"}
        {task.retryCount ? ` · retry #${task.retryCount}` : ""}
      </td>
      <td
        className="py-2 pr-2 text-xs max-w-64 truncate"
        title={task.error ?? task.result ?? undefined}
      >
        {task.error ? (
          <span className="text-destructive">{task.error}</span>
        ) : (
          task.result ?? "-"
        )}
      </td>
      <td className="py-2 text-right whitespace-nowrap">
        {(task.status === "FAILED" || task.status === "CANCELLED") && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Retry"
            onClick={() => onRetry(task.id)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </Button>
        )}
        {task.status === "PENDING" && (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            title="Cancel"
            onClick={() => onCancel(task.id)}
          >
            <Ban className="h-3.5 w-3.5" />
          </Button>
        )}
      </td>
    </tr>
  );
}

export default function TaskManagement() {
  useTaskSubscription();
  const { retryTask, cancelTask } = useTaskActions();
  const { tasks, activeTasks, setTasks, setActiveTasks, cleanupCompleted, stats } =
    useTaskStore();
  const [commitCleanup] = useMutation<TaskManagementCleanupMutation>(CleanupMutation);

  const data = useLazyLoadQuery<TaskManagementQuery>(TasksQuery, {});

  useEffect(() => {
    if (data?.tasks) setTasks(data.tasks as Task[]);
    if (data?.activeTasks) setActiveTasks(data.activeTasks as ActiveTask[]);
  }, [data, setTasks, setActiveTasks]);

  const allTasks = useMemo(
    () =>
      Array.from(tasks.values()).sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
      ),
    [tasks],
  );
  const runningTasks = useMemo(
    () =>
      Array.from(activeTasks.values()).sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    [activeTasks],
  );

  const handleCleanup = useCallback(() => {
    commitCleanup({
      variables: { input: { keepRecent: 0 } },
      onCompleted: cleanupCompleted,
    });
  }, [commitCleanup, cleanupCompleted]);

  return (
    <main
      className="absolute inset-0 flex flex-col overflow-hidden bg-background text-foreground"
      style={{ paddingTop: HEADER_HEIGHT }}
    >
      <div className="px-4 md:px-6 py-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ListTodo className="h-5 w-5" />
            <h1 className="text-lg font-bold">Tasks</h1>
          </div>
          {stats.completed + stats.failed > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground gap-1"
              onClick={handleCleanup}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear finished
            </Button>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {(
            [
              ["Total", stats.total, ""],
              ["Queued", stats.pending, ""],
              ["Active", stats.processing, "text-primary"],
              ["Done", stats.completed, "text-green-600 dark:text-green-400"],
              ["Failed", stats.failed, "text-destructive"],
            ] as const
          ).map(([label, value, cls]) => (
            <div key={label} className="rounded-lg border p-2 text-center">
              <p className={`text-2xl font-bold ${cls}`}>{value}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>

        {runningTasks.length > 0 && (
          <>
            <h2 className="text-sm font-semibold text-muted-foreground">
              Running now ({runningTasks.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {runningTasks.map((t) => (
                <div
                  key={t.taskId}
                  className="rounded-lg border px-3 py-2 text-xs space-y-1 min-w-52"
                >
                  <div className="flex justify-between gap-4">
                    <span className="font-medium truncate">
                      {TASK_TYPE_LABELS[t.taskType] || t.taskType}
                    </span>
                    <span className="text-muted-foreground">
                      worker {t.workerId}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>{t.description}</span>
                    <span>{t.durationSecs.toFixed(1)}s</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${(t.progress ?? 0) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <Separator />
      </div>

      <ScrollArea className="flex-1">
        <div className="px-4 md:px-6 pb-8">
          {allTasks.length === 0 ? (
            <div className="flex flex-col items-center py-12 text-muted-foreground">
              <ListTodo className="h-12 w-12 mb-3 opacity-50" />
              <p>No tasks — history also survives restarts now</p>
            </div>
          ) : (
            <table className="w-full text-left">
              <thead>
                <tr className="text-xs text-muted-foreground border-b">
                  <th className="py-2 pr-2 font-medium">ID</th>
                  <th className="py-2 pr-2 font-medium">Type</th>
                  <th className="py-2 pr-2 font-medium">Status</th>
                  <th className="py-2 pr-2 font-medium">Created</th>
                  <th className="py-2 pr-2 font-medium">Result / Error</th>
                  <th className="py-2 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {allTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onRetry={retryTask}
                    onCancel={cancelTask}
                  />
                ))}
              </tbody>
            </table>
          )}
        </div>
      </ScrollArea>
    </main>
  );
}
