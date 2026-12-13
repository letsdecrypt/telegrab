import { useEffect } from "react";
import { graphql, useMutation } from "react-relay";
import type { useEnqueueTaskMutation as useEnqueueTaskMutationType } from "./__generated__/useEnqueueTaskMutation.graphql";
import useDownloadStore from "@/stores/downloadStore";

const useEnqueueTaskMutation = graphql`
  mutation useEnqueueTaskMutation($input: EnqueueTaskInput!) {
    enqueueTask(input: $input) {
      task {
        id
        innerId
        taskType
      }
    }
  }
`;

export function useEnqueueTask(
  id: string,
  _taskType: "ALBUM_PARSE" | "IMAGE_DOWNLOAD",
  status: number,
) {
  const [commitMutation] = useMutation<useEnqueueTaskMutationType>(
    useEnqueueTaskMutation,
  );
  const { markAsRequested, isRequested } = useDownloadStore();

  useEffect(() => {
    if (status === 0 && !isRequested(id)) {
      markAsRequested(id);
      commitMutation({
        variables: {
          input: { id },
        },
      });
    }
  }, [commitMutation, id, status, isRequested, markAsRequested]);
}
