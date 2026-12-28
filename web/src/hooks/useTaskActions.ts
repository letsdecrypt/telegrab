import { useCallback } from "react";
import { graphql } from "relay-runtime";
import { useMutation } from "react-relay";
import { toast } from "@/lib/notify";
import useTaskStore, { type Task } from "../stores/taskStore";
import type {
  useTaskActionsRetryTask as useTaskActionsRetryTaskType,
} from "./__generated__/useTaskActionsRetryTask.graphql";
import type {
  useTaskActionsCancelTask as useTaskActionsCancelTaskType,
} from "./__generated__/useTaskActionsCancelTask.graphql";

const useTaskActionsRetryTask = graphql`
  mutation useTaskActionsRetryTask($input: RetryTaskInput!) {
    retryTask(input: $input) {
      task {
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
    }
  }
`;

const useTaskActionsCancelTask = graphql`
  mutation useTaskActionsCancelTask($input: CancelTaskInput!) {
    cancelTask(input: $input) {
      task {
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
    }
  }
`;

/**
 * Server-backed retry / cancel with local task-store sync.
 * Returns action callbacks usable from any task list view.
 */
export function useTaskActions() {
  const setTask = useTaskStore((s) => s.setTask);
  const [commitRetry] = useMutation<useTaskActionsRetryTaskType>(useTaskActionsRetryTask);
  const [commitCancel] = useMutation<useTaskActionsCancelTaskType>(useTaskActionsCancelTask);

  const retryTask = useCallback(
    (taskId: string) => {
      commitRetry({
        variables: { input: { taskId } },
        onCompleted: (response) => {
          const task = response.retryTask.task as unknown as Task;
          setTask(task);
          toast.success(`Task re-queued (retry #${task.retryCount})`);
        },
        onError: (error) => {
          toast.error(`Retry failed: ${error.message}`);
        },
      });
    },
    [commitRetry, setTask],
  );

  const cancelTask = useCallback(
    (taskId: string) => {
      commitCancel({
        variables: { input: { taskId } },
        onCompleted: (response) => {
          const task = response.cancelTask.task as unknown as Task;
          setTask(task);
          toast.success("Task cancelled");
        },
        onError: (error) => {
          toast.error(`Cancel failed: ${error.message}`);
        },
      });
    },
    [commitCancel, setTask],
  );

  return { retryTask, cancelTask };
}

export default useTaskActions;
