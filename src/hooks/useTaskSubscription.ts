import { graphql, type GraphQLSubscriptionConfig } from "relay-runtime";
import { useMemo, useEffect, useRef } from "react";
import { useSubscription } from "react-relay";
import { toast } from "sonner";
import type { useTaskSubscriptionTaskUpdatedSubscription } from "./__generated__/useTaskSubscriptionTaskUpdatedSubscription.graphql.ts";
import useTaskStore, {
  type TaskStatus,
  type TaskType,
} from "../stores/taskStore.ts";

const TaskUpdatedSubscription = graphql`
  subscription useTaskSubscriptionTaskUpdatedSubscription {
    events {
      type
      ... on TaskAdded {
        task {
          taskType
          status
          id
          innerId
          createdAt
        }
      }
      ... on TaskUpdated {
        task {
          taskType
          status
          id
          innerId
          createdAt
          completedAt
          result
          error
        }
      }
      ... on TaskRemoved {
        taskId
      }
    }
  }
`;

const taskTypeLabels: Record<string, string> = {
  ALBUM_PARSE: "Album Parse",
  ALBUM_DOWNLOAD: "Album Download",
  IMAGE_DOWNLOAD: "Image Download",
  CBZ_ARCHIVE: "CBZ Archive",
  SCAN_DIR: "Scan Directory",
  REMOVE_CBZ: "Remove CBZ",
  FS_CBZ_ADDED: "FS CBZ Added",
  FS_CBZ_REMOVED: "FS CBZ Removed",
  HTML_PARSE_ALL: "HTML Parse All",
};

const statusLabels: Record<string, string> = {
  PENDING: "Pending",
  PROCESSING: "Processing",
  COMPLETED: "Completed",
  FAILED: "Failed",
};

function useTaskSubscription() {
  const { setTask, removeTask, setActiveTask, removeActiveTask } =
    useTaskStore();
  const previousTasksRef = useRef<Map<string, TaskStatus>>(new Map());

  const config: GraphQLSubscriptionConfig<useTaskSubscriptionTaskUpdatedSubscription> =
    useMemo(
      () => ({
        subscription: TaskUpdatedSubscription,
        variables: {},
        updater: (_store, data) => {
          const eventType = data?.events.type;
          switch (eventType) {
            case "TASK_ADDED": {
              const task = data?.events.task;
              if (task?.id) {
                setTask({
                  id: task.id,
                  innerId: task.innerId,
                  taskType: task.taskType as TaskType,
                  status: task.status as TaskStatus,
                  createdAt: task.createdAt,
                });
                previousTasksRef.current.set(
                  task.id,
                  task.status as TaskStatus,
                );

                // Show toast for new task
                toast.info(`Task started: ${taskTypeLabels[task.taskType]}`, {
                  description: `Status: ${statusLabels[task.status]}`,
                });
              }
              break;
            }
            case "TASK_UPDATED": {
              const task = data?.events.task;
              if (task?.id) {
                const previousStatus = previousTasksRef.current.get(task.id);
                setTask({
                  id: task.id,
                  innerId: task.innerId,
                  taskType: task.taskType as TaskType,
                  status: task.status as TaskStatus,
                  createdAt: task.createdAt,
                  completedAt: task.completedAt,
                  result: task.result,
                  error: task.error,
                });

                // Show toast on status change
                if (previousStatus && previousStatus !== task.status) {
                  if (task.status === "COMPLETED") {
                    toast.success(
                      `Task completed: ${taskTypeLabels[task.taskType]}`,
                      {
                        description: task.result || undefined,
                      },
                    );
                  } else if (task.status === "FAILED") {
                    toast.error(
                      `Task failed: ${taskTypeLabels[task.taskType]}`,
                      {
                        description: task.error || undefined,
                      },
                    );
                  } else {
                    toast.info(
                      `Task updated: ${taskTypeLabels[task.taskType]}`,
                      {
                        description: `Status: ${statusLabels[task.status]}`,
                      },
                    );
                  }
                }
                previousTasksRef.current.set(
                  task.id,
                  task.status as TaskStatus,
                );
              }
              break;
            }
            case "TASK_REMOVED": {
              const taskId = data?.events.taskId;
              if (taskId) {
                removeTask(taskId);
                previousTasksRef.current.delete(taskId);
              }
              break;
            }
          }
        },
      }),
      [setTask, removeTask, setActiveTask, removeActiveTask],
    );

  // Cleanup ref on unmount
  useEffect(() => {
    return () => {
      previousTasksRef.current.clear();
    };
  }, []);

  return useSubscription(config);
}

export default useTaskSubscription;
