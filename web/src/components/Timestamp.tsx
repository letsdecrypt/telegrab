import { format } from "date-fns";

type Props = {
  time: string;
};
function Timestamp({ time }: Props) {
  if (!time) return null;
  return <span className="text-sm">{format(time, "P")}</span>;
}
export default Timestamp;
