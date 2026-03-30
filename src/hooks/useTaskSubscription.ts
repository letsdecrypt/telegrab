import { graphql, type GraphQLSubscriptionConfig } from "relay-runtime";
import { useMemo } from "react";
import { useSubscription } from "react-relay";
import type {
  TaskStatus,
  TaskType,
  useTaskSubscriptionTaskUpdatedSubscription,
} from "./__generated__/useTaskSubscriptionTaskUpdatedSubscription.graphql.ts";
import { useMap } from "ahooks";
import type { AlbumBrowseFragment$data } from "../components/__generated__/AlbumBrowseFragment.graphql.ts";

type Task = {
  id: string;
  innerId?: string | null;
  taskType: TaskType;
  status: TaskStatus;
};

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
        }
      }
      ... on TaskRemoved {
        taskId
      }
    }
  }
`;

function useTaskSubscription() {
  const [, { remove, get, set }] = useMap<string, Task>();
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
                set(task.id, task);
              }
              break;
            }
            case "TASK_REMOVED": {
              const taskId = data?.events.taskId!;
              const task = get(taskId);
              if (task) {
                remove(taskId);
                const innerId = task?.innerId;
                if (innerId) {
                  if (
                    task.taskType === "IMAGE_DOWNLOAD" ||
                    task.taskType === "ALBUM_PARSE"
                  ) {
                    const payload =
                      store.get<AlbumBrowseFragment$data>(innerId);
                    const oldStatus = payload?.getValue("status");
                    if (oldStatus === 0) {
                      payload?.setValue(oldStatus + 1, "status");
                    }
                  }
                }
              }
              break;
            }
          }
        },
      }),
      [remove, get, set],
    );
  return useSubscription(config);
}

export default useTaskSubscription;
