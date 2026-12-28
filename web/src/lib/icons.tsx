import type { ComponentType } from "react";
import type { IconProps } from "@animal-island/react-icons";
import {
  ActivityIcon as AIActivityIcon,
  AlertCircleIcon as AIAlertCircleIcon,
  AlertTriangleIcon as AIAlertTriangleIcon,
  ArrowLeftIcon as AIArrowLeftIcon,
  ArrowLeftRightIcon as AIArrowLeftRightIcon,
  ArrowRightIcon as AIArrowRightIcon,
  ArrowUpIcon as AIArrowUpIcon,
  BanIcon as AIBanIcon,
  BookOpenIcon as AIBookOpenIcon,
  CalendarIcon as AICalendarIcon,
  CheckCircleIcon as AICheckCircleIcon,
  CheckIcon as AICheckIcon,
  CheckSquareIcon as AICheckSquareIcon,
  ChevronDownIcon as AIChevronDownIcon,
  ChevronLeftIcon as AIChevronLeftIcon,
  ChevronRightIcon as AIChevronRightIcon,
  ChevronUpIcon as AIChevronUpIcon,
  CircleIcon as AICircleIcon,
  ClipboardListIcon as AIClipboardListIcon,
  ClockIcon as AIClockIcon,
  CloseIcon as AICloseIcon,
  CloudIcon as AICloudIcon,
  CopyIcon as AICopyIcon,
  DiceIcon as AIDiceIcon,
  DownloadIcon as AIDownloadIcon,
  EllipsisIcon as AIEllipsisIcon,
  FileTextIcon as AIFileTextIcon,
  FilterIcon as AIFilterIcon,
  GridIcon as AIGridIcon,
  HardDriveIcon as AIHardDriveIcon,
  HeartIcon as AIHeartIcon,
  ImageIcon as AIImageIcon,
  ImagesIcon as AIImagesIcon,
  InfoIcon as AIInfoIcon,
  LinkIcon as AILinkIcon,
  ListCheckIcon as AIListCheckIcon,
  ListIcon as AIListIcon,
  MenuIcon as AIMenuIcon,
  MonitorIcon as AIMonitorIcon,
  MoonIcon as AIMoonIcon,
  PencilIcon as AIPencilIcon,
  PlusIcon as AIPlusIcon,
  RefreshIcon as AIRefreshIcon,
  RowsIcon as AIRowsIcon,
  SettingsIcon as AISettingsIcon,
  ShieldIcon as AIShieldIcon,
  SortDescIcon as AISortDescIcon,
  SortIcon as AISortIcon,
  SpinnerIcon as AISpinnerIcon,
  SunIcon as AISunIcon,
  TableIcon as AITableIcon,
  TagIcon as AITagIcon,
  ToolboxIcon as AIToolboxIcon,
  TrashIcon as AITrashIcon,
  UndoIcon as AIUndoIcon,
  UploadIcon as AIUploadIcon,
} from "@animal-island/react-icons";

type LegacyIconProps = Omit<IconProps, "children"> & {
  className?: string;
};

function makeIcon(Icon: ComponentType<IconProps>) {
  return function LegacyIcon({ className, size, ...rest }: LegacyIconProps) {
    return (
      <Icon
        {...rest}
        className={className}
        size={size ?? "1em"}
        color={rest.color ?? "currentColor"}
      />
    );
  };
}

export const Activity = makeIcon(AIActivityIcon);
export const AlertTriangle = makeIcon(AIAlertTriangleIcon);
export const ArrowDownToLine = makeIcon(AIDownloadIcon);
export const ArrowDownWideNarrow = makeIcon(AISortDescIcon);
export const ArrowLeftRight = makeIcon(AIArrowLeftRightIcon);
export const ArrowLeftToLine = makeIcon(AIArrowLeftIcon);
export const ArrowRightToLine = makeIcon(AIArrowRightIcon);
export const ArrowUpDown = makeIcon(AISortIcon);
export const ArrowUpToLine = makeIcon(AIArrowUpIcon);
export const Ban = makeIcon(AIBanIcon);
export const BookOpen = makeIcon(AIBookOpenIcon);
export const Boxes = makeIcon(AIToolboxIcon);
export const Calendar = makeIcon(AICalendarIcon);
export const Check = makeIcon(AICheckIcon);
export const CheckCircle2 = makeIcon(AICheckCircleIcon);
export const ChevronDown = makeIcon(AIChevronDownIcon);
export const ChevronLeft = makeIcon(AIChevronLeftIcon);
export const ChevronRight = makeIcon(AIChevronRightIcon);
export const ChevronUp = makeIcon(AIChevronUpIcon);
export const Circle = makeIcon(AICircleIcon);
export const CircleCheckIcon = makeIcon(AICheckCircleIcon);
export const Clock = makeIcon(AIClockIcon);
export const Cloud = makeIcon(AICloudIcon);
export const Copy = makeIcon(AICopyIcon);
export const Dices = makeIcon(AIDiceIcon);
export const FileText = makeIcon(AIFileTextIcon);
export const Funnel = makeIcon(AIFilterIcon);
export const HardDrive = makeIcon(AIHardDriveIcon);
export const Heart = makeIcon(AIHeartIcon);
export const History = makeIcon(AIClockIcon);
export const Image = makeIcon(AIImageIcon);
export const Images = makeIcon(AIImagesIcon);
export const InfoIcon = makeIcon(AIInfoIcon);
export const LayoutGrid = makeIcon(AIGridIcon);
export const Link = makeIcon(AILinkIcon);
export const List = makeIcon(AIListIcon);
export const ListChecks = makeIcon(AIListCheckIcon);
export const ListTodo = makeIcon(AIClipboardListIcon);
export const Loader2 = makeIcon(AISpinnerIcon);
export const Loader2Icon = makeIcon(AISpinnerIcon);
export const Menu = makeIcon(AIMenuIcon);
export const Monitor = makeIcon(AIMonitorIcon);
export const Moon = makeIcon(AIMoonIcon);
export const MoreHorizontal = makeIcon(AIEllipsisIcon);
export const OctagonXIcon = makeIcon(AIBanIcon);
export const Pencil = makeIcon(AIPencilIcon);
export const Plus = makeIcon(AIPlusIcon);
export const RefreshCcw = makeIcon(AIRefreshIcon);
export const RotateCcw = makeIcon(AIUndoIcon);
export const Rows3 = makeIcon(AIRowsIcon);
export const Settings = makeIcon(AISettingsIcon);
export const Shield = makeIcon(AIShieldIcon);
export const SquareCheck = makeIcon(AICheckSquareIcon);
export const Sun = makeIcon(AISunIcon);
export const Table2 = makeIcon(AITableIcon);
export const Tag = makeIcon(AITagIcon);
export const Trash2 = makeIcon(AITrashIcon);
export const TriangleAlert = makeIcon(AIAlertTriangleIcon);
export const TriangleAlertIcon = makeIcon(AIAlertTriangleIcon);
export const Upload = makeIcon(AIUploadIcon);
export const X = makeIcon(AICloseIcon);
export const XCircle = makeIcon(AIAlertCircleIcon);
