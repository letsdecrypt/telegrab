type Props = {
  time: string;
};
function Timestamp({ time }: Props) {
  if (!time) return null;
  return <span className="text-sm">{new Date(time).toDateString()}</span>;
}
export default Timestamp;
