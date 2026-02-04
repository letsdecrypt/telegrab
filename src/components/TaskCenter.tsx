import useTaskSubscription from "../hooks/useTaskSubscription.ts";
import { graphql } from "relay-runtime";
import { useLazyLoadQuery } from "react-relay";
import type { TaskCenterQuery } from "./__generated__/TaskCenterQuery.graphql.ts";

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

function TaskCenter() {
  useTaskSubscription();
  const data = useLazyLoadQuery<TaskCenterQuery>(TasksQuery, {});
  return <></>;
}
export default TaskCenter;
