import {
  graphql,
  type GraphQLSubscriptionConfig,
  type RecordSourceSelectorProxy,
} from "relay-runtime";
import { useMemo, useEffect, useRef } from "react";
import { useSubscription } from "react-relay";
import { toast } from "sonner";
import type { useTaskSubscriptionTaskUpdatedSubscription } from "./__generated__/useTaskSubscriptionTaskUpdatedSubscription.graphql";
import useTaskStore, {
  type Task,
  type TaskStatus,
  type TaskType,
} from "../stores/taskStore";
import type { AlbumImageFragment$data } from "../components/__generated__/AlbumImageFragment.graphql";
import type { AlbumFragment$data } from "../components/__generated__/AlbumFragment.graphql";

// Update image status in Relay cache
function updateImageStatus(
  store: RecordSourceSelectorProxy,
  imageId: string,
  newStatus: number,
) {
  const imageRecord = store.get<AlbumImageFragment$data>(imageId);
  if (imageRecord) {
    const currentStatus = imageRecord.getValue("status");
    if (typeof currentStatus === "number" && currentStatus < newStatus) {
      imageRecord.setValue(newStatus, "status");
    }
  }
}

function updateAlbumStatus(
  store: RecordSourceSelectorProxy,
  albumId: string,
  newStatus: number,
) {
  const albumRecord = store.get<AlbumFragment$data>(albumId);
  if (albumRecord) {
    const currentStatus = albumRecord.getValue("status");
    if (typeof currentStatus === "number" && currentStatus < newStatus) {
      albumRecord.setValue(newStatus, "status");
    }
  }
}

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
  // Store full task info to access taskType and innerId when task is removed
  const previousTasksRef = useRef<Map<string, Task>>(new Map());

  const config: GraphQLSubscriptionConfig<useTaskSubscriptionTaskUpdatedSubscription> =
    useMemo(
      () => ({
        subscription: TaskUpdatedSubscription,
        variables: {},
        updater: (store, data) => {
          const eventType = data?.events.type;
          switch (eventType) {
            case "TASK_ADDED": {
              const task = data?.events.task;
              if (task?.id) {
                const taskData = {
                  id: task.id,
                  innerId: task.innerId,
                  taskType: task.taskType as TaskType,
                  status: task.status as TaskStatus,
                  createdAt: task.createdAt,
                };
                setTask(taskData);
                previousTasksRef.current.set(task.id, taskData);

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
                const previousTask = previousTasksRef.current.get(task.id);
                const taskData = {
                  id: task.id,
                  innerId: task.innerId,
                  taskType: task.taskType as TaskType,
                  status: task.status as TaskStatus,
                  createdAt: task.createdAt,
                  completedAt: task.completedAt,
                  result: task.result,
                  error: task.error,
                };
                setTask(taskData);

                // Update image status when IMAGE_DOWNLOAD completes
                if (
                  task.taskType === "IMAGE_DOWNLOAD" &&
                  task.status === "COMPLETED" &&
                  task.innerId
                ) {
                  updateImageStatus(store, task.innerId, 1);
                }

                // Show toast on status change
                if (previousTask && previousTask.status !== task.status) {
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
                previousTasksRef.current.set(task.id, taskData);
              }
              break;
            }
            case "TASK_REMOVED": {
              const taskId = data?.events.taskId;
              if (taskId) {
                // Get task info from ref before removing
                const task = previousTasksRef.current.get(taskId);

                // Update image status when IMAGE_DOWNLOAD task is removed
                if (task?.taskType === "IMAGE_DOWNLOAD" && task.innerId) {
                  updateImageStatus(store, task.innerId, 1);
                }
                // Update image status when ALBUM_PARSE task is removed
                if (task?.taskType === "ALBUM_PARSE" && task.innerId) {
                  updateAlbumStatus(store, task.innerId, 1);
                }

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
