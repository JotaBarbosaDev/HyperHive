import React from "react";
import { ScrollView, RefreshControl, useColorScheme } from "react-native";
import { Box } from "@/components/ui/box";
import { Text } from "@/components/ui/text";
import { VStack } from "@/components/ui/vstack";
import { HStack } from "@/components/ui/hstack";
import { Button, ButtonText, ButtonIcon, ButtonSpinner } from "@/components/ui/button";
import { Badge, BadgeText } from "@/components/ui/badge";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { Pressable } from "@/components/ui/pressable";
import { Modal, ModalBackdrop, ModalContent, ModalHeader, ModalBody, ModalFooter, ModalCloseButton } from "@/components/ui/modal";
import { Divider } from "@/components/ui/divider";
import { Progress, ProgressFilledTrack } from "@/components/ui/progress";
import { Platform } from "react-native";
import { Heading } from '@/components/ui/heading';
import CreateVmModal from "@/components/modals/CreateVmModal";
import ImportVmModal from "@/components/modals/ImportVmModal";
import CpuPinningModal from "@/components/modals/CpuPinningModal";
import { ensureHyperHiveWebsocket, subscribeToHyperHiveWebsocket } from "@/services/websocket-client";
import { useAppTheme } from "@/hooks/useAppTheme";
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as WebBrowser from "expo-web-browser";
import {
  Actionsheet,
  ActionsheetBackdrop,
  ActionsheetContent,
  ActionsheetDragIndicator,
  ActionsheetDragIndicatorWrapper,
  ActionsheetItem,
  ActionsheetItemText,
  ActionsheetIcon,
} from "@/components/ui/actionsheet";
import { Toast, ToastDescription, ToastTitle, useToast } from "@/components/ui/toast";
import { AlertDialog, AlertDialogBackdrop, AlertDialogContent, AlertDialogHeader, AlertDialogBody, AlertDialogFooter, AlertDialogCloseButton } from "@/components/ui/alert-dialog";
import { Input, InputField } from "@/components/ui/input";
import { Textarea, TextareaInput } from "@/components/ui/textarea";
import {
  Select,
  SelectTrigger,
  SelectInput,
  SelectItem,
  SelectIcon,
  SelectPortal,
  SelectContent,
  SelectBackdrop,
  SelectDragIndicator,
  SelectDragIndicatorWrapper,
} from "@/components/ui/select";
import {
  FormControl,
  FormControlHelper,
  FormControlHelperText,
  FormControlLabel,
  FormControlLabelText,
} from "@/components/ui/form-control";
import { Switch } from "@/components/ui/switch";
import {
  getAllVMs,
  VirtualMachine,
  VmState,
  pauseVM,
  resumeVM,
  restartVM,
  shutdownVM,
  forceShutdownVM,
  startVM,
  migrateVM,
  coldMigrateVM,
  moveDisk,
  deleteVM,
  cloneVm as cloneVmApi,
  listSlaves,
  Slave,
  editVmResources,
  changeVmNetwork,
  changeVncPassword,
  addSshKey,
  removeAllIsos,
  setVmAutostart,
  setVmLive,
  setVmActiveVnc,
  getVmKvmHidden,
  setVmKvmHidden,
  getVmHyperv,
  setVmHyperv,
  getVmTpm,
  setVmTpm,
  getVmBallooning,
  setVmBallooning,
  getVmHugepages,
  setVmHugepages,
  listMachineTypes,
  setVmMachineType,
  getCpuDisableFeatures,
  updateCpuXml,
  getVmExportUrl,
  getVmXml,
  updateVmXml,
  listVmAttachedDisks,
  attachVmDisk,
  detachVmDisk,
  VmAttachedDisk,
} from "@/services/vms-client";
import { listMounts, getCpuInfo, getMemInfo, listVmDisks, VmDisk } from "@/services/hyperhive";
import { createBackup } from "@/services/backups";
import { listXmlTemplates, XmlTemplate } from "@/services/xml-templates-client";
import { energyLine, getEnergySummary, type EnergySummary } from "@/services/energy";
import { Mount } from "@/types/mount";
import { ApiError } from "@/services/api-client";
import { apiFetch } from "@/services/api-client";
import { getApiBaseUrl } from "@/config/apiConfig";
import { XML_TEMPLATE_NONE_OPTION_LABEL, XML_TEMPLATE_NONE_OPTION_VALUE, normalizeOptionalTemplateId } from "@/utils/xml-template";
let Haptics: any;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  Haptics = require("expo-haptics");
} catch (e) {
  Haptics = {
    impactAsync: async () => { },
    selectionAsync: async () => { },
    notificationAsync: async () => { },
    ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
    NotificationFeedbackType: { Success: "success", Warning: "warning" },
  };
}
import {
  Cpu,
  Server,
  Square,
  RefreshCw,
  Plus,
  Play,
  Pause,
  Monitor,
  Zap,
  MoreVertical,
  Settings,
  Copy,
  GitBranch,
  HardDrive,
  Trash2,
  Check,
  RefreshCcw,
  AlertCircle,
  Disc3,
  Database,
  Download,
  Upload,
  Lock,
  X,
  ChevronDown,
  Pin,
  Link,
  Unlink,
  Key,
  History,
} from "lucide-react-native";
import { useRouter } from "expo-router";
import { VmBackupTimeline } from "@/components/modals/VmBackupTimeline";

const usePrimaryButtonStyles = () => {
  const { resolvedMode } = useAppTheme();
  const isWeb = Platform.OS === "web";
  const primaryButtonClass = isWeb
    ? "bg-typography-900 dark:bg-[#2DD4BF]"
    : resolvedMode === "dark"
      ? "bg-[#2DD4BF]"
      : "bg-typography-900";
  const primaryButtonTextClass = isWeb
    ? "text-background-0 dark:text-[#0A1628]"
    : resolvedMode === "dark"
      ? "text-[#0A1628]"
      : "text-background-0";
  return { primaryButtonClass, primaryButtonTextClass, resolvedMode, isWeb };
};

// Native: cap modal height so the ScrollView body scrolls instead of overflowing the screen.
const nativeModalMax = Platform.OS === "web" ? undefined : ({ maxHeight: "90%" } as const);

// Interfaces TypeScript
interface VM {
  name: string;
  machineName: string;
  state: VmState;
  DefinedCPUS: number;
  DefinedRam: number;
  memoryMB: number;
  diskSizeGB: number;
  AllocatedGb: number;
  network: string;
  autoStart: boolean;
  hasVnc: boolean;
  diskPath: string;
  ip: string[];
  novnclink: string;
  novncPort: string;
  currentCpuUsage: number;
  currentMemoryUsageMB: number;
  cpuCount: number;
  isLive: boolean;
  machineType: string;
  realHostMemUsageMB: number;
}

interface VMState {
  label: string;
  color: string;
  badgeVariant: "solid" | "outline";
}

type MachineResourceSnapshot = {
  totalRamMb: number | null;
  totalVcpus: number | null;
};

type VmBallooningUiState = {
  hasLoaded: boolean;
  isLoading: boolean;
  enabled: boolean;
  hasMemballoon: boolean;
  error: string | null;
};

type VmHugepagesUiState = {
  hasLoaded: boolean;
  isLoading: boolean;
  enabled: boolean;
  hasHugepages: boolean;
  memoryLocked: boolean;
  error: string | null;
};

type VmKvmHiddenUiState = {
  hasLoaded: boolean;
  isLoading: boolean;
  hidden: boolean;
  error: string | null;
};

type VmHypervUiState = {
  hasLoaded: boolean;
  isLoading: boolean;
  hyperv: boolean;
  error: string | null;
};

// Estados das VMs
const VM_STATES: Record<VmState, VMState> = {
  [VmState.UNKNOWN]: { label: "Unknown", color: "bg-gray-400", badgeVariant: "outline" },
  [VmState.RUNNING]: { label: "Running", color: "bg-green-500", badgeVariant: "solid" },
  [VmState.BLOCKED]: { label: "Blocked", color: "bg-red-500", badgeVariant: "solid" },
  [VmState.PAUSED]: { label: "Paused", color: "bg-yellow-500", badgeVariant: "solid" },
  [VmState.SHUTDOWN]: { label: "Shutdown", color: "bg-orange-500", badgeVariant: "solid" },
  [VmState.SHUTOFF]: { label: "Shutoff", color: "bg-gray-400", badgeVariant: "outline" },
  [VmState.CRASHED]: { label: "Crashed", color: "bg-red-600", badgeVariant: "solid" },
  [VmState.PMSUSPENDED]: { label: "PM Suspended", color: "bg-blue-400", badgeVariant: "solid" },
  [VmState.NOSTATE]: { label: "No State", color: "bg-gray-300", badgeVariant: "outline" },
};

// Função para mapear VirtualMachine para VM
const mapVirtualMachineToVM = (vm: VirtualMachine): VM => ({
  name: vm.name,
  machineName: vm.machineName,
  state: vm.state,
  DefinedCPUS: vm.DefinedCPUS,
  DefinedRam: vm.DefinedRam,
  memoryMB: vm.memoryMB,
  diskSizeGB: vm.diskSizeGB,
  AllocatedGb: vm.AllocatedGb,
  network: vm.network,
  autoStart: vm.autoStart,
  hasVnc: Boolean((vm as any).hasvnc ?? vm.hasVnc ?? (vm as any).HasVnc),
  diskPath: vm.diskPath,
  ip: vm.ip,
  novnclink: vm.novnclink,
  novncPort: vm.novncPort,
  currentCpuUsage: vm.currentCpuUsage,
  currentMemoryUsageMB: vm.currentMemoryUsageMB,
  cpuCount: vm.cpuCount,
  isLive: Boolean((vm as any).IsLive ?? vm.isLive),
  machineType: (() => {
    const raw = (vm as any).MachineType ?? (vm as any).machineType;
    return typeof raw === "string" ? raw : "";
  })(),
  realHostMemUsageMB: (() => {
    const raw = (vm as any).RealHostMemUsage ?? (vm as any).realHostMemUsageMB;
    return typeof raw === "number" && Number.isFinite(raw) ? raw : 0;
  })(),
});

export default function VirtualMachinesScreen() {
  const colorScheme = useColorScheme();
  const { primaryButtonClass, primaryButtonTextClass, resolvedMode, isWeb } = usePrimaryButtonStyles();
  const cardIconButtonClass = isWeb
    ? "p-3 rounded-lg border border-outline-200 bg-background-0 dark:bg-[#0F1A2E] web:hover:border-primary-500 web:hover:bg-primary-50 web:transition-all web:duration-150 disabled:opacity-50"
    : resolvedMode === "dark"
      ? "p-3 rounded-lg border border-outline-200 bg-[#0F1A2E] disabled:opacity-50"
      : "p-3 rounded-lg border border-outline-200 bg-background-0 disabled:opacity-50";
  const cardDangerButtonClass = isWeb
    ? "p-3 rounded-lg border border-outline-200 bg-background-0 dark:bg-[#0F1A2E] web:hover:border-red-500 web:hover:bg-red-50 web:transition-all web:duration-150 disabled:opacity-50"
    : resolvedMode === "dark"
      ? "p-3 rounded-lg border border-outline-200 bg-[#0F1A2E] disabled:opacity-50"
      : "p-3 rounded-lg border border-outline-200 bg-background-0 disabled:opacity-50";
  const cardMenuIconClass = isWeb
    ? "text-[#9AA4B8] dark:text-[#8A94A8]"
    : resolvedMode === "dark"
      ? "text-[#8A94A8]"
      : "text-[#9AA4B8]";
  const cardIconColor = resolvedMode === "dark" ? "#E8EBF0" : "#0F172A";
  const cardMenuIconColor = resolvedMode === "dark" ? "#8A94A8" : "#9AA4B8";
  const cardDangerIconColor = "#DC2626";
  const [vms, setVms] = React.useState<VM[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [inventoryError, setInventoryError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [stateFilter, setStateFilter] = React.useState("All");
  const [refreshing, setRefreshing] = React.useState(false);
  const [energySummary, setEnergySummary] = React.useState<EnergySummary | null>(null);
  const [loadingVm, setLoadingVm] = React.useState<string | null>(null);
  const [openMenuFor, setOpenMenuFor] = React.useState<string | null>(null);
  const [detailsVm, setDetailsVm] = React.useState<VM | null>(null);
  // VM whose backup timeline modal is open (from details or the Actions menu).
  const [backupsVm, setBackupsVm] = React.useState<VM | null>(null);
  const router = useRouter();
  const [showActionsheet, setShowActionsheet] = React.useState(false);
  const [selectedVm, setSelectedVm] = React.useState<VM | null>(null);
  const [confirmAction, setConfirmAction] = React.useState<
    | null
    | {
      type: "delete" | "force-shutdown" | "shutdown" | "restart" | "pause" | "disable-tpm";
      vm: VM;
    }
  >(null);
  const [deleteVmConfirmName, setDeleteVmConfirmName] = React.useState("");
  const [openCreate, setOpenCreate] = React.useState(false);
  const [openImport, setOpenImport] = React.useState(false);
  const [editVm, setEditVm] = React.useState<VM | null>(null);
  const [cloneVm, setCloneVm] = React.useState<VM | null>(null);
  const [migrateVm, setMigrateVm] = React.useState<VM | null>(null);
  const [moveDiskVm, setMoveDiskVm] = React.useState<VM | null>(null);
  const [manageVmDisksVm, setManageVmDisksVm] = React.useState<VM | null>(null);
  const [backupVm, setBackupVm] = React.useState<VM | null>(null);
  const [updateCpuVm, setUpdateCpuVm] = React.useState<VM | null>(null);
  const [editVmXmlVm, setEditVmXmlVm] = React.useState<VM | null>(null);
  const [cpuPinVm, setCpuPinVm] = React.useState<VM | null>(null);
  const [restoreVm, setRestoreVm] = React.useState<VM | null>(null);
  const [changeVncVm, setChangeVncVm] = React.useState<VM | null>(null);
  const [addSshKeyVm, setAddSshKeyVm] = React.useState<VM | null>(null);
  const [pendingVmNames, setPendingVmNames] = React.useState<Set<string>>(new Set());
  const autostartDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const autostartInFlightRef = React.useRef<Set<string>>(new Set());
  const vmLiveDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const vmLiveInFlightRef = React.useRef<Set<string>>(new Set());
  const activeVncDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const activeVncInFlightRef = React.useRef<Set<string>>(new Set());
  const kvmHiddenDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const kvmHiddenInFlightRef = React.useRef<Set<string>>(new Set());
  const [tpmByVm, setTpmByVm] = React.useState<
    Record<string, { enabled: boolean; model: string } | null>
  >({});
  const hypervDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const hypervInFlightRef = React.useRef<Set<string>>(new Set());
  const ballooningDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const ballooningInFlightRef = React.useRef<Set<string>>(new Set());
  const hugepagesDesiredRef = React.useRef<Map<string, boolean>>(new Map());
  const hugepagesInFlightRef = React.useRef<Set<string>>(new Set());
  const [kvmHiddenStatusByVm, setKvmHiddenStatusByVm] = React.useState<
    Record<string, VmKvmHiddenUiState>
  >({});
  const [hypervStatusByVm, setHypervStatusByVm] = React.useState<
    Record<string, VmHypervUiState>
  >({});
  const [ballooningStatusByVm, setBallooningStatusByVm] = React.useState<
    Record<string, VmBallooningUiState>
  >({});
  const [hugepagesStatusByVm, setHugepagesStatusByVm] = React.useState<
    Record<string, VmHugepagesUiState>
  >({});
  const [mountOptions, setMountOptions] = React.useState<Mount[]>([]);
  const [slaveOptions, setSlaveOptions] = React.useState<Slave[]>([]);
  const [xmlTemplateOptions, setXmlTemplateOptions] = React.useState<XmlTemplate[]>([]);
  const [cloneOptionsLoading, setCloneOptionsLoading] = React.useState(false);
  const [deletingVm, setDeletingVm] = React.useState<string | null>(null);
  const [migratingVm, setMigratingVm] = React.useState<string | null>(null);
  const [exportingVm, setExportingVm] = React.useState<string | null>(null);
  const toast = useToast();
  const [showConsoleOptions, setShowConsoleOptions] = React.useState(false);
  const [consoleOptionsVm, setConsoleOptionsVm] = React.useState<VM | null>(null);
  const [machineResources, setMachineResources] = React.useState<Record<string, MachineResourceSnapshot>>({});
  const mountLookup = React.useMemo(() => {
    return mountOptions.map((mount) => {
      const { NfsShare } = mount;
      const label =
        NfsShare.Name?.trim() && NfsShare.Name.trim().length > 0
          ? NfsShare.Name.trim()
          : `${NfsShare.MachineName} • ${NfsShare.FolderPath}`;
      return {
        label,
        folderPath: (NfsShare.FolderPath ?? "").toLowerCase(),
        target: (NfsShare.Target ?? "").toLowerCase(),
        source: (NfsShare.Source ?? "").toLowerCase(),
      };
    });
  }, [mountOptions]);
  const getNfsShareLabelById = React.useCallback(
    (nfsShareId: number | null) => {
      if (nfsShareId == null) return "Unknown NFS share";
      const share = mountOptions.find((mount) => mount.NfsShare?.Id === nfsShareId)?.NfsShare;
      if (!share) return `NFS #${nfsShareId}`;
      return share.Name?.trim() || `${share.MachineName} • ${share.FolderPath}`;
    },
    [mountOptions]
  );
  const getNfsNameByDiskPath = React.useCallback(
    (diskPath?: string) => {
      if (!diskPath) return null;
      const normalized = diskPath.toLowerCase();
      const match = mountLookup.find(({ folderPath, target, source }) => {
        if (target && normalized.startsWith(target)) {
          return true;
        }
        if (folderPath && normalized.includes(folderPath)) {
          return true;
        }
        if (source && normalized.includes(source)) {
          return true;
        }
        return false;
      });
      return match?.label ?? null;
    },
    [mountLookup]
  );
  const detailsVmNfsName = detailsVm ? getNfsNameByDiskPath(detailsVm.diskPath) : null;
  const isExportingSelectedVm = selectedVm ? exportingVm === selectedVm.name : false;
  const selectedVmKvmHiddenState = selectedVm ? kvmHiddenStatusByVm[selectedVm.name] : undefined;
  const selectedVmKvmHiddenLoaded = Boolean(selectedVmKvmHiddenState?.hasLoaded);
  const selectedVmKvmHiddenLoading = Boolean(selectedVmKvmHiddenState?.isLoading);
  const selectedVmKvmHiddenEnabled =
    selectedVmKvmHiddenLoaded && Boolean(selectedVmKvmHiddenState?.hidden);
  const selectedVmKvmHiddenToggleDisabled =
    !selectedVm ||
    selectedVmKvmHiddenLoading ||
    !selectedVmKvmHiddenLoaded;
  const selectedVmKvmHiddenLabel = selectedVmKvmHiddenState?.error && !selectedVmKvmHiddenLoaded
    ? "KVM hidden (unavailable)"
    : !selectedVmKvmHiddenLoaded
      ? "KVM hidden (loading...)"
      : "KVM hidden";
  const selectedVmHypervState = selectedVm ? hypervStatusByVm[selectedVm.name] : undefined;
  const selectedVmHypervLoaded = Boolean(selectedVmHypervState?.hasLoaded);
  const selectedVmHypervLoading = Boolean(selectedVmHypervState?.isLoading);
  const selectedVmHypervEnabled =
    selectedVmHypervLoaded && Boolean(selectedVmHypervState?.hyperv);
  const selectedVmHypervToggleDisabled =
    !selectedVm ||
    selectedVmHypervLoading ||
    !selectedVmHypervLoaded;
  const selectedVmHypervLabel = selectedVmHypervState?.error && !selectedVmHypervLoaded
    ? "Hyper-V (unavailable)"
    : !selectedVmHypervLoaded
      ? "Hyper-V (loading...)"
      : "Hyper-V";
  // undefined = loading, null = unavailable
  const selectedVmTpm = selectedVm ? tpmByVm[selectedVm.name] : undefined;
  const selectedVmTpmEnabled = Boolean(selectedVmTpm?.enabled);
  const selectedVmTpmToggleDisabled =
    !selectedVm || !selectedVmTpm || selectedVm.state !== VmState.SHUTOFF;
  const selectedVmTpmLabel =
    selectedVmTpm === undefined
      ? "vTPM 2.0 (loading...)"
      : selectedVmTpm === null
        ? "vTPM 2.0 (unavailable)"
        : selectedVm?.state !== VmState.SHUTOFF
          ? "vTPM 2.0 (shut down VM to change)"
          : "vTPM 2.0";
  const onToggleTpm = () => {
    if (!selectedVm || selectedVmTpmToggleDisabled) return;
    setShowActionsheet(false);
    if (selectedVmTpmEnabled) {
      setConfirmAction({ type: "disable-tpm", vm: selectedVm });
    } else {
      void applyVmTpm(selectedVm.name, true);
    }
  };
  const selectedVmBallooningState = selectedVm ? ballooningStatusByVm[selectedVm.name] : undefined;
  const selectedVmBallooningLoaded = Boolean(selectedVmBallooningState?.hasLoaded);
  const selectedVmBallooningLoading = Boolean(selectedVmBallooningState?.isLoading);
  const selectedVmBallooningUnsupported =
    selectedVmBallooningLoaded && selectedVmBallooningState?.hasMemballoon === false;
  const selectedVmBallooningEnabled =
    selectedVmBallooningLoaded &&
    !selectedVmBallooningUnsupported &&
    Boolean(selectedVmBallooningState?.enabled);
  const selectedVmBallooningToggleDisabled =
    !selectedVm ||
    selectedVmBallooningLoading ||
    !selectedVmBallooningLoaded ||
    selectedVmBallooningUnsupported;
  const selectedVmBallooningLabel = selectedVmBallooningUnsupported
    ? "Ballooning (unsupported)"
    : selectedVmBallooningState?.error && !selectedVmBallooningLoaded
      ? "Ballooning (unavailable)"
      : !selectedVmBallooningLoaded
        ? "Ballooning (loading...)"
        : "Ballooning";
  const selectedVmHugepagesState = selectedVm ? hugepagesStatusByVm[selectedVm.name] : undefined;
  const selectedVmHugepagesLoaded = Boolean(selectedVmHugepagesState?.hasLoaded);
  const selectedVmHugepagesLoading = Boolean(selectedVmHugepagesState?.isLoading);
  const selectedVmHugepagesEnabled =
    selectedVmHugepagesLoaded && Boolean(selectedVmHugepagesState?.enabled);
  const selectedVmHugepagesToggleDisabled =
    !selectedVm ||
    selectedVmHugepagesLoading ||
    !selectedVmHugepagesLoaded;
  const selectedVmHugepagesLabel = selectedVmHugepagesState?.error && !selectedVmHugepagesLoaded
    ? "Hugepages (unavailable)"
    : !selectedVmHugepagesLoaded
      ? "Hugepages (loading...)"
      : "Hugepages";
  const isDeleteConfirmNameMatch =
    confirmAction?.type !== "delete" ||
    deleteVmConfirmName === confirmAction.vm.name;

  React.useEffect(() => {
    setDeleteVmConfirmName("");
  }, [confirmAction?.type, confirmAction?.vm.name]);

  const showToastMessage = React.useCallback(
    (
      title: string,
      description: string = "",
      actionType: "success" | "error" = "success"
    ) => {
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast
            nativeID={"toast-" + id}
            className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
            action={actionType}
          >
            <ToastTitle size="sm">{title}</ToastTitle>
            {description ? (
              <ToastDescription size="sm">{description}</ToastDescription>
            ) : null}
          </Toast>
        ),
      });
    },
    [toast]
  );

  const loadVmTpmStatus = React.useCallback(async (vmName: string) => {
    try {
      const status = await getVmTpm(vmName);
      setTpmByVm((prev) => ({ ...prev, [vmName]: { enabled: status.enabled, model: status.model } }));
    } catch (error) {
      console.error("Error loading vTPM:", error);
      setTpmByVm((prev) => ({ ...prev, [vmName]: null }));
    }
  }, []);

  const applyVmTpm = async (vmName: string, enabled: boolean) => {
    try {
      await setVmTpm(vmName, enabled);
      showToastMessage(`vTPM ${enabled ? "enabled" : "disabled"}`);
    } catch (error) {
      showToastMessage(
        "vTPM update failed",
        error instanceof Error && error.message ? error.message : "Unable to update vTPM.",
        "error"
      );
    } finally {
      void loadVmTpmStatus(vmName);
    }
  };


  const loadVmBallooningStatus = React.useCallback(
    async (vmName: string, options?: { silent?: boolean }) => {
      setBallooningStatusByVm((prev) => {
        const current = prev[vmName];
        return {
          ...prev,
          [vmName]: {
            hasLoaded: current?.hasLoaded ?? false,
            isLoading: true,
            enabled: current?.enabled ?? false,
            hasMemballoon: current?.hasMemballoon ?? true,
            error: null,
          },
        };
      });

      try {
        const status = await getVmBallooning(vmName);
        setBallooningStatusByVm((prev) => ({
          ...prev,
          [vmName]: {
            hasLoaded: true,
            isLoading: false,
            enabled: status.enabled,
            hasMemballoon: status.has_memballoon,
            error: null,
          },
        }));
      } catch (error) {
        console.error("Error loading ballooning status:", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to load ballooning status.";

        setBallooningStatusByVm((prev) => {
          const current = prev[vmName];
          return {
            ...prev,
            [vmName]: {
              hasLoaded: current?.hasLoaded ?? false,
              isLoading: false,
              enabled: current?.enabled ?? false,
              hasMemballoon: current?.hasMemballoon ?? true,
              error: message,
            },
          };
        });

        if (!options?.silent) {
          showToastMessage("Ballooning status failed", message, "error");
        }
      }
    },
    [showToastMessage]
  );

  const loadVmHugepagesStatus = React.useCallback(
    async (vmName: string, options?: { silent?: boolean }) => {
      setHugepagesStatusByVm((prev) => {
        const current = prev[vmName];
        return {
          ...prev,
          [vmName]: {
            hasLoaded: current?.hasLoaded ?? false,
            isLoading: true,
            enabled: current?.enabled ?? false,
            hasHugepages: current?.hasHugepages ?? false,
            memoryLocked: current?.memoryLocked ?? false,
            error: null,
          },
        };
      });

      try {
        const status = await getVmHugepages(vmName);
        setHugepagesStatusByVm((prev) => ({
          ...prev,
          [vmName]: {
            hasLoaded: true,
            isLoading: false,
            enabled: status.enabled,
            hasHugepages: status.has_hugepages,
            memoryLocked: status.memory_locked,
            error: null,
          },
        }));
      } catch (error) {
        console.error("Error loading hugepages status:", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to load hugepages status.";

        setHugepagesStatusByVm((prev) => {
          const current = prev[vmName];
          return {
            ...prev,
            [vmName]: {
              hasLoaded: current?.hasLoaded ?? false,
              isLoading: false,
              enabled: current?.enabled ?? false,
              hasHugepages: current?.hasHugepages ?? false,
              memoryLocked: current?.memoryLocked ?? false,
              error: message,
            },
          };
        });

        if (!options?.silent) {
          showToastMessage("Hugepages status failed", message, "error");
        }
      }
    },
    [showToastMessage]
  );

  const loadVmKvmHiddenStatus = React.useCallback(
    async (vmName: string, options?: { silent?: boolean }) => {
      setKvmHiddenStatusByVm((prev) => {
        const current = prev[vmName];
        return {
          ...prev,
          [vmName]: {
            hasLoaded: current?.hasLoaded ?? false,
            isLoading: true,
            hidden: current?.hidden ?? false,
            error: null,
          },
        };
      });

      try {
        const status = await getVmKvmHidden(vmName);
        setKvmHiddenStatusByVm((prev) => ({
          ...prev,
          [vmName]: {
            hasLoaded: true,
            isLoading: false,
            hidden: status.hidden,
            error: null,
          },
        }));
      } catch (error) {
        console.error("Error loading KVM hidden status:", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to load KVM hidden status.";

        setKvmHiddenStatusByVm((prev) => {
          const current = prev[vmName];
          return {
            ...prev,
            [vmName]: {
              hasLoaded: current?.hasLoaded ?? false,
              isLoading: false,
              hidden: current?.hidden ?? false,
              error: message,
            },
          };
        });

        if (!options?.silent) {
          showToastMessage("KVM hidden status failed", message, "error");
        }
      }
    },
    [showToastMessage]
  );

  const loadVmHypervStatus = React.useCallback(
    async (vmName: string, options?: { silent?: boolean }) => {
      setHypervStatusByVm((prev) => {
        const current = prev[vmName];
        return {
          ...prev,
          [vmName]: {
            hasLoaded: current?.hasLoaded ?? false,
            isLoading: true,
            hyperv: current?.hyperv ?? false,
            error: null,
          },
        };
      });

      try {
        const status = await getVmHyperv(vmName);
        setHypervStatusByVm((prev) => ({
          ...prev,
          [vmName]: {
            hasLoaded: true,
            isLoading: false,
            hyperv: status.hyperv,
            error: null,
          },
        }));
      } catch (error) {
        console.error("Error loading Hyper-V status:", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to load Hyper-V status.";

        setHypervStatusByVm((prev) => {
          const current = prev[vmName];
          return {
            ...prev,
            [vmName]: {
              hasLoaded: current?.hasLoaded ?? false,
              isLoading: false,
              hyperv: current?.hyperv ?? false,
              error: message,
            },
          };
        });

        if (!options?.silent) {
          showToastMessage("Hyper-V status failed", message, "error");
        }
      }
    },
    [showToastMessage]
  );

  const downloadTextFile = React.useCallback(
    async (content: string, fileName: string) => {
      if (Platform.OS === "web") {
        const blob = new Blob([content], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        return fileName;
      }

      const baseDir = FileSystem.documentDirectory ?? FileSystem.cacheDirectory;
      if (!baseDir) {
        throw new Error("Unable to access the storage directory.");
      }
      const fileUri = `${baseDir}${fileName}`;
      await FileSystem.writeAsStringAsync(fileUri, content, {
        encoding: FileSystem.EncodingType.UTF8,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "text/plain",
          dialogTitle: fileName,
          UTI: "public.plain-text",
        });
      }
      return fileUri;
    },
    []
  );

  const handleExportVm = React.useCallback(
    async (vmToExport: VM) => {
      if (Platform.OS !== "web") {
        showToastMessage(
          "Export unavailable",
          "Export VM is only supported on the web version.",
          "error"
        );
        return;
      }
      setExportingVm(vmToExport.name);
      try {
        const { url, token } = await getVmExportUrl(vmToExport.name);
        const targetUrl = token ? `${url}?token=${encodeURIComponent(token)}` : url;
        const opened = globalThis.window?.open(targetUrl, "_blank", "noopener,noreferrer");
        if (!opened) {
          throw new Error("Browser blocked the export tab. Allow popups for this site.");
        }
        showToastMessage("Export started", "The VM disk download opened in a new tab.");
      } catch (error) {
        console.error("Error exporting VM:", error);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to export VM disk.";
        showToastMessage("Error exporting VM", message, "error");
      } finally {
        setExportingVm(null);
      }
    },
    [showToastMessage]
  );

  const handleOpenBackup = React.useCallback(
    (vm: VM) => {
      if (cloneOptionsLoading) {
        showToastMessage(
          "Loading NFS shares",
          "Please wait a moment and try again.",
          "error"
        );
        return;
      }
      if (mountOptions.length === 0) {
        showToastMessage(
          "No NFS shares found",
          "Create an NFS mount before starting a backup.",
          "error"
        );
        return;
      }
      setBackupVm(vm);
    },
    [cloneOptionsLoading, mountOptions.length, showToastMessage]
  );

  const handleConsoleAction = React.useCallback(
    async (action: "browser" | "sprite" | "guest") => {
      const vm = consoleOptionsVm;
      if (!vm) return;
      setShowConsoleOptions(false);
      setConsoleOptionsVm(null);

      const apiBase = getApiBaseUrl();
      if (!apiBase) {
        showToastMessage(
          "Domain not configured",
          "Update the base URL before accessing the console.",
          "error"
        );
        return;
      }

      const normalizedBase = apiBase.replace(/\/+$/, "");
      const appBaseUrl =
        normalizedBase.replace(/\/api$/i, "") || normalizedBase;

      try {
        if (action === "browser") {
          const target = `${normalizedBase}/novnc/vnc.html?path=${encodeURIComponent(
            `/novnc/ws?vm=${vm.name}`
          )}`;
          if (Platform.OS === "web") {
            const webWindow = globalThis.window;
            if (webWindow) {
              const opened = webWindow.open(target, "_blank");
              if (opened) {
                opened.opener = null;
              } else {
                showToastMessage(
                  "Error",
                  "Could not open the new console tab.",
                  "error"
                );
              }
            } else {
              showToastMessage("Error", "Could not open the console in the browser.", "error");
            }
          } else {
            await WebBrowser.openBrowserAsync(appBaseUrl);
          }
          return;
        }

        if (action === "sprite") {
          const spriteText = await apiFetch<string>(
            `/novnc/sprite/${encodeURIComponent(vm.name)}`,
            {
              headers: {
                Accept: "text/plain",
              },
            }
          );
          const fileName = `${vm.name}.vv`;
          await downloadTextFile(spriteText, fileName);
          showToastMessage("Sprite saved", "The .vv file was generated.");
          return;
        }

        if (action === "guest") {
          const guestUrl = `${normalizedBase}/guest_api/guest_page/${encodeURIComponent(
            vm.name
          )}`;
          await Clipboard.setStringAsync(guestUrl);
          showToastMessage("Link copied", "Guest URL copied to the clipboard.");
          return;
        }
      } catch (error) {
        console.error("Error executing console action:", error);
        const message =
          error instanceof Error && error.message ? error.message : "Failed to perform the action.";
        showToastMessage("Error", message, "error");
      }
    },
    [consoleOptionsVm, showToastMessage]
  );

  const fetchAndSetVms = React.useCallback(async () => {
    const data = await getAllVMs().catch((error) => {
      setInventoryError(error instanceof Error ? error.message : "Could not load the VM inventory.");
      throw error;
    });
    setInventoryError(null);
    const vmArray = Array.isArray(data) ? data : [];
    setVms(vmArray.map(mapVirtualMachineToVM));
    setPendingVmNames((prev) => {
      const next = new Set(prev);
      vmArray.forEach((vm) => next.delete(vm.name));
      return new Set(next);
    });
    return data;
  }, []);

  const handleVmWsMessage = React.useCallback(
    (payload: any) => {
      const toFiniteNumber = (value: any): number | undefined => {
        const num =
          typeof value === "string" && value.trim() !== ""
            ? Number(value)
            : value;
        return typeof num === "number" && Number.isFinite(num) ? num : undefined;
      };
      const toBoolean = (value: any): boolean | undefined => {
        if (typeof value === "boolean") {
          return value;
        }
        if (typeof value === "string") {
          const normalized = value.trim().toLowerCase();
          if (normalized === "true") {
            return true;
          }
          if (normalized === "false") {
            return false;
          }
        }
        return undefined;
      };
      const toOptionalString = (value: any): string | undefined =>
        typeof value === "string" ? value : undefined;

      let parsed = payload;
      try {
        if (typeof payload === "string") {
          parsed = JSON.parse(payload);
        }
      } catch (err) {
        console.warn("WS parse error:", err);
        return;
      }
      if (!parsed || parsed.type !== "VMInfo") {
        return;
      }

      let vmArray = parsed.data;
      try {
        if (typeof vmArray === "string") {
          vmArray = JSON.parse(vmArray);
        }
      } catch (err) {
        console.warn("WS VMInfo data parse error:", err);
        return;
      }
      if (!Array.isArray(vmArray)) {
        return;
      }

      setVms((prev) => {
        const updates = new Map<string, Partial<VM>>();

        vmArray.forEach((info: any) => {
          if (!info || !info.name) return;
          const patch: Partial<VM> = {};
          const setIfDefined = <K extends keyof VM>(key: K, value: VM[K] | undefined) => {
            if (value !== undefined) {
              patch[key] = value;
            }
          };

          setIfDefined("machineName", info.machineName ?? info.MachineName);
          setIfDefined("state", info.state);
          setIfDefined("novncPort", info.novncPort);
          setIfDefined("cpuCount", toFiniteNumber(info.cpuCount) as any);
          setIfDefined("memoryMB", toFiniteNumber(info.memoryMB) as any);
          setIfDefined("currentCpuUsage", toFiniteNumber(info.currentCpuUsage) as any);
          setIfDefined("currentMemoryUsageMB", toFiniteNumber(info.currentMemoryUsageMB) as any);
          setIfDefined("diskSizeGB", toFiniteNumber(info.diskSizeGB) as any);
          setIfDefined("diskPath", info.diskPath);
          setIfDefined("ip", info.ip);
          setIfDefined("network", info.network);
          setIfDefined("hasVnc", toBoolean(info.hasvnc ?? info.hasVnc ?? info.HasVnc) as any);
          setIfDefined("DefinedCPUS", toFiniteNumber(info.DefinedCPUS) as any);
          setIfDefined("DefinedRam", toFiniteNumber(info.DefinedRam) as any);
          setIfDefined("AllocatedGb", toFiniteNumber(info.AllocatedGb) as any);
          setIfDefined("isLive", info.IsLive ?? info.isLive);
          setIfDefined("machineType", toOptionalString(info.MachineType ?? info.machineType) as any);
          setIfDefined(
            "realHostMemUsageMB",
            toFiniteNumber(info.RealHostMemUsage ?? info.realHostMemUsageMB) as any
          );

          if (Object.keys(patch).length > 0) {
            updates.set(info.name, patch);
          }
        });

        if (updates.size === 0) {
          return prev;
        }

        const nextList: VM[] = [];

        // Update existing VMs
        prev.forEach((vm) => {
          const patch = updates.get(vm.name);
          if (patch) {
            nextList.push({ ...vm, ...patch });
            updates.delete(vm.name);
          } else {
            nextList.push(vm);
          }
        });

        // Add new VMs from websocket (fallback defaults for missing fields)
        updates.forEach((patch, name) => {
          const base: VM = {
            name,
            machineName: (patch.machineName as string) ?? "",
            state: (patch.state as VmState) ?? VmState.UNKNOWN,
            DefinedCPUS: (patch.DefinedCPUS as number) ?? 0,
            DefinedRam: (patch.DefinedRam as number) ?? 0,
            memoryMB: (patch.memoryMB as number) ?? 0,
            diskSizeGB: (patch.diskSizeGB as number) ?? 0,
            AllocatedGb: (patch.AllocatedGb as number) ?? 0,
            network: (patch.network as string) ?? "",
            autoStart: false,
            hasVnc: false,
            diskPath: (patch.diskPath as string) ?? "",
            ip: (patch.ip as string[]) ?? [],
            novnclink: "",
            novncPort: (patch.novncPort as string) ?? "",
            currentCpuUsage: (patch.currentCpuUsage as number) ?? 0,
            currentMemoryUsageMB: (patch.currentMemoryUsageMB as number) ?? 0,
            cpuCount: (patch.cpuCount as number) ?? 0,
            isLive: (patch.isLive as boolean) ?? false,
            machineType: (patch.machineType as string) ?? "",
            realHostMemUsageMB: (patch.realHostMemUsageMB as number) ?? 0,
          };
          nextList.push({ ...base, ...patch });
        });

        return nextList;
      });
    },
    []
  );

  const loadEnergy = React.useCallback(async () => {
    try {
      setEnergySummary(await getEnergySummary());
    } catch {
      setEnergySummary(null);
    }
  }, []);

  // Initial fetch of VMs
  React.useEffect(() => {
    const fetchVMs = async () => {
      try {
        await fetchAndSetVms();
      } catch (error) {
        console.error("Error loading VMs:", error);
        toast.show({
          placement: "top",
          render: ({ id }) => (
            <Toast nativeID={"toast-" + id} className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row" action="error">
              <ToastTitle size="sm">Error loading VMs</ToastTitle>
            </Toast>
          )
        });
      } finally {
        setLoading(false);
      }
    };
    fetchVMs();
    void loadEnergy();
  }, [fetchAndSetVms, loadEnergy, toast]);

  React.useEffect(() => {
    const fetchCloneOptions = async () => {
      setCloneOptionsLoading(true);
      try {
        const [mountsResp, slavesResp, xmlTemplatesResp] = await Promise.all([
          listMounts(),
          listSlaves(),
          listXmlTemplates().catch((err) => {
            console.warn("Error loading XML templates:", err);
            return [] as XmlTemplate[];
          }),
        ]);
        const mounts = Array.isArray(mountsResp) ? mountsResp : [];
        const slaves = Array.isArray(slavesResp) ? slavesResp : [];
        const templates = Array.isArray(xmlTemplatesResp) ? xmlTemplatesResp : [];
        setMountOptions(mounts);
        setSlaveOptions(slaves);
        setXmlTemplateOptions(templates);
      } catch (error) {
        console.error("Error loading NFS/Slaves:", error);
        toast.show({
          placement: "top",
          render: ({ id }) => (
            <Toast
              nativeID={"toast-" + id}
              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
              action="error"
            >
              <ToastTitle size="sm">Failed to list NFS/Slaves</ToastTitle>
            </Toast>
          ),
        });
      } finally {
        setCloneOptionsLoading(false);
      }
    };
    fetchCloneOptions();
  }, [toast]);

  const machineNames = React.useMemo(() => {
    return Array.from(
      new Set(
        vms
          .map((vm) => vm.machineName)
          .filter((name): name is string => Boolean(name && name.trim().length > 0))
      )
    );
  }, [vms]);

  const machinesMissingResources = React.useMemo(() => {
    return machineNames.filter((name) => !machineResources[name]);
  }, [machineNames, machineResources]);

  React.useEffect(() => {
    if (!machinesMissingResources.length) {
      return;
    }

    let isCancelled = false;
    const loadResources = async () => {
      const entries = await Promise.all(
        machinesMissingResources.map(async (machineName) => {
          try {
            const [cpu, mem] = await Promise.all([getCpuInfo(machineName), getMemInfo(machineName)]);
            const totalVcpus = Array.isArray(cpu?.cores) ? cpu.cores.length : null;
            const totalRamMb =
              mem && typeof mem.totalMb === "number" && Number.isFinite(mem.totalMb) ? mem.totalMb : null;
            return { machineName, totalRamMb, totalVcpus };
          } catch (error) {
            console.warn("Failed to load resources for machine", machineName, error);
            return { machineName, totalRamMb: null, totalVcpus: null };
          }
        })
      );

      if (isCancelled) {
        return;
      }

      setMachineResources((prev) => {
        const next = { ...prev };
        entries.forEach(({ machineName, totalRamMb, totalVcpus }) => {
          next[machineName] = { totalRamMb, totalVcpus };
        });
        return next;
      });
    };

    loadResources();
    return () => {
      isCancelled = true;
    };
  }, [machinesMissingResources]);

  const vmsBySlave = React.useMemo(() => {
    const grouped: Record<string, VM[]> = {};
    const sorted = [...vms].sort((a, b) => {
      const machineCompare = a.machineName.localeCompare(b.machineName, undefined, {
        sensitivity: "base",
        numeric: true,
      });
      if (machineCompare !== 0) {
        return machineCompare;
      }
      return a.name.localeCompare(b.name, undefined, {
        sensitivity: "base",
        numeric: true,
      });
    });
    sorted.forEach((vm) => {
      if (!grouped[vm.machineName]) {
        grouped[vm.machineName] = [];
      }
      grouped[vm.machineName].push(vm);
    });
    return grouped;
  }, [vms]);

  const vmsBySlaveEntries = React.useMemo(() => {
    return Object.keys(vmsBySlave)
      .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true }))
      .map((slaveName) => [slaveName, vmsBySlave[slaveName].filter((vm) => {
        const matchesState = stateFilter === "All"
          || (stateFilter === "Running" && vm.state === VmState.RUNNING)
          || (stateFilter === "Stopped" && vm.state === VmState.SHUTOFF)
          || (stateFilter === "Paused" && vm.state === VmState.PAUSED)
          || (stateFilter === "Other" && ![VmState.RUNNING, VmState.SHUTOFF, VmState.PAUSED].includes(vm.state));
        return matchesState && [vm.name, vm.machineName, vm.network, ...vm.ip]
          .some((value) => value.toLowerCase().includes(query.trim().toLowerCase()));
      })] as const)
      .filter(([, machines]) => machines.length > 0);
  }, [vmsBySlave, query, stateFilter]);

  const energyByVm = React.useMemo(() => {
    const map: Record<string, EnergySummary["vms"][number]> = {};
    energySummary?.vms.forEach((row) => {
      map[row.name] = row;
    });
    return map;
  }, [energySummary]);

  const hasActiveFilters = query.trim().length > 0 || stateFilter !== "All";
  const visibleVmCount = vmsBySlaveEntries.reduce((sum, [, machines]) => sum + machines.length, 0);
  const clearFilters = () => {
    setQuery("");
    setStateFilter("All");
  };

  const formatMemory = (mb: number) => {
    return mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;
  };

  const formatDiskSize = (gb: number) => {
    if (!Number.isFinite(gb)) {
      return "0 GB";
    }
    const normalized = gb >= 100 ? gb.toFixed(0) : gb.toFixed(1);
    return `${Number(normalized)} GB`;
  };

  const formatPercentUsage = (value: number) => {
    if (!Number.isFinite(value)) {
      return "0%";
    }
    const clamped = Math.min(100, Math.max(0, value));
    return `${Math.round(clamped)}%`;
  };

  const stats = React.useMemo(() => {
    const total = vms.length;
    const running = vms.filter((vm) => vm.state === VmState.RUNNING).length;
    const stopped = vms.filter((vm) => vm.state === VmState.SHUTOFF).length;
    const paused = vms.filter((vm) => vm.state === VmState.PAUSED).length;
    const totalVcpu = vms.reduce((sum, vm) => sum + vm.DefinedCPUS, 0);
    const totalMemoryGB = (vms.reduce((sum, vm) => sum + vm.DefinedRam, 0) / 1024).toFixed(1);
    return { total, running, stopped, paused, other: total - running - stopped - paused, totalVcpu, totalMemoryGB };
  }, [vms]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      Haptics.selectionAsync();
      await Promise.all([fetchAndSetVms(), loadEnergy()]);
      toast.show({
        placement: "top", render: ({ id }) => (
          <Toast nativeID={"toast-" + id} className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row" action="success">
            <ToastTitle size="sm">Updated</ToastTitle>
          </Toast>
        )
      });
    } catch (error) {
      console.error("Error updating VMs:", error);
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={"toast-" + id} className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row" action="error">
            <ToastTitle size="sm">Error updating</ToastTitle>
          </Toast>
        )
      });
    } finally {
      setRefreshing(false);
    }
  };

  const handleNewVM = () => {
    setOpenCreate(true);
  };

  const processWsPayload = React.useCallback(
    async (payload: any) => {
      let message: any = payload;

      if (payload instanceof Blob) {
        try {
          message = await payload.text();
        } catch (err) {
          console.warn("WS Blob read error:", err);
          return;
        }
      } else if (payload instanceof ArrayBuffer) {
        try {
          const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;
          message = decoder ? decoder.decode(payload) : payload;
        } catch (err) {
          console.warn("WS ArrayBuffer decode error:", err);
          return;
        }
      } else if (ArrayBuffer.isView(payload)) {
        try {
          const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;
          message = decoder ? decoder.decode(payload.buffer) : payload;
        } catch (err) {
          console.warn("WS BufferView decode error:", err);
          return;
        }
      }

      handleVmWsMessage(message);
    },
    [handleVmWsMessage]
  );

  React.useEffect(() => {
    const unsubscribe = subscribeToHyperHiveWebsocket((msg) => {
      void processWsPayload(msg);
    });
    ensureHyperHiveWebsocket().catch((err) => {
      console.error("Error starting WebSocket:", err);
    });
    return unsubscribe;
  }, [handleVmWsMessage, processWsPayload]);

  React.useEffect(() => {
    const interval = setInterval(() => {
      fetchAndSetVms().catch((err) => {
        console.warn("Error updating VMs (interval):", err);
      });
      void loadEnergy();
    }, 10_000);
    return () => clearInterval(interval);
  }, [fetchAndSetVms, loadEnergy]);

  React.useEffect(() => {
    if (!showActionsheet || !selectedVm) {
      return;
    }
    void loadVmKvmHiddenStatus(selectedVm.name, { silent: true });
    void loadVmHypervStatus(selectedVm.name, { silent: true });
    void loadVmTpmStatus(selectedVm.name);
    void loadVmBallooningStatus(selectedVm.name, { silent: true });
    void loadVmHugepagesStatus(selectedVm.name, { silent: true });
  }, [
    showActionsheet,
    selectedVm?.name,
    loadVmKvmHiddenStatus,
    loadVmHypervStatus,
    loadVmTpmStatus,
    loadVmBallooningStatus,
    loadVmHugepagesStatus,
  ]);

  const handleVmAction = async (vmName: string, action: string) => {
    setLoadingVm(vmName);
    Haptics.selectionAsync();
    try {
      if (action === "pause") {
        await pauseVM(vmName);
      } else if (action === "resume") {
        await resumeVM(vmName);
      } else if (action === "restart") {
        await restartVM(vmName);
      } else if (action === "shutdown") {
        await shutdownVM(vmName);
      } else if (action === "force-shutdown") {
        await forceShutdownVM(vmName);
      } else if (action === "start") {
        await startVM(vmName);
      }

      await fetchAndSetVms();
      toast.show({
        placement: "top", render: ({ id }) => (
          <Toast nativeID={"toast-" + id} className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row" action="success">
            <ToastTitle size="sm">{action} executed</ToastTitle>
          </Toast>
        )
      });
    } catch (error) {
      console.error("Error performing action on VM:", error);
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={"toast-" + id} className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row" action="error">
            <ToastTitle size="sm">Error performing action</ToastTitle>
          </Toast>
        )
      });
    } finally {
      setLoadingVm(null);
    }
  };

  const handleToggleAutostart = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const previousValue = vm.autoStart;
    const updateLocalAutostart = (value: boolean) => {
      setVms((prev) => prev.map((v) => v.name === vmName ? { ...v, autoStart: value } : v));
      setSelectedVm((prev) => (prev?.name === vmName ? { ...prev, autoStart: value } : prev));
      setDetailsVm((prev) => (prev?.name === vmName ? { ...prev, autoStart: value } : prev));
    };

    updateLocalAutostart(checked);
    Haptics.selectionAsync();

    autostartDesiredRef.current.set(vmName, checked);
    if (autostartInFlightRef.current.has(vmName)) {
      return;
    }

    autostartInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = autostartDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          autostartDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmAutostart(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`Auto-start ${lastApplied ? "enabled" : "disabled"}`);
          void fetchAndSetVms().catch((error) => {
            console.warn("Error refreshing VMs after auto-start update:", error);
          });
        }
      } catch (error) {
        console.error("Error updating auto-start:", error);
        autostartDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalAutostart(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update auto-start.";
        showToastMessage("Auto-start update failed", message, "error");
        void fetchAndSetVms().catch((err) => {
          console.warn("Error refreshing VMs after auto-start update failure:", err);
        });
      } finally {
        autostartInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleToggleVmLive = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const previousValue = vm.isLive;
    const updateLocalVmLive = (value: boolean) => {
      setVms((prev) => prev.map((v) => v.name === vmName ? { ...v, isLive: value } : v));
      setSelectedVm((prev) => (prev?.name === vmName ? { ...prev, isLive: value } : prev));
      setDetailsVm((prev) => (prev?.name === vmName ? { ...prev, isLive: value } : prev));
    };

    updateLocalVmLive(checked);
    Haptics.selectionAsync();

    vmLiveDesiredRef.current.set(vmName, checked);
    if (vmLiveInFlightRef.current.has(vmName)) {
      return;
    }

    vmLiveInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = vmLiveDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          vmLiveDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmLive(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`Live VM ${lastApplied ? "enabled" : "disabled"}`);
          void fetchAndSetVms().catch((error) => {
            console.warn("Error refreshing VMs after live update:", error);
          });
        }
      } catch (error) {
        console.error("Error updating live VM:", error);
        vmLiveDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalVmLive(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update live VM.";
        showToastMessage("Live VM update failed", message, "error");
        void fetchAndSetVms().catch((err) => {
          console.warn("Error refreshing VMs after live update failure:", err);
        });
      } finally {
        vmLiveInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleToggleActiveVnc = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const previousValue = vm.hasVnc;
    const updateLocalActiveVnc = (value: boolean) => {
      setVms((prev) => prev.map((v) => (v.name === vmName ? { ...v, hasVnc: value } : v)));
      setSelectedVm((prev) => (prev?.name === vmName ? { ...prev, hasVnc: value } : prev));
      setDetailsVm((prev) => (prev?.name === vmName ? { ...prev, hasVnc: value } : prev));
    };

    updateLocalActiveVnc(checked);
    Haptics.selectionAsync();

    activeVncDesiredRef.current.set(vmName, checked);
    if (activeVncInFlightRef.current.has(vmName)) {
      return;
    }

    activeVncInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = activeVncDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          activeVncDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmActiveVnc(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`Active VNC ${lastApplied ? "enabled" : "disabled"}`);
          void fetchAndSetVms().catch((error) => {
            console.warn("Error refreshing VMs after Active VNC update:", error);
          });
        }
      } catch (error) {
        console.error("Error updating Active VNC:", error);
        activeVncDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalActiveVnc(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update Active VNC.";
        showToastMessage("Active VNC update failed", message, "error");
        void fetchAndSetVms().catch((err) => {
          console.warn("Error refreshing VMs after Active VNC update failure:", err);
        });
      } finally {
        activeVncInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleToggleKvmHidden = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const currentState = kvmHiddenStatusByVm[vmName];
    if (!currentState?.hasLoaded) {
      return;
    }

    const previousValue = currentState.hidden;
    const updateLocalKvmHidden = (value: boolean) => {
      setKvmHiddenStatusByVm((prev) => {
        const current = prev[vmName] ?? {
          hasLoaded: true,
          isLoading: false,
          hidden: previousValue,
          error: null,
        };
        return {
          ...prev,
          [vmName]: {
            ...current,
            hasLoaded: true,
            hidden: value,
            error: null,
          },
        };
      });
    };

    updateLocalKvmHidden(checked);
    Haptics.selectionAsync();

    kvmHiddenDesiredRef.current.set(vmName, checked);
    if (kvmHiddenInFlightRef.current.has(vmName)) {
      return;
    }

    kvmHiddenInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = kvmHiddenDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          kvmHiddenDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmKvmHidden(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`KVM hidden ${lastApplied ? "enabled" : "disabled"}`);
          void loadVmKvmHiddenStatus(vmName, { silent: true });
        }
      } catch (error) {
        console.error("Error updating KVM hidden:", error);
        kvmHiddenDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalKvmHidden(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update KVM hidden.";
        showToastMessage("KVM hidden update failed", message, "error");
        void loadVmKvmHiddenStatus(vmName, { silent: true });
      } finally {
        kvmHiddenInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleToggleHyperv = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const currentState = hypervStatusByVm[vmName];
    if (!currentState?.hasLoaded) {
      return;
    }

    const previousValue = currentState.hyperv;
    const updateLocalHyperv = (value: boolean) => {
      setHypervStatusByVm((prev) => {
        const current = prev[vmName] ?? {
          hasLoaded: true,
          isLoading: false,
          hyperv: previousValue,
          error: null,
        };
        return {
          ...prev,
          [vmName]: {
            ...current,
            hasLoaded: true,
            hyperv: value,
            error: null,
          },
        };
      });
    };

    updateLocalHyperv(checked);
    Haptics.selectionAsync();

    hypervDesiredRef.current.set(vmName, checked);
    if (hypervInFlightRef.current.has(vmName)) {
      return;
    }

    hypervInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = hypervDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          hypervDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmHyperv(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`Hyper-V ${lastApplied ? "enabled" : "disabled"}`);
          void loadVmHypervStatus(vmName, { silent: true });
        }
      } catch (error) {
        console.error("Error updating Hyper-V:", error);
        hypervDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalHyperv(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update Hyper-V.";
        showToastMessage("Hyper-V update failed", message, "error");
        void loadVmHypervStatus(vmName, { silent: true });
      } finally {
        hypervInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleToggleBallooning = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const currentState = ballooningStatusByVm[vmName];
    if (!currentState?.hasLoaded || currentState.hasMemballoon === false) {
      return;
    }

    const previousValue = currentState.enabled;
    const updateLocalBallooning = (value: boolean) => {
      setBallooningStatusByVm((prev) => {
        const current = prev[vmName] ?? {
          hasLoaded: true,
          isLoading: false,
          enabled: previousValue,
          hasMemballoon: true,
          error: null,
        };
        return {
          ...prev,
          [vmName]: {
            ...current,
            hasLoaded: true,
            enabled: value,
            error: null,
          },
        };
      });
    };

    updateLocalBallooning(checked);
    Haptics.selectionAsync();

    ballooningDesiredRef.current.set(vmName, checked);
    if (ballooningInFlightRef.current.has(vmName)) {
      return;
    }

    ballooningInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = ballooningDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          ballooningDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmBallooning(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`Ballooning ${lastApplied ? "enabled" : "disabled"}`);
          void loadVmBallooningStatus(vmName, { silent: true });
        }
      } catch (error) {
        console.error("Error updating ballooning:", error);
        ballooningDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalBallooning(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update ballooning.";
        showToastMessage("Ballooning update failed", message, "error");
        void loadVmBallooningStatus(vmName, { silent: true });
      } finally {
        ballooningInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleToggleHugepages = (vm: VM, checked: boolean) => {
    const vmName = vm.name;
    const currentState = hugepagesStatusByVm[vmName];
    if (!currentState?.hasLoaded) {
      return;
    }

    const previousValue = currentState.enabled;
    const updateLocalHugepages = (value: boolean) => {
      setHugepagesStatusByVm((prev) => {
        const current = prev[vmName] ?? {
          hasLoaded: true,
          isLoading: false,
          enabled: previousValue,
          hasHugepages: previousValue,
          memoryLocked: false,
          error: null,
        };
        return {
          ...prev,
          [vmName]: {
            ...current,
            hasLoaded: true,
            enabled: value,
            hasHugepages: value,
            error: null,
          },
        };
      });
    };

    updateLocalHugepages(checked);
    Haptics.selectionAsync();

    hugepagesDesiredRef.current.set(vmName, checked);
    if (hugepagesInFlightRef.current.has(vmName)) {
      return;
    }

    hugepagesInFlightRef.current.add(vmName);
    void (async () => {
      let lastApplied: boolean | undefined;
      try {
        while (true) {
          const desired = hugepagesDesiredRef.current.get(vmName);
          if (desired === undefined) {
            break;
          }
          hugepagesDesiredRef.current.delete(vmName);
          if (lastApplied !== undefined && desired === lastApplied) {
            continue;
          }
          await setVmHugepages(vmName, desired);
          lastApplied = desired;
        }

        if (lastApplied !== undefined) {
          showToastMessage(`Hugepages ${lastApplied ? "enabled" : "disabled"}`);
          void loadVmHugepagesStatus(vmName, { silent: true });
        }
      } catch (error) {
        console.error("Error updating hugepages:", error);
        hugepagesDesiredRef.current.delete(vmName);
        const fallbackValue = lastApplied ?? previousValue;
        updateLocalHugepages(fallbackValue);
        const message =
          error instanceof Error && error.message
            ? error.message
            : "Unable to update hugepages.";
        showToastMessage("Hugepages update failed", message, "error");
        void loadVmHugepagesStatus(vmName, { silent: true });
      } finally {
        hugepagesInFlightRef.current.delete(vmName);
      }
    })();
  };

  const handleDelete = (vm: VM) => {
    setConfirmAction({ type: "delete", vm });
  };

  const refreshControlTint = colorScheme === "dark" ? "#F8FAFC" : "#0F172A";
  const refreshControlBackground = colorScheme === "dark" ? "#0E1524" : "#E2E8F0";

  return (
    <Box className="flex-1 bg-background-0 dark:bg-[#070D19] web:bg-background-0">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 64 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={refreshControlTint}
            colors={[refreshControlTint]}
            progressBackgroundColor={refreshControlBackground}
          />
        }
      >
        <Box className="p-4 pt-24 web:px-6 web:pb-8 web:pt-24 web:lg:px-10 web:max-w-screen-2xl web:mx-auto web:w-full">
          <HStack className="justify-between items-start mb-3 flex-col gap-4 web:lg:flex-row web:lg:items-start">
            <VStack className="flex-1">
              <Heading
                size="2xl"
                className="text-typography-900 dark:text-[#E8EBF0] web:text-4xl"
                style={{ fontFamily: "Inter_700Bold" }}
              >
                Virtual Machines
              </Heading>
              <Text className="text-typography-600 dark:text-[#8A94A8] text-sm web:text-base max-w-3xl mt-2">
                Monitor resources and manage virtual machines across your hosts.
              </Text>
            </VStack>
            <HStack className="gap-2 flex-wrap web:flex-nowrap">
              <Button
                variant="outline"
                size="md"
                onPress={handleRefresh}
                accessibilityLabel="Refresh virtual machines"
                disabled={loading || refreshing}
                className="rounded-xl border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]"
              >
                {refreshing ? (
                  <ButtonSpinner />
                ) : (
                  <ButtonIcon
                    as={RefreshCw}
                    className="text-typography-700 dark:text-[#E8EBF0]"
                  />
                )}
              </Button>
              {Platform.OS === "web" ? (
                <Button
                  variant="outline"
                  size="md"
                  onPress={() => setOpenImport(true)}
                  className="rounded-xl border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]"
                >
                  <ButtonIcon
                    as={Upload}
                    className="text-typography-700 dark:text-[#E8EBF0]"
                  />
                  <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">
                    Import VM
                  </ButtonText>
                </Button>
              ) : null}
              <Button
                size="md"
                onPress={handleNewVM}
                className={`rounded-xl ${primaryButtonClass}`}
              >
                <ButtonIcon
                  as={Plus}
                  className={`${primaryButtonTextClass}`}
                />
                <ButtonText className={primaryButtonTextClass}>
                  New VM
                </ButtonText>
              </Button>
            </HStack>
          </HStack>

          <HStack className="mt-6 mb-6 py-4 gap-x-6 gap-y-3 flex-wrap web:flex-wrap border-y border-outline-200 dark:border-[#2A3B52]">
            <Text className="shrink-0 text-sm text-typography-700 dark:text-[#E8EBF0]">{loading || (inventoryError && !vms.length) ? "—" : stats.total} VMs</Text>
            <Text className="shrink-0 text-sm text-typography-700 dark:text-[#E8EBF0]">{loading || (inventoryError && !vms.length) ? "—" : stats.running} running</Text>
            <Text className="shrink-0 text-sm text-typography-700 dark:text-[#E8EBF0]">{loading || (inventoryError && !vms.length) ? "—" : stats.stopped} stopped</Text>
            <Text className="shrink-0 text-sm text-typography-700 dark:text-[#E8EBF0]">{loading || (inventoryError && !vms.length) ? "—" : stats.paused} paused</Text>
            {stats.other > 0 ? <Text className="shrink-0 text-sm text-typography-700 dark:text-[#E8EBF0]">{stats.other} other</Text> : null}
            <Text className="shrink-0 text-sm text-typography-600 dark:text-[#8A94A8]">Allocated: {loading || (inventoryError && !vms.length) ? "—" : stats.totalVcpu} vCPUs · {loading || (inventoryError && !vms.length) ? "—" : stats.totalMemoryGB} GB RAM</Text>
          </HStack>

          <VStack className="gap-4 mb-6 web:lg:flex-row web:lg:items-end">
            <VStack className="flex-1 min-w-0 gap-2">
              <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">Search virtual machines</Text>
              <Input className="h-11 rounded-lg border-outline-200 dark:border-[#2A3B52]">
                <InputField value={query} onChangeText={setQuery} accessibilityLabel="Search virtual machines" aria-label="Search virtual machines" placeholder="Search names, hosts, networks or IPs…" autoCapitalize="none" autoCorrect={false} />
                {query.length > 0 ? (
                  <Pressable onPress={() => setQuery("")} accessibilityRole="button" accessibilityLabel="Clear search" className="px-3 h-full items-center justify-center web:focus-visible:outline web:focus-visible:outline-2 web:focus-visible:outline-primary-500">
                    <X size={16} color={cardMenuIconColor} />
                  </Pressable>
                ) : null}
              </Input>
            </VStack>
            <HStack className="gap-2 flex-wrap web:flex-wrap">
              {["All", "Running", "Stopped", "Paused", "Other"].map((state) => (
                <Button key={state} variant="outline" action="default" onPress={() => setStateFilter(state)}
                  accessibilityState={{ selected: stateFilter === state }}
                  className={`h-11 rounded-lg border-outline-200 dark:border-[#2A3B52] ${stateFilter === state ? primaryButtonClass : "bg-background-0 dark:bg-[#0F1A2E]"}`}>
                  <ButtonText className={stateFilter === state ? primaryButtonTextClass : "text-typography-700 dark:text-[#E8EBF0]"}>{state}</ButtonText>
                </Button>
              ))}
            </HStack>
          </VStack>

          {!loading && vms.length > 0 ? (
            <HStack className="items-center justify-between gap-3 flex-wrap web:flex-wrap mb-6 -mt-2">
              <Text accessibilityLiveRegion="polite" className="text-sm text-typography-600 dark:text-[#8A94A8]">
                Showing {visibleVmCount} of {stats.total} VMs across {vmsBySlaveEntries.length} {vmsBySlaveEntries.length === 1 ? "host" : "hosts"}
              </Text>
              {hasActiveFilters ? (
                <Button size="sm" variant="link" onPress={clearFilters} accessibilityLabel="Clear all filters">
                  <ButtonIcon as={X} className="text-typography-600 dark:text-[#8A94A8]" />
                  <ButtonText className="text-typography-700 dark:text-[#E8EBF0]">Clear filters</ButtonText>
                </Button>
              ) : null}
            </HStack>
          ) : null}

          {inventoryError ? (
            <VStack className="gap-3 mb-6 p-4 rounded-xl border border-error-300 dark:border-error-700 bg-error-50 dark:bg-error-900/20">
              <Text className="font-semibold text-error-700 dark:text-error-200">{vms.length ? "Inventory may be stale" : "Unable to load VMs"}</Text>
              <Text className="text-sm text-error-700 dark:text-error-200">{inventoryError}</Text>
              <Button variant="outline" onPress={handleRefresh} disabled={refreshing} className="self-start rounded-lg">
                {refreshing ? <ButtonSpinner /> : null}<ButtonText>Retry</ButtonText>
              </Button>
            </VStack>
          ) : null}

          {/* VMs agrupadas por Slave */}
          {loading && vms.length === 0 ? (
            <VStack className="gap-4">
              <VmSkeletonGrid count={6} />
            </VStack>
          ) : vms.length === 0 && pendingVmNames.size > 0 ? (
            <VStack className="gap-4">
              <VmSkeletonGrid count={Math.min(6, Math.max(1, pendingVmNames.size))} />
            </VStack>
          ) : inventoryError && vms.length === 0 ? null : vms.length === 0 ? (
            <Box className="p-8 web:rounded-2xl web:bg-background-0/80 dark:web:bg-[#151F30]/80">
              <VStack className="items-center gap-4">
                <Server
                  size={48}
                  className="text-[#9AA4B8] dark:text-[#8A94A8]"
                />
                <Text
                  className="text-typography-900 dark:text-[#E8EBF0] text-lg text-center"
                  style={{ fontFamily: "Inter_600SemiBold" }}
                >
                  No VMs found
                </Text>
                <Text
                  className="text-[#9AA4B8] dark:text-[#8A94A8] text-center"
                  style={{ fontFamily: "Inter_400Regular" }}
                >
                  Start by creating your first virtual machine
                </Text>
                <Button
                  onPress={handleNewVM}
                  className={`rounded-lg ${primaryButtonClass}`}
                >
                  <ButtonIcon
                    as={Plus}
                    className={`${primaryButtonTextClass}`}
                  />
                  <ButtonText className={`${primaryButtonTextClass}`}>
                    Create First VM
                  </ButtonText>
                </Button>
              </VStack>
            </Box>
          ) : vmsBySlaveEntries.length === 0 ? (
            <VStack className="items-center gap-3 py-12">
              <Text className="text-lg font-semibold text-typography-900 dark:text-[#E8EBF0]">No VMs match your filters</Text>
              <Text className="text-sm text-center text-typography-600 dark:text-[#8A94A8]">Try another name, host, network or IP, or clear the active filters.</Text>
            </VStack>
          ) : (
            <VStack className="gap-8">
              {pendingVmNames.size > 0 && (
                <VmSkeletonGrid count={Math.min(6, Math.max(1, pendingVmNames.size))} />
              )}
              {vmsBySlaveEntries.map(([slaveName, slaveVms]) => {
                const allHostVms = vmsBySlave[slaveName];
                const slaveRunning = allHostVms.filter(
                  (vm) => vm.state === VmState.RUNNING
                ).length;
                const allocatedCpu = allHostVms.reduce((sum, vm) => sum + vm.DefinedCPUS, 0);
                const allocatedRam = allHostVms.reduce((sum, vm) => sum + vm.DefinedRam, 0);
                const hostResources = machineResources[slaveName];
                const totalCpu = hostResources?.totalVcpus;
                const totalRam = hostResources?.totalRamMb;
                const cpuKnown = typeof totalCpu === "number" && Number.isFinite(totalCpu) && totalCpu > 0;
                const ramKnown = typeof totalRam === "number" && Number.isFinite(totalRam) && totalRam > 0;
                const remainingCpu = cpuKnown ? totalCpu - allocatedCpu : 0;
                const remainingRam = ramKnown ? totalRam - allocatedRam : 0;

                return (
                  <Box
                    key={slaveName}
                    className="gap-4 rounded-xl border border-outline-200 dark:border-[#223149] bg-[#F1F5F9] dark:bg-[#0B1424] p-4"
                  >
                    {/* Host totals remain independent of display filters. */}
                    <VStack className="gap-1">
                      <Heading size="lg" className="text-typography-900 dark:text-[#E8EBF0]" style={{ fontFamily: "Inter_700Bold" }}>
                        {slaveName}
                      </Heading>
                      <Text className="text-xs text-typography-600 dark:text-[#8A94A8]">
                        {allHostVms.length} VMs · {slaveRunning} running{hasActiveFilters ? ` · ${slaveVms.length} shown` : ""}
                      </Text>
                      <HStack className="gap-x-6 gap-y-1 flex-wrap web:flex-wrap mt-1">
                        <Text className="text-xs text-typography-700 dark:text-[#CBD5E1]">
                          vCPU allocated: {allocatedCpu} / {cpuKnown ? totalCpu : "—"}{cpuKnown ? ` · ${Math.abs(remainingCpu)} ${remainingCpu < 0 ? "overallocated" : "remaining"}` : ""}
                        </Text>
                        <Text className="text-xs text-typography-700 dark:text-[#CBD5E1]">
                          RAM allocated: {formatMemory(allocatedRam)} / {ramKnown ? formatMemory(totalRam) : "—"}{ramKnown ? ` · ${formatMemory(Math.abs(remainingRam))} ${remainingRam < 0 ? "overallocated" : "remaining"}` : ""}
                        </Text>
                      </HStack>
                    </VStack>

                    {/* VMs Grid */}
                    <Box>
                      <VStack className="gap-4 web:grid web:grid-cols-1 web:gap-4 web:sm:grid-cols-2 web:lg:grid-cols-3">
                        {slaveVms.map((vm) => {
                          const vmState = VM_STATES[vm.state] ?? VM_STATES[VmState.UNKNOWN];
                          const isRunning = vm.state === VmState.RUNNING;
                          const isPaused = vm.state === VmState.PAUSED;
                          const isStopped = vm.state === VmState.SHUTOFF;
                          const isLoading = loadingVm === vm.name;
                          const vmNfsName = getNfsNameByDiskPath(vm.diskPath);
                          const energyRow = energyByVm[vm.name];

                          return (

                            <Pressable
                              key={vm.name}
                              onPress={() => {
                                setSelectedVm(vm);
                                setShowActionsheet(true);
                              }}
                              className={`rounded-xl border bg-background-0 dark:bg-[#0F1A2E] p-4 ${isRunning
                                ? "border-[#2DD4BF] dark:border-[#5EEAD4]"
                                : isPaused
                                  ? "border-[#FBBF24] dark:border-[#FCD34D]"
                                  : "border-[#94A3B8] dark:border-[#64748B]"
                                }`}
                            >
                              {/* VM Header */}
                              <HStack className="justify-between items-start mb-3">
                                <HStack className="items-center gap-2 flex-1 min-w-0">
                                  <Box
                                    className={`w-2 h-2 rounded-full shrink-0 ${isRunning
                                      ? "bg-[#2DD4BF] dark:bg-[#5EEAD4]"
                                      : isPaused
                                        ? "bg-[#FBBF24] dark:bg-[#FCD34D]"
                                        : "bg-[#94A3B8] dark:bg-[#64748B]"
                                      }`}
                                  />
                                  <Pressable
                                    onPress={() => {
                                      setSelectedVm(vm);
                                      setShowActionsheet(true);
                                    }}
                                    className="flex-1 min-w-0"
                                  >
                                    <Text
                                      className="text-typography-900 dark:text-[#E8EBF0] truncate"
                                      style={{ fontFamily: "Inter_600SemiBold" }}
                                    >
                                      {vm.name}
                                    </Text>
                                  </Pressable>
                                </HStack>
                                <HStack className="items-center gap-2 shrink-0">
                                  <Badge
                                    size="sm"
                                    variant="outline"
                                    className={`rounded-full border px-2.5 py-1 ${isRunning
                                      ? "bg-[#2dd4be19] border-[#2DD4BF] dark:bg-[#2DD4BF25] dark:border-[#5EEAD4]"
                                      : isPaused
                                        ? "bg-[#fbbf2419] border-[#FBBF24] dark:bg-[#FBBF2425] dark:border-[#FCD34D]"
                                        : "bg-[#94a3b819] border-[#94A3B8] dark:bg-[#94A3B825] dark:border-[#CBD5E1]"
                                      }`}
                                  >
                                    <BadgeText
                                      className={`text-xs ${isRunning
                                        ? "text-[#2DD4BF] dark:text-[#5EEAD4]"
                                        : isPaused
                                          ? "text-[#FBBF24] dark:text-[#FCD34D]"
                                          : "text-[#64748B] dark:text-[#94A3B8]"
                                        }`}
                                      style={{ fontFamily: "Inter_500Medium" }}
                                    >
                                      {vmState.label}
                                    </BadgeText>
                                  </Badge>
                                  <Pressable
                                    onPress={() => {
                                      setSelectedVm(vm);
                                      setShowActionsheet(true);
                                    }}
                                    accessibilityRole="button"
                                    accessibilityLabel={`More actions for ${vm.name}`}
                                    className="p-2"
                                  >
                                    <MoreVertical
                                      size={16}
                                      className={isWeb ? `${cardMenuIconClass}` : undefined}
                                      color={!isWeb ? cardMenuIconColor : undefined}
                                    />
                                  </Pressable>
                                </HStack>
                              </HStack>

                              {/* Recursos */}
                              <Box className="flex-1 border-b border-outline-100 dark:border-[#1E2F47] pb-4">
                                <HStack className="flex flex-col">
                                  <Box className="flex flex-row justify-between">
                                    <Text
                                      className="text-xs text-[#9AA4B8] dark:text-[#8A94A8]"
                                      style={{ fontFamily: "Inter_400Regular" }}
                                    >
                                      CPU ({vm.DefinedCPUS} vCPU)
                                    </Text>
                                    <Text
                                      className="text-xs text-typography-900 dark:text-[#E8EBF0]"
                                      style={{ fontFamily: "Inter_500Medium" }}
                                    >
                                      {`${formatPercentUsage(vm.currentCpuUsage)} / 100%`}
                                    </Text>
                                  </Box>
                                  <Progress
                                    value={vm.currentCpuUsage}
                                    size="xs"
                                    orientation="horizontal"
                                    className="mb-3 mt-2"
                                  >
                                    <ProgressFilledTrack
                                      className={
                                        vm.currentCpuUsage >= 75
                                          ? "bg-red-500"
                                          : vm.currentCpuUsage >= 50
                                            ? "bg-amber-500"
                                            : ""
                                      }
                                    />
                                  </Progress>
                                </HStack>
                                <HStack className="flex flex-col">
                                  <Box className="flex flex-row justify-between">
                                    <Text
                                      className="text-xs text-[#9AA4B8] dark:text-[#8A94A8]"
                                      style={{ fontFamily: "Inter_400Regular" }}
                                    >
                                      RAM
                                    </Text>
                                    <Text
                                      className="text-xs text-typography-900 dark:text-[#E8EBF0]"
                                      style={{ fontFamily: "Inter_500Medium" }}
                                    >
                                      {`${formatMemory(vm.currentMemoryUsageMB)} / ${formatMemory(vm.DefinedRam)}`}
                                    </Text>
                                  </Box>
                                  <Progress
                                    value={
                                      vm.DefinedRam > 0
                                        ? (vm.currentMemoryUsageMB * 100) / vm.DefinedRam
                                        : 0
                                    }
                                    size="xs"
                                    orientation="horizontal"
                                    className="mb-3 mt-2"
                                  >
                                    <ProgressFilledTrack
                                      className={
                                        vm.currentMemoryUsageMB >=
                                          vm.DefinedRam * 0.75
                                          ? "bg-red-500"
                                          : vm.currentMemoryUsageMB >=
                                            vm.DefinedRam * 0.5
                                            ? "bg-amber-500"
                                            : ""
                                      }
                                    />
                                  </Progress>
                                </HStack>
                                <HStack className="flex flex-col">
                                  <Box className="flex flex-row justify-between">
                                    <Text
                                      className="text-xs text-[#9AA4B8] dark:text-[#8A94A8]"
                                      style={{ fontFamily: "Inter_400Regular" }}
                                    >
                                      Host RAM (real)
                                    </Text>
                                    <Text
                                      className="text-xs text-typography-900 dark:text-[#E8EBF0]"
                                      style={{ fontFamily: "Inter_500Medium" }}
                                    >
                                      {`${formatMemory(vm.realHostMemUsageMB)} / ${formatMemory(vm.DefinedRam)}`}
                                    </Text>
                                  </Box>
                                  <Progress
                                    value={
                                      vm.DefinedRam > 0
                                        ? (vm.realHostMemUsageMB * 100) / vm.DefinedRam
                                        : 0
                                    }
                                    size="xs"
                                    orientation="horizontal"
                                    className="mb-3 mt-2"
                                  >
                                    <ProgressFilledTrack
                                      className={
                                        vm.realHostMemUsageMB >=
                                          vm.DefinedRam * 0.75
                                          ? "bg-red-500"
                                          : vm.realHostMemUsageMB >=
                                            vm.DefinedRam * 0.5
                                            ? "bg-amber-500"
                                            : ""
                                      }
                                    />
                                  </Progress>
                                </HStack>
                                <HStack className="flex flex-col">
                                  <Box className="flex flex-row justify-between">
                                    <Text
                                      className="text-xs text-[#9AA4B8] dark:text-[#8A94A8]"
                                      style={{ fontFamily: "Inter_400Regular" }}
                                    >
                                      Disk
                                    </Text>
                                    <Text
                                      className="text-xs text-typography-900 dark:text-[#E8EBF0]"
                                      style={{ fontFamily: "Inter_500Medium" }}
                                    >
                                      {`${formatDiskSize(vm.AllocatedGb)} / ${formatDiskSize(vm.diskSizeGB)}`}
                                    </Text>
                                  </Box>
                                  <Progress
                                    value={
                                      vm.diskSizeGB > 0
                                        ? (vm.AllocatedGb * 100) / vm.diskSizeGB
                                        : 0
                                    }
                                    size="xs"
                                    orientation="horizontal"
                                    className="mb-3 mt-2"
                                  >
                                    <ProgressFilledTrack
                                      className={
                                        vm.AllocatedGb >= vm.diskSizeGB * 0.75
                                          ? "bg-red-500"
                                          : vm.AllocatedGb >=
                                            vm.diskSizeGB * 0.5
                                            ? "bg-amber-500"
                                            : ""
                                      }
                                    />
                                  </Progress>
                                </HStack>
                                <HStack className="justify-between items-start gap-3">
                                  <Text className="text-xs text-typography-600 dark:text-[#8A94A8]">Network</Text>
                                  <Text className="text-xs text-right flex-1 min-w-0 text-typography-900 dark:text-[#E8EBF0]">{vm.network || "—"}</Text>
                                </HStack>
                                <HStack className="justify-between items-start gap-3 mt-2">
                                  <Text className="text-xs text-typography-600 dark:text-[#8A94A8]">IP address</Text>
                                  <VStack className="flex-1 min-w-0 items-end gap-1">
                                    <Text selectable className="text-xs text-right font-mono text-typography-900 dark:text-[#E8EBF0]">{vm.ip[0] || "Not reported"}</Text>
                                    {vm.ip.length > 1 ? <Text className="text-xs text-right text-typography-600 dark:text-[#8A94A8]">+{vm.ip.length - 1} more in details</Text> : null}
                                  </VStack>
                                </HStack>
                                {vmNfsName ? (
                                  <HStack className="justify-between mt-3">
                                    <Text
                                      className="text-xs text-[#9AA4B8] dark:text-[#8A94A8]"
                                      style={{ fontFamily: "Inter_400Regular" }}
                                    >
                                      NFS
                                    </Text>
                                    <Text
                                      className="text-xs text-typography-900 dark:text-[#E8EBF0] truncate max-w-[60%]"
                                      style={{ fontFamily: "Inter_500Medium" }}
                                    >
                                      {vmNfsName}
                                    </Text>
                                  </HStack>
                                ) : null}
                                {energyRow ? (
                                  <Text
                                    numberOfLines={1}
                                    className="text-xs text-typography-500 dark:text-[#8A94A8] mt-2"
                                    style={{ fontFamily: "Inter_400Regular" }}
                                  >
                                    {energyLine(energyRow, energySummary?.pricePerKWh ?? null)}
                                  </Text>
                                ) : null}
                              </Box>

                              {/* Botões de Ação */}
                              <HStack className="gap-1 items-center justify-evenly pt-4 flex-wrap web:flex-wrap">
                                {isStopped && (
                                  <Button
                                    size="sm"
                                    className={`flex-1 rounded-lg ${primaryButtonClass} web:hover:brightness-95 web:transition-all web:duration-150`}
                                    onPress={() =>
                                      handleVmAction(vm.name, "start")
                                    }
                                    disabled={isLoading}
                                  >
                                    {isLoading ? (
                                      <ButtonSpinner />
                                    ) : (
                                      <>
                                        <ButtonIcon
                                          as={Play}
                                          className={`${primaryButtonTextClass}`}
                                        />
                                        <ButtonText
                                          className={`${primaryButtonTextClass}`}
                                          style={{
                                            fontFamily: "Inter_500Medium",
                                          }}
                                        >
                                          Start
                                        </ButtonText>
                                      </>
                                    )}
                                  </Button>
                                )}
                                {isRunning && (
                                  <>
                                    <Pressable
                                      className={`${cardIconButtonClass} flex-1 basis-[45%] web:xl:basis-0 min-w-[52px] min-h-[52px] items-center justify-center gap-1 px-1 py-2`}
                                      accessibilityRole="button"
                                      accessibilityLabel={`Pause ${vm.name}`}
                                      onPress={() =>
                                        setConfirmAction({ type: "pause", vm })
                                      }
                                      disabled={isLoading}
                                    >
                                      <Pause
                                        size={18}
                                        className={isWeb ? "text-typography-900 dark:text-[#E8EBF0]" : undefined}
                                        color={!isWeb ? cardIconColor : undefined}
                                      />
                                      <Text className="text-[11px] text-typography-900 dark:text-[#E8EBF0]">Pause</Text>
                                    </Pressable>
                                    <Pressable
                                      className={`${cardIconButtonClass} flex-1 basis-[45%] web:xl:basis-0 min-w-[52px] min-h-[52px] items-center justify-center gap-1 px-1 py-2`}
                                      accessibilityRole="button"
                                      accessibilityLabel={`Restart ${vm.name}`}
                                      onPress={() =>
                                        setConfirmAction({ type: "restart", vm })
                                      }
                                      disabled={isLoading}
                                    >
                                      <RefreshCcw
                                        size={18}
                                        className={isWeb ? "text-typography-900 dark:text-[#E8EBF0]" : undefined}
                                        color={!isWeb ? cardIconColor : undefined}
                                      />
                                      <Text className="text-[11px] text-typography-900 dark:text-[#E8EBF0]">Restart</Text>
                                    </Pressable>
                                    <Pressable
                                      className={`${cardDangerButtonClass} flex-1 basis-[45%] web:xl:basis-0 min-w-[52px] min-h-[52px] items-center justify-center gap-1 px-1 py-2`}
                                      accessibilityRole="button"
                                      accessibilityLabel={`Shutdown ${vm.name}`}
                                      onPress={() =>
                                        setConfirmAction({ type: "shutdown", vm })
                                      }
                                      disabled={isLoading}
                                    >
                                      <Square
                                        size={18}
                                        className={isWeb ? "text-red-600" : undefined}
                                        color={!isWeb ? cardDangerIconColor : undefined}
                                      />
                                      <Text className="text-[11px] text-red-600 dark:text-red-400">Shutdown</Text>
                                    </Pressable>
                                  </>
                                )}
                                {isPaused && (
                                  <Button
                                    size="sm"
                                    className={`flex-1 rounded-lg ${primaryButtonClass} web:hover:brightness-95 web:transition-all web:duration-150`}
                                    onPress={() =>
                                      handleVmAction(vm.name, "resume")
                                    }
                                    disabled={isLoading}
                                  >
                                    {isLoading ? (
                                      <ButtonSpinner />
                                    ) : (
                                      <>
                                        <ButtonIcon
                                          as={Play}
                                          className={`${primaryButtonTextClass}`}
                                        />
                                        <ButtonText
                                          className={`${primaryButtonTextClass}`}
                                          style={{
                                            fontFamily: "Inter_500Medium",
                                          }}
                                        >
                                          Resume
                                        </ButtonText>
                                      </>
                                    )}
                                  </Button>
                                )}
                                <Pressable
                                  className={`${cardIconButtonClass} ${isRunning ? "flex-1 basis-[45%] web:xl:basis-0" : "flex-none"} min-w-[52px] min-h-[52px] items-center justify-center gap-1 px-1 py-2`}
                                  accessibilityRole="button"
                                  accessibilityLabel={`View details for ${vm.name}`}
                                  onPress={() => setDetailsVm(vm)}
                                >
                                  <Monitor
                                    size={18}
                                    className={isWeb ? "text-typography-900 dark:text-[#E8EBF0]" : undefined}
                                    color={!isWeb ? cardIconColor : undefined}
                                  />
                                  <Text className="text-[11px] text-typography-900 dark:text-[#E8EBF0]">Details</Text>
                                </Pressable>
                              </HStack>
                            </Pressable>
                          );
                        })}
                      </VStack>
                    </Box>
                  </Box>
                );
              })}
            </VStack>
          )}

          {/* Modals e Actionsheet */}
          <Modal isOpen={!!detailsVm} onClose={() => setDetailsVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2 max-w-[720px] w-full p-0" style={nativeModalMax}>
              <ModalHeader className="flex-row items-center justify-between border-b border-outline-100 px-6 py-6 dark:border-[#2A3B52]">
                <Heading size="md" className="min-w-0 flex-1 text-typography-900 dark:text-[#E8EBF0]">
                  {detailsVm?.name} · Details
                </Heading>
                <ModalCloseButton className="p-1" accessibilityLabel="Close VM details"><X className="text-typography-700 dark:text-[#E8EBF0]" /></ModalCloseButton>
              </ModalHeader>
              <ModalBody className="m-0 p-0">
                {detailsVm && (
                  <ScrollView
                    className="max-h-[70vh]"
                    showsVerticalScrollIndicator
                    contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
                  >
                    <VStack className="gap-6">
                      <VStack className="gap-3 web:grid web:grid-cols-2 web:gap-4">
                        <HStack className="justify-between">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">State</Text>
                          <Badge
                            variant={VM_STATES[detailsVm.state].badgeVariant}
                            className="rounded-full"
                          >
                            <BadgeText>
                              {VM_STATES[detailsVm.state].label}
                            </BadgeText>
                          </Badge>
                        </HStack>
                        <HStack className="justify-between">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">vCPU</Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {detailsVm.DefinedCPUS} cores
                          </Text>
                        </HStack>
                        <HStack className="justify-between">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">RAM</Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {formatMemory(detailsVm.DefinedRam)}
                          </Text>
                        </HStack>
                        <HStack className="justify-between">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">Disk</Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {detailsVm.diskSizeGB} GB (Allocated: {detailsVm.AllocatedGb} GB)
                          </Text>
                        </HStack>
                        <HStack className="justify-between">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">Network</Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {detailsVm.network}
                          </Text>
                        </HStack>
                        <HStack className="justify-between">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">Machine Type</Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {detailsVm.machineType || "Unknown"}
                          </Text>
                        </HStack>
                        {detailsVmNfsName ? (
                          <HStack className="justify-between">
                            <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">NFS</Text>
                            <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                              {detailsVmNfsName}
                            </Text>
                          </HStack>
                        ) : null}
                        <HStack className="justify-between col-span-2">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">
                            Auto-start
                          </Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {detailsVm.autoStart ? "Yes" : "No"}
                          </Text>
                        </HStack>
                        <HStack className="justify-between col-span-2">
                          <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">Live VM</Text>
                          <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">
                            {detailsVm.isLive ? "Yes" : "No"}
                          </Text>
                        </HStack>
                      </VStack>

                      <VStack className="gap-2">
                        <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">Disk path</Text>
                        <Text selectable className="text-sm text-typography-900 dark:text-[#E8EBF0]" style={{ overflowWrap: "anywhere" } as any}>
                          {detailsVm.diskPath || "Not reported"}
                        </Text>
                        {detailsVm.diskPath ? (
                          <Button variant="outline" className="self-start rounded-xl border-outline-200 dark:border-[#2A3B52]" onPress={async () => {
                            try {
                              const copied = await Clipboard.setStringAsync(detailsVm.diskPath);
                              if (!copied) throw new Error("Clipboard unavailable");
                              showToastMessage("Path copied", "Disk path copied to the clipboard.");
                            } catch {
                              showToastMessage("Unable to copy path", "Select the disk path and copy it manually.", "error");
                            }
                          }}>
                            <ButtonIcon as={Copy} className="text-typography-900 dark:text-[#E8EBF0]" />
                            <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Copy disk path</ButtonText>
                          </Button>
                        ) : null}
                      </VStack>
                      <VStack className="gap-2">
                        <Text className="text-sm text-typography-600 dark:text-[#8A94A8]">IP addresses</Text>
                        {detailsVm.ip.length ? detailsVm.ip.map((address, index) => (
                          <Text key={`${index}-${address}`} selectable className="text-sm text-typography-900 dark:text-[#E8EBF0]" style={{ overflowWrap: "anywhere" } as any}>{address}</Text>
                        )) : <Text className="text-sm text-typography-900 dark:text-[#E8EBF0]">Not reported</Text>}
                      </VStack>
                      <HStack className="gap-2 flex-wrap web:justify-start" style={{ flexWrap: "wrap" }}>
                        <Button className={`rounded-xl px-4 py-2 ${primaryButtonClass}`} onPress={() => {
                          setConsoleOptionsVm(detailsVm);
                          setShowConsoleOptions(true);
                        }}>
                          <Monitor size={18} color={resolvedMode === "dark" ? "#0A1628" : "#FFFFFF"} />
                          <ButtonText className={primaryButtonTextClass}>Open console</ButtonText>
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                          onPress={() => setEditVm(detailsVm)}
                        >
                          <ButtonIcon as={Settings} className="text-typography-900 dark:text-[#E8EBF0]" />
                          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Edit Resources</ButtonText>
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                          onPress={() => setCloneVm(detailsVm)}
                        >
                          <ButtonIcon as={Copy} className="text-typography-900 dark:text-[#E8EBF0]" />
                          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Clone VM</ButtonText>
                        </Button>
                        <Button
                          variant="outline"
                          className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                          onPress={() => setMigrateVm(detailsVm)}
                        >
                          <ButtonIcon as={GitBranch} className="text-typography-900 dark:text-[#E8EBF0]" />
                          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Migrate VM</ButtonText>
                        </Button>
                      </HStack>
                    </VStack>
                  </ScrollView>
                )}
              </ModalBody>
              <ModalFooter className="items-center justify-between border-t border-outline-100 px-6 py-6 dark:border-[#2A3B52]">
                <Button
                  variant="outline"
                  className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                  onPress={() => detailsVm && setBackupsVm(detailsVm)}
                >
                  <ButtonIcon as={History} className="text-typography-900 dark:text-[#E8EBF0]" />
                  <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Backups</ButtonText>
                </Button>
                <HStack className="justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                    onPress={() => setDetailsVm(null)}
                  >
                    <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Close</ButtonText>
                  </Button>
                </HStack>
              </ModalFooter>
            </ModalContent>
          </Modal>
          {/* Backup timeline and revert */}
          <Modal isOpen={!!backupsVm} onClose={() => setBackupsVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2 max-w-[720px] w-full p-0" style={nativeModalMax}>
              <ModalHeader className="flex-row items-center justify-between border-b border-outline-100 px-6 py-6 dark:border-[#2A3B52]">
                <Heading size="md" className="min-w-0 flex-1 text-typography-900 dark:text-[#E8EBF0]">
                  {backupsVm?.name} · Backups
                </Heading>
                <ModalCloseButton className="p-1" accessibilityLabel="Close VM backups"><X className="text-typography-700 dark:text-[#E8EBF0]" /></ModalCloseButton>
              </ModalHeader>
              <ModalBody className="m-0 p-0">
                {backupsVm && (
                  <ScrollView
                    className="max-h-[70vh]"
                    showsVerticalScrollIndicator
                    contentContainerStyle={{ padding: 24, paddingBottom: 40 }}
                  >
                    <VmBackupTimeline
                      vmName={backupsVm.name}
                      vmRunning={backupsVm.state !== VmState.SHUTOFF}
                      getShareLabel={getNfsShareLabelById}
                      onRestoreAsNew={(backup) => {
                        setBackupsVm(null);
                        setDetailsVm(null);
                        router.push({ pathname: "/backups", params: { restore: backup.id } });
                      }}
                      onToast={(title, description, action) => showToastMessage(title, description ?? "", action ?? "success")}
                    />
                  </ScrollView>
                )}
              </ModalBody>
              <ModalFooter className="items-center justify-end border-t border-outline-100 px-6 py-6 dark:border-[#2A3B52]">
                <Button
                  variant="outline"
                  className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                  onPress={() => setBackupsVm(null)}
                >
                  <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Close</ButtonText>
                </Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
          {/* Confirmation AlertDialog */}
          <AlertDialog
            isOpen={!!confirmAction}
            onClose={() => setConfirmAction(null)}
          >
            <AlertDialogBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <AlertDialogContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2">
              <AlertDialogHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Confirmation
                </Heading>
                <AlertDialogCloseButton />
              </AlertDialogHeader>
              <AlertDialogBody className="py-4">
                <VStack className="gap-3">
                  <Text className="text-typography-700 dark:text-[#8A94A8]">
                    {confirmAction?.type === "delete"
                      ? `Are you sure you want to delete VM ${confirmAction?.vm.name}? All DNS records explicitly linked to this VM will also be deleted. Unlinked records sharing its IP will remain.`
                      : confirmAction?.type === "force-shutdown"
                        ? `Force shutdown of ${confirmAction?.vm.name}?`
                        : confirmAction?.type === "shutdown"
                          ? `Shutdown ${confirmAction?.vm.name}?`
                          : confirmAction?.type === "restart"
                            ? `Restart ${confirmAction?.vm.name}?`
                          : confirmAction?.type === "disable-tpm"
                            ? `Disable vTPM on ${confirmAction?.vm.name}? Suspend BitLocker before disabling: booting Windows without the TPM triggers BitLocker recovery. TPM state is kept on the host. Note: vTPM alone does not make a VM Windows 11 compliant (UEFI + Secure Boot are also required).`
                            : `Pause ${confirmAction?.vm.name}?`}
                  </Text>
                  {confirmAction?.type === "delete" ? (
                    <VStack className="gap-2">
                      <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
                        Type the VM name to confirm deletion: {confirmAction.vm.name}
                      </Text>
                      <Input
                        variant="outline"
                        className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]"
                      >
                        <InputField
                          value={deleteVmConfirmName}
                          onChangeText={setDeleteVmConfirmName}
                          placeholder={confirmAction.vm.name}
                          className="text-typography-900 dark:text-[#E8EBF0]"
                        />
                      </Input>
                    </VStack>
                  ) : null}
                </VStack>
              </AlertDialogBody>
              <AlertDialogFooter className="border-t border-outline-100 dark:border-[#2A3B52] pt-3">
                <Button
                  variant="outline"
                  onPress={() => setConfirmAction(null)}
                  className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                >
                  <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
                </Button>
                <Button
                  onPress={async () => {
                    if (!confirmAction) return;
                    Haptics.notificationAsync(
                      Haptics.NotificationFeedbackType.Warning
                    );
                    if (confirmAction.type === "disable-tpm") {
                      const vmName = confirmAction.vm.name;
                      setConfirmAction(null);
                      await applyVmTpm(vmName, false);
                      return;
                    }
                    if (confirmAction.type === "delete") {
                      if (!isDeleteConfirmNameMatch) {
                        return;
                      }
                      try {
                        setDeletingVm(confirmAction.vm.name);
                        await deleteVM(confirmAction.vm.name);
                        setConfirmAction(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">VM deleted</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error deleting VM:", error);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">VM deletion error</ToastTitle>
                              <ToastDescription size="sm">{error instanceof Error ? error.message : "Could not delete VM."}</ToastDescription>
                            </Toast>
                          ),
                        });
                      } finally {
                        // The backend may have deleted the VM before DNS cleanup failed.
                        setConfirmAction(null);
                        try {
                          await fetchAndSetVms();
                        } catch (refreshError) {
                          showToastMessage("Refresh error", refreshError instanceof Error ? refreshError.message : "Could not refresh VMs. Refresh the list before retrying.", "error");
                        }
                        setDeletingVm(null);
                      }
                    } else {
                      const { type, vm } = confirmAction;
                      const action =
                        type === "force-shutdown"
                          ? "force-shutdown"
                          : type === "shutdown"
                            ? "shutdown"
                            : type === "restart"
                              ? "restart"
                              : "pause";
                      const shouldCloseImmediately =
                        type === "shutdown" || type === "restart" || type === "pause";
                      if (shouldCloseImmediately) {
                        setConfirmAction(null);
                        void handleVmAction(vm.name, action);
                        return;
                      }
                      await handleVmAction(vm.name, action);
                      setConfirmAction(null);
                    }
                  }}
                  className={`rounded-xl px-4 py-2 ${primaryButtonClass}`}
                  disabled={Boolean(deletingVm) || !isDeleteConfirmNameMatch}
                >
                  {deletingVm ? <ButtonSpinner className="mr-2" /> : null}
                  <ButtonText className={`${primaryButtonTextClass}`}>Confirm</ButtonText>
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Modal: CPU Pinning */}
          {cpuPinVm && (
            <CpuPinningModal
              isOpen={!!cpuPinVm}
              onClose={() => setCpuPinVm(null)}
              vmName={cpuPinVm.name}
              machineName={cpuPinVm.machineName}
            />
          )}

          {/* Modal: Importar VM */}
          <ImportVmModal
            showModal={openImport}
            setShowModal={setOpenImport}
            onSuccess={(importedName) => {
              if (importedName) {
                setPendingVmNames((prev) => {
                  const next = new Set(prev);
                  next.add(importedName);
                  return new Set(next);
                });
              }
              handleRefresh();
            }}
          />

          {/* Modal: Criar VM */}
          <CreateVmModal
            showModal={openCreate}
            setShowModal={setOpenCreate}
            onSuccess={(createdName) => {
              if (createdName) {
                setPendingVmNames((prev) => {
                  const next = new Set(prev);
                  next.add(createdName);
                  return new Set(next);
                });
              }
              // Refresh lista de VMs
              handleRefresh();
            }}
          />

          {/* Modal: Editar Recursos */}
          <Modal isOpen={!!editVm} onClose={() => setEditVm(null)} size="full">
            <ModalBackdrop />
            <ModalContent className="max-w-[90%] max-h-[90%] web:max-w-4xl">
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading
                  size="lg"
                  className="text-typography-900 dark:text-[#E8EBF0]"
                  style={{ fontFamily: "Inter_700Bold" }}
                >
                  Edit Resources
                </Heading>
                <ModalCloseButton>
                  <X className="text-typography-700 dark:text-[#E8EBF0]" />
                </ModalCloseButton>
              </ModalHeader>
              <ModalBody className="bg-background-50 dark:bg-[#0A1628]">
                <ScrollView showsVerticalScrollIndicator={true}>
                  <Box className="p-4 web:p-6">
                    {editVm && (
                      <EditVmForm
                        vm={editVm}
                        primaryButtonClass={primaryButtonClass}
                        primaryButtonTextClass={primaryButtonTextClass}
                        onCancel={() => setEditVm(null)}
                        onSave={async ({ vcpu, memory, disk, network, machineType }) => {
                          try {
                            // Atualizar recursos (CPU, RAM, Disco)
                            await editVmResources(editVm.name, {
                              memory,
                              vcpu,
                              disk_sizeGB: disk,
                            });

                            // Atualizar rede se foi alterada
                            if (network !== editVm.network) {
                              await changeVmNetwork(editVm.name, network);
                            }

                            const nextMachineType = machineType.trim();
                            const currentMachineType = editVm.machineType.trim();
                            if (nextMachineType && nextMachineType !== currentMachineType) {
                              await setVmMachineType(editVm.name, nextMachineType);
                            }

                            await fetchAndSetVms();
                            setEditVm(null);
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            toast.show({
                              placement: "top",
                              render: ({ id }) => (
                                <Toast
                                  nativeID={"toast-" + id}
                                  className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                                  action="success"
                                >
                                  <ToastTitle size="sm">
                                    VM updated
                                  </ToastTitle>
                                </Toast>
                              ),
                            });
                          } catch (error) {
                            console.error("Error editing VM:", error);
                            toast.show({
                              placement: "top",
                              render: ({ id }) => (
                                <Toast
                                  nativeID={"toast-" + id}
                                  className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                                  action="error"
                                >
                                  <ToastTitle size="sm">
                                    Error editing VM
                                  </ToastTitle>
                                </Toast>
                              ),
                            });
                            throw error instanceof Error
                              ? error
                              : new Error("Error editing VM");
                          }
                        }}
                      />
                    )}
                  </Box>
                </ScrollView>
              </ModalBody>
            </ModalContent>
          </Modal>

          {/* Modal: Clonar VM */}
          <Modal isOpen={!!cloneVm} onClose={() => setCloneVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Clone VM
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {cloneVm && (
                  <CloneVmForm
                    vm={cloneVm}
                    mountOptions={mountOptions}
                    slaveOptions={slaveOptions}
                    xmlTemplateOptions={xmlTemplateOptions}
                    loadingOptions={cloneOptionsLoading}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onClone={async ({ newName, destMachine, destNfs, templateId }) => {
                      try {
                        await cloneVmApi(cloneVm.name, destNfs, destMachine, newName, {
                          template_id: templateId,
                        });
                        setCloneVm(null);
                        await fetchAndSetVms();
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">VM cloned</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error cloning VM:", error);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">Error cloning VM</ToastTitle>
                              <ToastDescription size="sm">
                                {error instanceof ApiError && typeof error.data === "string"
                                  ? error.data
                                  : "Check the name, NFS, and slave and try again."}
                              </ToastDescription>
                            </Toast>
                          ),
                        });
                        if (error instanceof ApiError) {
                          const message =
                            typeof error.data === "string"
                              ? error.data
                              : (error.data as any)?.message ?? error.message;
                          throw new Error(message);
                        }
                        throw error instanceof Error ? error : new Error("Error cloning VM");
                      }
                    }}
                  />
                )}
              </ModalBody>
              <ModalFooter className="border-t border-outline-100 dark:border-[#2A3B52]">
                <HStack className="justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-md px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                    onPress={() => setCloneVm(null)}
                  >
                    <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Close</ButtonText>
                  </Button>
                </HStack>
              </ModalFooter>
            </ModalContent>
          </Modal>

          {/* Modal: Migrar VM */}
          <Modal isOpen={!!migrateVm} onClose={() => setMigrateVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Migrate VM
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {migrateVm && (
                  <MigrateVmForm
                    vm={migrateVm}
                    slaveChoices={
                      slaveOptions.length > 0
                        ? slaveOptions.map((s) => s.MachineName)
                        : Object.keys(vmsBySlave)
                    }
                    xmlTemplateOptions={xmlTemplateOptions}
                    optionsLoading={cloneOptionsLoading}
                    loading={migratingVm === migrateVm.name}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onMigrate={async ({ targetSlave, mode, live, timeout, templateId }) => {
                      setMigratingVm(migrateVm.name);
                      try {
                        if (mode === "hot") {
                          const isLive = live ?? true;
                          const timeoutToSend = isLive ? timeout ?? 500 : undefined;
                          await migrateVM(migrateVm.name, {
                            targetMachineName: targetSlave,
                            originMachine: migrateVm.machineName,
                            live: isLive,
                            timeout: timeoutToSend,
                          });
                        } else {
                          await coldMigrateVM(migrateVm.name, targetSlave, {
                            template_id: templateId,
                          });
                        }
                        await fetchAndSetVms();
                        setMigrateVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">VM migrated</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error migrating VM:", error);
                        const description =
                          error instanceof ApiError && typeof error.data === "string"
                            ? error.data
                            : error instanceof Error
                              ? error.message
                              : "Check the VM name, state, and destination.";
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">Error migrating VM</ToastTitle>
                              <ToastDescription size="sm">{description}</ToastDescription>
                            </Toast>
                          ),
                        });
                        if (error instanceof ApiError) {
                          throw new Error(description);
                        }
                        throw error instanceof Error ? error : new Error("Error migrating VM");
                      } finally {
                        setMigratingVm(null);
                      }
                    }}
                  />
                )}
              </ModalBody>
              <ModalFooter className="border-t border-outline-100 dark:border-[#2A3B52]">
                <HStack className="justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-md px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                    onPress={() => setMigrateVm(null)}
                  >
                    <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Close</ButtonText>
                  </Button>
                </HStack>
              </ModalFooter>
            </ModalContent>
          </Modal>

          {/* Modal: Mover Disco */}
          <Modal isOpen={!!moveDiskVm} onClose={() => setMoveDiskVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Move Disk
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {moveDiskVm && (
                  <MoveDiskForm
                    vm={moveDiskVm}
                    mountOptions={mountOptions}
                    xmlTemplateOptions={xmlTemplateOptions}
                    loadingOptions={cloneOptionsLoading}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onCancel={() => setMoveDiskVm(null)}
                    onMove={async ({ destNfsId, newName, templateId }) => {
                      try {
                        await moveDisk(moveDiskVm.name, destNfsId, newName, {
                          template_id: templateId,
                        });
                        await fetchAndSetVms();
                        setMoveDiskVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">Disk moved</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error moving disk:", error);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">Error moving disk</ToastTitle>
                            </Toast>
                          ),
                        });
                        throw error instanceof Error ? error : new Error("Error moving disk");
                      }
                    }}
                  />
                )}
              </ModalBody>
              <ModalFooter className="border-t border-outline-100 dark:border-[#2A3B52]">
                <HStack className="justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-md px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                    onPress={() => setMoveDiskVm(null)}
                  >
                    <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Close</ButtonText>
                  </Button>
                </HStack>
              </ModalFooter>
            </ModalContent>
          </Modal>

          {/* Modal: Manage VM Disks */}
          <Modal isOpen={!!manageVmDisksVm} onClose={() => setManageVmDisksVm(null)} size="lg">
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Manage Vm Disks
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {manageVmDisksVm && (
                  <ManageVmDisksForm
                    vm={manageVmDisksVm}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onChanged={fetchAndSetVms}
                  />
                )}
              </ModalBody>
              <ModalFooter className="border-t border-outline-100 dark:border-[#2A3B52]">
                <HStack className="justify-end gap-2">
                  <Button
                    variant="outline"
                    className="rounded-md px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                    onPress={() => setManageVmDisksVm(null)}
                  >
                    <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Close</ButtonText>
                  </Button>
                </HStack>
              </ModalFooter>
            </ModalContent>
          </Modal>

          {/* Modal: Backup VM */}
          <Modal isOpen={!!backupVm} onClose={() => setBackupVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Backup VM
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {backupVm && (
                  <BackupVmForm
                    vm={backupVm}
                    mountOptions={mountOptions}
                    loadingOptions={cloneOptionsLoading}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onCancel={() => setBackupVm(null)}
                    onCreate={async ({ destNfsId }) => {
                      const nfsId = Number(destNfsId);
                      if (!Number.isFinite(nfsId)) {
                        throw new Error("Select a valid NFS target.");
                      }
                      try {
                        await createBackup(backupVm.name, nfsId);
                        setBackupVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        showToastMessage(
                          "Backup started",
                          `Backup for ${backupVm.name} started.`
                        );
                      } catch (error) {
                        console.error("Error creating backup:", error);
                        const message =
                          error instanceof ApiError && typeof error.data === "string"
                            ? error.data
                            : error instanceof Error
                              ? error.message
                              : "Failed to start backup.";
                        showToastMessage("Error starting backup", message, "error");
                        if (error instanceof ApiError) {
                          throw new Error(message);
                        }
                        throw error instanceof Error ? error : new Error(message);
                      }
                    }}
                  />
                )}
              </ModalBody>
            </ModalContent>
          </Modal>

          {/* Modal: Change VNC Password */}
          <Modal isOpen={!!changeVncVm} onClose={() => setChangeVncVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Change VNC Password
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {changeVncVm && (
                  <ChangeVncPasswordForm
                    vm={changeVncVm}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onCancel={() => setChangeVncVm(null)}
                    onSubmit={async (password) => {
                      try {
                        await changeVncPassword(changeVncVm.name, password);
                        await fetchAndSetVms();
                        setChangeVncVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">VNC password updated</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error changing VNC password:", error);
                        const description =
                          error instanceof ApiError && error.data
                            ? String(error.data)
                            : error instanceof Error
                              ? error.message
                              : "Unable to change VNC password.";
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">Error changing VNC password</ToastTitle>
                              <ToastDescription size="sm">{description}</ToastDescription>
                            </Toast>
                          ),
                        });
                        throw new Error(description);
                      }
                    }}
                  />
                )}
              </ModalBody>
            </ModalContent>
          </Modal>

          {/* Modal: Add SSH Key */}
          <Modal isOpen={!!addSshKeyVm} onClose={() => setAddSshKeyVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Add SSH Key
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {addSshKeyVm && (
                  <AddSshKeyForm
                    vm={addSshKeyVm}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onCancel={() => setAddSshKeyVm(null)}
                    onSubmit={async (sshKey) => {
                      try {
                        await addSshKey(addSshKeyVm.name, sshKey);
                        setAddSshKeyVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">SSH key added</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error adding SSH key:", error);
                        const description =
                          error instanceof ApiError && error.data
                            ? String(error.data)
                            : error instanceof Error
                              ? error.message
                              : "Unable to add SSH key.";
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">Error adding SSH key</ToastTitle>
                              <ToastDescription size="sm">{description}</ToastDescription>
                            </Toast>
                          ),
                        });
                        throw new Error(description);
                      }
                    }}
                  />
                )}
              </ModalBody>
            </ModalContent>
          </Modal>

          {/* Modal: Edit VM XML */}
          <Modal isOpen={!!editVmXmlVm} onClose={() => setEditVmXmlVm(null)} size="full">
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2 w-full web:max-w-5xl max-h-[92vh]">
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Edit VM XML
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody className="max-h-[calc(92vh-84px)]">
                {editVmXmlVm && (
                  <EditVmXmlForm
                    vm={editVmXmlVm}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onCancel={() => setEditVmXmlVm(null)}
                    onSave={async ({ machineName, vmXml }) => {
                      try {
                        await updateVmXml(editVmXmlVm.name, {
                          machine_name: machineName || undefined,
                          vm_xml: vmXml,
                        });
                        await fetchAndSetVms();
                        setEditVmXmlVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        showToastMessage("VM XML updated");
                      } catch (error) {
                        console.error("Error updating VM XML:", error);
                        const description =
                          error instanceof ApiError && typeof error.data === "string"
                            ? error.data
                            : error instanceof Error
                              ? error.message
                              : "Unable to update VM XML.";
                        showToastMessage("Error updating VM XML", description, "error");
                        throw error instanceof Error ? error : new Error(description);
                      }
                    }}
                  />
                )}
              </ModalBody>
            </ModalContent>
          </Modal>

          {/* Modal: Update CPU XML */}
          <Modal isOpen={!!updateCpuVm} onClose={() => setUpdateCpuVm(null)}>
            <ModalBackdrop className="bg-background-950/60 dark:bg-black/70" />
            <ModalContent className="rounded-2xl border border-outline-100 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E] shadow-soft-2" style={nativeModalMax}>
              <ModalHeader className="border-b border-outline-100 dark:border-[#2A3B52]">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Update CPU XML
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {updateCpuVm && (
                  <UpdateCpuXmlForm
                    vm={updateCpuVm}
                    slaveOptions={slaveOptions}
                    primaryButtonClass={primaryButtonClass}
                    primaryButtonTextClass={primaryButtonTextClass}
                    onCancel={() => setUpdateCpuVm(null)}
                    onUpdate={async ({ machineName, cpuXml }) => {
                      try {
                        await updateCpuXml(updateCpuVm.name, {
                          machine_name: machineName,
                          cpu_xml: cpuXml,
                        });
                        await fetchAndSetVms();
                        setUpdateCpuVm(null);
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="success"
                            >
                              <ToastTitle size="sm">CPU XML updated</ToastTitle>
                            </Toast>
                          ),
                        });
                      } catch (error) {
                        console.error("Error updating CPU XML:", error);
                        const description =
                          error instanceof ApiError && typeof error.data === "string"
                            ? error.data
                            : error instanceof Error
                              ? error.message
                              : "Unable to update CPU XML.";
                        toast.show({
                          placement: "top",
                          render: ({ id }) => (
                            <Toast
                              nativeID={"toast-" + id}
                              className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                              action="error"
                            >
                              <ToastTitle size="sm">Error updating CPU XML</ToastTitle>
                              <ToastDescription size="sm">{description}</ToastDescription>
                            </Toast>
                          ),
                        });
                        throw error instanceof Error ? error : new Error(description);
                      }
                    }}
                  />
                )}
              </ModalBody>
            </ModalContent>
          </Modal>

          {/* Modal: Restore Backup */}
          <Modal isOpen={!!restoreVm} onClose={() => setRestoreVm(null)}>
            <ModalBackdrop />
            <ModalContent className="rounded-lg shadow-lg" style={nativeModalMax}>
              <ModalHeader>
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Restore Backup
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                {restoreVm && (
                  <VStack className="gap-3">
                    <Text className="text-typography-700 dark:text-[#8A94A8]">
                      Confirm backup restore for {restoreVm.name}?
                    </Text>
                    <HStack className="justify-end gap-2">
                      <Button
                        variant="outline"
                        className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                        onPress={() => setRestoreVm(null)}
                      >
                        <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
                      </Button>
                      <Button
                        className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
                        onPress={() => {
                          Haptics.notificationAsync(
                            Haptics.NotificationFeedbackType.Success
                          );
                          toast.show({
                            placement: "top",
                            render: ({ id }) => (
                              <Toast
                                nativeID={"toast-" + id}
                                className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                                action="success"
                              >
                                <ToastTitle size="sm">
                                  Restore started
                                </ToastTitle>
                              </Toast>
                            ),
                          });
                          setRestoreVm(null);
                        }}
                      >
                        <ButtonText className={`${primaryButtonTextClass}`}>Restore</ButtonText>
                      </Button>
                    </HStack>
                  </VStack>
                )}
              </ModalBody>
            </ModalContent>
          </Modal>
          <Modal
            isOpen={showConsoleOptions}
            onClose={() => {
              setShowConsoleOptions(false);
              setConsoleOptionsVm(null);
            }}
          >
            <ModalBackdrop />
            <ModalContent className="rounded-lg shadow-lg max-h-[90vh]">
              <ModalHeader className="flex justify-between">
                <Heading size="md" className="text-typography-900 dark:text-[#E8EBF0]">
                  Console · {consoleOptionsVm?.name ?? ""}
                </Heading>
                <ModalCloseButton />
              </ModalHeader>
              <ModalBody>
                <VStack className="gap-3">
                  <Button
                    className={`w-full rounded-md px-4 py-3 h-auto min-h-[44px] ${primaryButtonClass}`}
                    onPress={() => {
                      void handleConsoleAction("browser");
                    }}
                  >
                    <ButtonText className={`text-xs text-center leading-snug flex-1 web:text-base ${primaryButtonTextClass}`}>
                      Open in Browser
                    </ButtonText>
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full rounded-md px-4 py-3 h-auto min-h-[44px] border-typography-900 dark:border-[#E8EBF0]"
                    onPress={() => {
                      void handleConsoleAction("sprite");
                    }}
                  >
                    <ButtonText className="text-xs text-center leading-snug flex-1 web:text-base text-typography-900 dark:text-[#E8EBF0]">
                      Download Sprite (.vv)
                    </ButtonText>
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full rounded-md px-4 py-3 h-auto min-h-[44px]"
                    onPress={() => {
                      void handleConsoleAction("guest");
                    }}
                  >
                    <ButtonText className="text-xs text-center leading-snug flex-1 web:text-base text-typography-900 dark:text-[#E8EBF0]">
                      Share Guest
                    </ButtonText>
                  </Button>
                </VStack>
              </ModalBody>
              <ModalFooter>
                <Button
                  variant="outline"
                  className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                  onPress={() => {
                    setShowConsoleOptions(false);
                    setConsoleOptionsVm(null);
                  }}
                >
                  <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
                </Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
        </Box>
      </ScrollView>
      {/* Actionsheet de opções da VM (Mobile) / Modal (Web) */}
      {Platform.OS === "web" ? (
        <Modal
          isOpen={showActionsheet}
          onClose={() => {
            setShowActionsheet(false);
            setSelectedVm(null);
          }}
          size="lg"
        >
          <ModalBackdrop />
          <ModalContent className="rounded-lg shadow-lg max-h-[85vh] web:max-h-[90vh] dark:bg-[#0F1A2E]">
            <ModalHeader>
              <VStack className="gap-1">
                <Heading size="md" className="text-gray-900 dark:text-[#E8EBF0]">
                  {selectedVm?.name}
                </Heading>
                <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
                  Machine type: {selectedVm?.machineType || "Unknown"}
                </Text>
              </VStack>
              <ModalCloseButton />
            </ModalHeader>
            <ModalBody className="overflow-y-auto max-h-[calc(85vh-140px)] web:max-h-[calc(90vh-140px)]">
              <VStack className="gap-1">
                {/* Configurações */}
                <Text className="text-xs text-typography-500 dark:text-[#8A94A8] px-3 py-2 font-semibold">
                  SETTINGS
                </Text>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    handleToggleAutostart(selectedVm, !selectedVm.autoStart);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-2">
                    {selectedVm?.autoStart && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      Auto-start on boot
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    handleToggleActiveVnc(selectedVm, !selectedVm.hasVnc);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-2">
                    {selectedVm?.hasVnc && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      Active VNC
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  disabled={selectedVmKvmHiddenToggleDisabled}
                  onPress={() => {
                    if (!selectedVm || !selectedVmKvmHiddenLoaded) return;
                    handleToggleKvmHidden(selectedVm, !selectedVmKvmHiddenEnabled);
                    setShowActionsheet(false);
                  }}
                  className={`px-3 py-3 rounded-md ${selectedVmKvmHiddenToggleDisabled
                    ? "opacity-60"
                    : "hover:bg-background-50 dark:hover:bg-[#1E2F47]"
                    }`}
                >
                  <HStack className="items-center gap-2">
                    {selectedVmKvmHiddenEnabled && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      {selectedVmKvmHiddenLabel}
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  disabled={selectedVmHypervToggleDisabled}
                  onPress={() => {
                    if (!selectedVm || !selectedVmHypervLoaded) return;
                    handleToggleHyperv(selectedVm, !selectedVmHypervEnabled);
                    setShowActionsheet(false);
                  }}
                  className={`px-3 py-3 rounded-md ${selectedVmHypervToggleDisabled
                    ? "opacity-60"
                    : "hover:bg-background-50 dark:hover:bg-[#1E2F47]"
                    }`}
                >
                  <HStack className="items-center gap-2">
                    {selectedVmHypervEnabled && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      {selectedVmHypervLabel}
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  disabled={selectedVmTpmToggleDisabled}
                  onPress={onToggleTpm}
                  className={`px-3 py-3 rounded-md ${selectedVmTpmToggleDisabled
                    ? "opacity-60"
                    : "hover:bg-background-50 dark:hover:bg-[#1E2F47]"
                    }`}
                >
                  <HStack className="items-center gap-2">
                    {selectedVmTpmEnabled && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      {selectedVmTpmLabel}
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  disabled={selectedVmBallooningToggleDisabled}
                  onPress={() => {
                    if (!selectedVm || !selectedVmBallooningLoaded) return;
                    handleToggleBallooning(selectedVm, !selectedVmBallooningEnabled);
                    setShowActionsheet(false);
                  }}
                  className={`px-3 py-3 rounded-md ${selectedVmBallooningToggleDisabled
                    ? "opacity-60"
                    : "hover:bg-background-50 dark:hover:bg-[#1E2F47]"
                    }`}
                >
                  <HStack className="items-center gap-2">
                    {selectedVmBallooningEnabled && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      {selectedVmBallooningLabel}
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  disabled={selectedVmHugepagesToggleDisabled}
                  onPress={() => {
                    if (!selectedVm || !selectedVmHugepagesLoaded) return;
                    handleToggleHugepages(selectedVm, !selectedVmHugepagesEnabled);
                    setShowActionsheet(false);
                  }}
                  className={`px-3 py-3 rounded-md ${selectedVmHugepagesToggleDisabled
                    ? "opacity-60"
                    : "hover:bg-background-50 dark:hover:bg-[#1E2F47]"
                    }`}
                >
                  <HStack className="items-center gap-2">
                    {selectedVmHugepagesEnabled && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      {selectedVmHugepagesLabel}
                    </Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    handleToggleVmLive(selectedVm, !selectedVm.isLive);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-2">
                    {selectedVm?.isLive && (
                      <Check size={16} className="text-typography-900 dark:text-[#E8EBF0]" />
                    )}
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      Live VM
                    </Text>
                  </HStack>
                </Pressable>

                <Divider className="my-2" />

                {/* Operações */}
                <Text className="text-xs text-typography-500 dark:text-[#8A94A8] px-3 py-2 font-semibold">
                  OPERATIONS
                </Text>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setEditVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Server size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <VStack className="gap-0.5 flex-1">
                      <Text className="text-typography-900 dark:text-[#E8EBF0]">
                        Machine type
                      </Text>
                      <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
                        {selectedVm?.machineType || "Unknown"}
                      </Text>
                    </VStack>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setEditVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Settings size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Edit Resources</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setUpdateCpuVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Cpu size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Update CPU XML</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setEditVmXmlVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Server size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Edit VM XML</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setCpuPinVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Pin size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Edit CPU Pinning</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setChangeVncVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Lock size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Change VNC Password</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setCloneVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Copy size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Clone VM</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setAddSshKeyVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Key size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Add SSH Key</Text>
                  </HStack>
                </Pressable>

                <Divider className="my-2" />

                {/* Migração & Disco */}
                <Text className="text-xs text-typography-500 dark:text-[#8A94A8] px-3 py-2 font-semibold">
                  MIGRATION & DISK
                </Text>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setMigrateVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <GitBranch size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Migrate VM</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm || isExportingSelectedVm) return;
                    setMoveDiskVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <HardDrive size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Move Disk</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setManageVmDisksVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Link size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Manage Vm Disks</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    handleOpenBackup(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Database size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Backup VM</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setBackupsVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <History size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Backups / Revert…</Text>
                  </HStack>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (!selectedVm || isExportingSelectedVm) return;
                    void handleExportVm(selectedVm);
                    setShowActionsheet(false);
                  }}
                  className={`px-3 py-3 rounded-md ${isExportingSelectedVm ? "opacity-60" : "hover:bg-background-50 dark:hover:bg-[#1E2F47]"}`}
                >
                  <HStack className="items-center gap-3">
                    <Download size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">
                      {isExportingSelectedVm ? "Exporting..." : "Export VM"}
                    </Text>
                  </HStack>
                </Pressable>

                {/* Remove All ISOs */}
                <Pressable
                  onPress={async () => {
                    if (!selectedVm) return;
                    try {
                      await removeAllIsos(selectedVm.name);
                      toast.show({
                        placement: "top",
                        render: ({ id }) => (
                          <Toast
                            nativeID={"toast-" + id}
                            className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                            action="success"
                          >
                            <ToastTitle size="sm">ISOs removed</ToastTitle>
                          </Toast>
                        ),
                      });
                    } catch (error) {
                      console.error("Error removing ISOs:", error);
                      toast.show({
                        placement: "top",
                        render: ({ id }) => (
                          <Toast
                            nativeID={"toast-" + id}
                            className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                            action="error"
                          >
                            <ToastTitle size="sm">Error removing ISOs</ToastTitle>
                          </Toast>
                        ),
                      });
                    }
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-background-50 dark:hover:bg-[#1E2F47] rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Disc3 size={18} className="text-typography-700 dark:text-[#E8EBF0]" />
                    <Text className="text-typography-900 dark:text-[#E8EBF0]">Remove All ISOs</Text>
                  </HStack>
                </Pressable>

                {/* Force Shutdown */}
                {selectedVm?.state === VmState.RUNNING && (
                  <Pressable
                    onPress={() => {
                      if (!selectedVm) return;
                      handleVmAction(selectedVm.name, "force-shutdown");
                      setShowActionsheet(false);
                    }}
                    className="px-3 py-3 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-md"
                  >
                    <HStack className="items-center gap-3">
                      <Zap size={18} className="text-orange-600 dark:text-orange-400" />
                      <Text className="text-orange-600 dark:text-orange-400">Force Shutdown</Text>
                    </HStack>
                  </Pressable>
                )}

                {/* Apagar VM */}
                <Pressable
                  onPress={() => {
                    if (!selectedVm) return;
                    setConfirmAction({ type: "delete", vm: selectedVm });
                    setShowActionsheet(false);
                  }}
                  className="px-3 py-3 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md"
                >
                  <HStack className="items-center gap-3">
                    <Trash2 size={18} className="text-red-600 dark:text-red-400" />
                    <Text className="text-red-600 dark:text-red-400">Delete VM</Text>
                  </HStack>
                </Pressable>
              </VStack>
            </ModalBody>
            <ModalFooter>
              <Button
                variant="outline"
                className="rounded-xl px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
                onPress={() => setShowActionsheet(false)}
              >
                <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
              </Button>
            </ModalFooter>
          </ModalContent>
        </Modal>
      ) : (
        <Actionsheet
          isOpen={showActionsheet}
          onClose={() => {
            setShowActionsheet(false);
            setSelectedVm(null);
          }}
        >
          <ActionsheetBackdrop />
          <ActionsheetContent className="max-h-[90vh] bg-background-0 dark:bg-[#0F1A2E]">
            <ScrollView className="w-full" showsVerticalScrollIndicator={true} contentContainerStyle={{ paddingBottom: 20 }}>
              <ActionsheetDragIndicatorWrapper>
                <ActionsheetDragIndicator />
              </ActionsheetDragIndicatorWrapper>

              {/* Header */}
              <Box className="p-4 border-b border-outline-100 w-full">
                <Text className="text-lg font-semibold text-typography-900 dark:text-[#E8EBF0]">
                  {selectedVm?.name}
                </Text>
                <Text className="text-xs text-typography-500 dark:text-[#8A94A8] mt-1">
                  Machine type: {selectedVm?.machineType || "Unknown"}
                </Text>
              </Box>

              {/* Configurações label */}
              <ActionsheetItem isDisabled>
                <ActionsheetItemText className="text-xs text-typography-500 dark:text-[#8A94A8]">
                  SETTINGS
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  handleToggleAutostart(selectedVm, !selectedVm.autoStart);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVm?.autoStart ? "✓ " : "") +
                    "Auto-start on boot"}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  handleToggleActiveVnc(selectedVm, !selectedVm.hasVnc);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVm?.hasVnc ? "✓ " : "") + "Active VNC"}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                isDisabled={selectedVmKvmHiddenToggleDisabled}
                onPress={() => {
                  if (!selectedVm || !selectedVmKvmHiddenLoaded) return;
                  handleToggleKvmHidden(selectedVm, !selectedVmKvmHiddenEnabled);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVmKvmHiddenEnabled ? "✓ " : "") + selectedVmKvmHiddenLabel}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                isDisabled={selectedVmHypervToggleDisabled}
                onPress={() => {
                  if (!selectedVm || !selectedVmHypervLoaded) return;
                  handleToggleHyperv(selectedVm, !selectedVmHypervEnabled);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVmHypervEnabled ? "✓ " : "") + selectedVmHypervLabel}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem isDisabled={selectedVmTpmToggleDisabled} onPress={onToggleTpm}>
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVmTpmEnabled ? "✓ " : "") + selectedVmTpmLabel}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                isDisabled={selectedVmBallooningToggleDisabled}
                onPress={() => {
                  if (!selectedVm || !selectedVmBallooningLoaded) return;
                  handleToggleBallooning(selectedVm, !selectedVmBallooningEnabled);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVmBallooningEnabled ? "✓ " : "") + selectedVmBallooningLabel}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                isDisabled={selectedVmHugepagesToggleDisabled}
                onPress={() => {
                  if (!selectedVm || !selectedVmHugepagesLoaded) return;
                  handleToggleHugepages(selectedVm, !selectedVmHugepagesEnabled);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVmHugepagesEnabled ? "✓ " : "") + selectedVmHugepagesLabel}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  handleToggleVmLive(selectedVm, !selectedVm.isLive);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  {(selectedVm?.isLive ? "✓ " : "") + "Live VM"}
                </ActionsheetItemText>
              </ActionsheetItem>

              {/* Operações label */}
              <Box className="h-[1px] bg-outline-100 w-full" />
              <ActionsheetItem isDisabled>
                <ActionsheetItemText className="text-xs text-typography-500 dark:text-[#8A94A8]">
                  OPERATIONS
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setEditVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Server} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">
                  Machine type: {selectedVm?.machineType || "Unknown"}
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setEditVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Settings} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Edit Resources</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setUpdateCpuVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Cpu} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Update CPU XML</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setEditVmXmlVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Server} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Edit VM XML</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setCpuPinVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Pin} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Edit CPU Pinning</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setChangeVncVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Lock} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Change VNC Password</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setCloneVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Copy} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Clone VM</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setAddSshKeyVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Key} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Add SSH Key</ActionsheetItemText>
              </ActionsheetItem>

              {/* Migração & Disco */}
              <Box className="h-[1px] bg-outline-100 w-full" />
              <ActionsheetItem isDisabled>
                <ActionsheetItemText className="text-xs text-typography-500 dark:text-[#8A94A8]">
                  MIGRATION & DISK
                </ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setMigrateVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={GitBranch} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Migrate VM</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm || isExportingSelectedVm) return;
                  setMoveDiskVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={HardDrive} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Move Disk</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setManageVmDisksVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Link} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Manage Vm Disks</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  handleOpenBackup(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Database} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Backup VM</ActionsheetItemText>
              </ActionsheetItem>
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setBackupsVm(selectedVm);
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={History} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Backups / Revert…</ActionsheetItemText>
              </ActionsheetItem>

              {/* Remove All ISOs */}
              <ActionsheetItem
                onPress={async () => {
                  if (!selectedVm) return;
                  try {
                    await removeAllIsos(selectedVm.name);
                    toast.show({
                      placement: "top",
                      render: ({ id }) => (
                        <Toast
                          nativeID={"toast-" + id}
                          className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                          action="success"
                        >
                          <ToastTitle size="sm">ISOs removed</ToastTitle>
                        </Toast>
                      ),
                    });
                  } catch (error) {
                    console.error("Error removing ISOs:", error);
                    toast.show({
                      placement: "top",
                      render: ({ id }) => (
                        <Toast
                          nativeID={"toast-" + id}
                          className="px-5 py-3 gap-3 shadow-soft-1 items-center flex-row"
                          action="error"
                        >
                          <ToastTitle size="sm">Error removing ISOs</ToastTitle>
                        </Toast>
                      ),
                    });
                  }
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Disc3} className="mr-2 text-typography-700 dark:text-[#E8EBF0]" />
                <ActionsheetItemText className="text-typography-900 dark:text-[#E8EBF0]">Remove All ISOs</ActionsheetItemText>
              </ActionsheetItem>

              {/* Force Shutdown */}
              {selectedVm?.state === VmState.RUNNING && (
                <ActionsheetItem
                  onPress={() => {
                    if (!selectedVm) return;
                    handleVmAction(selectedVm.name, "force-shutdown");
                    setShowActionsheet(false);
                  }}
                >
                  <ActionsheetIcon as={Zap} className="mr-2 text-orange-600 dark:text-orange-400" />
                  <ActionsheetItemText className="text-orange-600 dark:text-orange-400">
                    Force Shutdown
                  </ActionsheetItemText>
                </ActionsheetItem>
              )}

              {/* Apagar VM */}
              <ActionsheetItem
                onPress={() => {
                  if (!selectedVm) return;
                  setConfirmAction({ type: "delete", vm: selectedVm });
                  setShowActionsheet(false);
                }}
              >
                <ActionsheetIcon as={Trash2} className="mr-2 text-red-600 dark:text-red-400" />
                <ActionsheetItemText className="text-red-600 dark:text-red-400">
                  Delete VM
                </ActionsheetItemText>
              </ActionsheetItem>

              {/* Cancelar */}
              <ActionsheetItem
                onPress={() => setShowActionsheet(false)}
                className="mt-2 rounded-md border border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E]"
              >
                <ActionsheetItemText className="font-semibold text-typography-900 dark:text-[#E8EBF0]">
                  Cancel
                </ActionsheetItemText>
              </ActionsheetItem>
            </ScrollView>
          </ActionsheetContent>
        </Actionsheet>
      )}
    </Box>
  );
}

// Forms Components
function VmSkeletonCard() {
  return (
    <Box className="rounded-xl border border-outline-100 bg-background-0 dark:border-[#1E2F47] dark:bg-[#0F1A2E] p-4">
      <HStack className="justify-between items-center mb-3">
        <HStack className="items-center gap-2">
          <Skeleton variant="circular" className="h-3 w-3" />
          <SkeletonText _lines={1} className="w-24 h-4" />
        </HStack>
        <Skeleton className="h-6 w-20 rounded-full" />
      </HStack>
      <VStack className="gap-2">
        <SkeletonText _lines={1} className="w-32 h-4" />
        <SkeletonText _lines={1} className="w-28 h-4" />
        <HStack className="gap-2">
          <Skeleton className="h-8 w-16 rounded-md" />
          <Skeleton className="h-8 w-16 rounded-md" />
        </HStack>
      </VStack>
    </Box>
  );
}

function VmSkeletonGrid({ count = 6 }: { count?: number }) {
  return (
    <VStack className="gap-4 web:grid web:grid-cols-1 web:gap-4 web:sm:grid-cols-2 web:lg:grid-cols-3">
      {Array.from({ length: count }).map((_, index) => (
        <VmSkeletonCard key={`vm-skeleton-${index}`} />
      ))}
    </VStack>
  );
}

function EditVmForm({
  vm,
  onCancel,
  onSave,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  onCancel: () => void;
  onSave: (values: {
    vcpu: number;
    memory: number;
    disk: number;
    network: string;
    machineType: string;
  }) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [vcpu, setVcpu] = React.useState(vm.DefinedCPUS);
  const [memory, setMemory] = React.useState(vm.DefinedRam);
  const [disk, setDisk] = React.useState(vm.diskSizeGB);
  const [network, setNetwork] = React.useState(vm.network);
  const [machineType, setMachineType] = React.useState(vm.machineType);
  const [machineTypeOptions, setMachineTypeOptions] = React.useState<string[]>([]);
  const [machineTypesLoading, setMachineTypesLoading] = React.useState(false);
  const [machineTypesError, setMachineTypesError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const quickMemoriesGb = [2, 4, 8, 16, 32, 64];
  const quickDisksGb = [20, 50, 100, 200, 500];
  const currentMachineType = vm.machineType.trim();
  const selectedMachineType = machineType.trim();
  const machineTypeChanged = selectedMachineType !== currentMachineType;
  const canEditMachineType = vm.state === VmState.SHUTOFF;
  const machineTypeSelectOptions = React.useMemo(() => {
    const seen = new Set<string>();
    const options: string[] = [];
    [currentMachineType, ...machineTypeOptions].forEach((option) => {
      const normalized = option.trim();
      if (normalized && !seen.has(normalized)) {
        seen.add(normalized);
        options.push(normalized);
      }
    });
    return options;
  }, [currentMachineType, machineTypeOptions]);
  const minDiskGb = vm.diskSizeGB;
  const diskError =
    disk > 0 && disk < minDiskGb
      ? `Disk size can't be less than current size (${minDiskGb} GB).`
      : null;
  const machineTypeError =
    machineTypeChanged && !canEditMachineType
      ? "Machine type can only be changed while the VM is shut off."
      : machineTypeChanged && selectedMachineType.length === 0
        ? "Select a machine type."
        : null;
  const isValid =
    vcpu > 0 &&
    memory > 0 &&
    disk > 0 &&
    !diskError &&
    !machineTypeError &&
    network.trim().length > 0;
  const formatMemoryLabel = (mb: number) =>
    mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${mb} MB`;

  const handleNumericChange = (value: string, setter: (val: number) => void) => {
    const parsed = parseInt(value.replace(/[^\d]/g, ""), 10);
    setter(Number.isFinite(parsed) ? parsed : 0);
  };

  React.useEffect(() => {
    let isMounted = true;

    const loadMachineTypes = async () => {
      if (!vm.machineName) {
        setMachineTypeOptions([]);
        setMachineTypesError(null);
        setMachineTypesLoading(false);
        return;
      }

      setMachineTypesLoading(true);
      setMachineTypesError(null);
      try {
        const options = await listMachineTypes(vm.machineName);
        if (!isMounted) {
          return;
        }
        setMachineTypeOptions(options);
      } catch (err) {
        if (!isMounted) {
          return;
        }
        const message =
          err instanceof Error ? err.message : "Unable to load machine types.";
        setMachineTypesError(message);
        setMachineTypeOptions([]);
      } finally {
        if (isMounted) {
          setMachineTypesLoading(false);
        }
      }
    };

    loadMachineTypes();

    return () => {
      isMounted = false;
    };
  }, [vm.machineName]);

  const handleSubmit = async () => {
    if (!isValid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({ vcpu, memory, disk, network, machineType: selectedMachineType });
    } catch (err) {
      const message =
        err instanceof TypeError
          ? "Network/CORS failure contacting the API. Check the API URL and whether the backend allows browser calls."
          : err instanceof Error
            ? err.message
            : "Unable to save the changes.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-6">
      <VStack className="gap-4">
        <Text
          className="text-sm text-typography-700 dark:text-[#8A94A8]"
          style={{ fontFamily: "Inter_600SemiBold" }}
        >
          Adjust resources
        </Text>
        <VStack className="gap-4 web:grid web:grid-cols-2 web:gap-4">
          <VStack className="gap-2">
            <Text
              className="text-sm text-typography-700 dark:text-[#8A94A8]"
              style={{ fontFamily: "Inter_600SemiBold" }}
            >
              vCPU
            </Text>
            <Input
              variant="outline"
              className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]"
            >
              <InputField
                value={vcpu ? String(vcpu) : ""}
                onChangeText={(value) => handleNumericChange(value, setVcpu)}
                keyboardType="numeric"
                placeholder="2"
                className="text-typography-900 dark:text-[#E8EBF0]"
              />
            </Input>
          </VStack>

          <VStack className="gap-2">
            <Text
              className="text-sm text-typography-700 dark:text-[#8A94A8]"
              style={{ fontFamily: "Inter_600SemiBold" }}
            >
              Memory (MB)
            </Text>
            <Input
              variant="outline"
              className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]"
            >
              <InputField
                placeholder="4096"
                keyboardType="numeric"
                value={memory ? String(memory) : ""}
                onChangeText={(value) => handleNumericChange(value, setMemory)}
                className="text-typography-900 dark:text-[#E8EBF0]"
              />
            </Input>
            <HStack className="gap-2 flex-wrap">
              {quickMemoriesGb.map((gb) => {
                const mb = gb * 1024;
                return (
                  <Pressable
                    key={`mem-${gb}`}
                    onPress={() => setMemory(mb)}
                    className={`px-3 py-2 rounded-full border ${memory === mb
                      ? "border-primary-500 bg-primary-50/20"
                      : "border-outline-200 bg-background-0"
                      }`}
                  >
                    <Text className="text-xs font-medium text-typography-700">
                      {gb} GB
                    </Text>
                  </Pressable>
                );
              })}
            </HStack>
          </VStack>

          <VStack className="gap-2">
            <Text
              className="text-sm text-typography-700 dark:text-[#8A94A8]"
              style={{ fontFamily: "Inter_600SemiBold" }}
            >
              Disk (GB)
            </Text>
            <Input
              variant="outline"
              className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]"
            >
              <InputField
                placeholder="50"
                keyboardType="numeric"
                value={disk ? String(disk) : ""}
                onChangeText={(value) => handleNumericChange(value, setDisk)}
                className="text-typography-900 dark:text-[#E8EBF0]"
              />
            </Input>
            {diskError && (
              <Text className="text-xs text-error-600 dark:text-error-400">
                {diskError}
              </Text>
            )}
            <HStack className="gap-2 flex-wrap">
              {quickDisksGb.map((gb) => (
                <Pressable
                  key={`disk-${gb}`}
                  onPress={() => {
                    if (gb < minDiskGb) return;
                    setDisk(gb);
                  }}
                  className={`px-3 py-2 rounded-full border ${disk === gb
                    ? "border-primary-500 bg-primary-50/20"
                    : gb < minDiskGb
                      ? "border-outline-100 bg-background-0 opacity-40"
                      : "border-outline-200 bg-background-0"
                    }`}
                >
                  <Text className="text-xs font-medium text-typography-700">
                    {gb} GB
                  </Text>
                </Pressable>
              ))}
            </HStack>
          </VStack>

          <VStack className="gap-2">
            <Text
              className="text-sm text-typography-700 dark:text-[#8A94A8]"
              style={{ fontFamily: "Inter_600SemiBold" }}
            >
              Network
            </Text>
            <Select
              selectedValue={
                network === "default" || network === "512rede"
                  ? network
                  : "outro"
              }
              onValueChange={(value) => {
                if (value === "outro") {
                  setNetwork("");
                } else {
                  setNetwork(value);
                }
              }}
            >
              <SelectTrigger className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]">
                <SelectInput
                  placeholder="Select network"
                  className="text-typography-900 dark:text-[#E8EBF0]"
                />
                <SelectIcon as={ChevronDown} className="mr-3" />
              </SelectTrigger>
              <SelectPortal>
                <SelectBackdrop />
                <SelectContent className="bg-background-0 dark:bg-[#0E1828]">
                  <SelectDragIndicatorWrapper>
                    <SelectDragIndicator />
                  </SelectDragIndicatorWrapper>
                  <SelectItem
                    label="default"
                    value="default"
                    className="text-typography-900 dark:text-[#E8EBF0]"
                  />
                  <SelectItem
                    label="512rede"
                    value="512rede"
                    className="text-typography-900 dark:text-[#E8EBF0]"
                  />
                  <SelectItem
                    label="other..."
                    value="outro"
                    className="text-typography-900 dark:text-[#E8EBF0]"
                  />
                </SelectContent>
              </SelectPortal>
            </Select>
            {network !== "default" && network !== "512rede" && (
              <Input
                variant="outline"
                className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828] mt-2"
              >
                <InputField
                  value={network}
                  onChangeText={setNetwork}
                  placeholder="Enter the network name"
                  className="text-typography-900 dark:text-[#E8EBF0]"
                />
              </Input>
            )}
          </VStack>

          <VStack className="gap-2 web:col-span-2">
            <Text
              className="text-sm text-typography-700 dark:text-[#8A94A8]"
              style={{ fontFamily: "Inter_600SemiBold" }}
            >
              Machine type
            </Text>
            <Select
              selectedValue={selectedMachineType}
              onValueChange={setMachineType}
              isDisabled={
                !canEditMachineType ||
                machineTypesLoading ||
                machineTypeSelectOptions.length === 0
              }
            >
              <SelectTrigger className="rounded-lg border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1828]">
                <SelectInput
                  placeholder={machineTypesLoading ? "Loading machine types..." : "Select machine type"}
                  value={
                    selectedMachineType ||
                    (machineTypesLoading ? "Loading machine types..." : "Unknown")
                  }
                  className="text-typography-900 dark:text-[#E8EBF0]"
                />
                <SelectIcon as={ChevronDown} className="mr-3" />
              </SelectTrigger>
              <SelectPortal>
                <SelectBackdrop />
                <SelectContent className="bg-background-0 dark:bg-[#0E1828]">
                  <SelectDragIndicatorWrapper>
                    <SelectDragIndicator />
                  </SelectDragIndicatorWrapper>
                  {machineTypesLoading ? (
                    <SelectItem label="Loading..." value="__machine_types_loading__" isDisabled />
                  ) : machineTypeSelectOptions.length === 0 ? (
                    <SelectItem label="No machine types available" value="__machine_types_empty__" isDisabled />
                  ) : (
                    machineTypeSelectOptions.map((option) => (
                      <SelectItem
                        key={option}
                        label={option}
                        value={option}
                        className="text-typography-900 dark:text-[#E8EBF0]"
                      />
                    ))
                  )}
                </SelectContent>
              </SelectPortal>
            </Select>
            <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
              Current: {currentMachineType || "Unknown"}. Machine type can only be changed while the VM is shut off.
            </Text>
            {machineTypesError ? (
              <Text className="text-xs text-error-600 dark:text-error-400">
                {machineTypesError}
              </Text>
            ) : null}
            {machineTypeError ? (
              <Text className="text-xs text-error-600 dark:text-error-400">
                {machineTypeError}
              </Text>
            ) : null}
          </VStack>
        </VStack>
      </VStack>

      {error && (
        <HStack className="items-start gap-2 rounded-lg border border-red-100 bg-red-50 px-3 py-2">
          <AlertCircle size={16} className="text-red-600 mt-0.5" />
          <Text className="text-sm text-red-700 flex-1">{error}</Text>
        </HStack>
      )}

      <HStack className="gap-3 w-full">
        <Button
          variant="outline"
          className="flex-1 rounded-lg border-outline-200 dark:border-[#2A3B52]"
          onPress={onCancel}
          disabled={saving}
        >
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">
            Cancel
          </ButtonText>
        </Button>
        <Button
          className={`flex-1 rounded-lg ${primaryButtonClass}`}
          disabled={!isValid || saving}
          onPress={handleSubmit}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>
            Save changes
          </ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function CloneVmForm({
  vm,
  mountOptions,
  slaveOptions,
  xmlTemplateOptions,
  loadingOptions,
  onClone,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  mountOptions: Mount[];
  slaveOptions: Slave[];
  xmlTemplateOptions: XmlTemplate[];
  loadingOptions: boolean;
  onClone: (payload: {
    newName: string;
    destNfs: string;
    destMachine: string;
    templateId?: number;
  }) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [newName, setNewName] = React.useState(vm.name + "-clone");
  const [destMachine, setDestMachine] = React.useState(vm.machineName);
  const [destNfs, setDestNfs] = React.useState<string>("");
  const [xmlTemplateId, setXmlTemplateId] = React.useState<string>(XML_TEMPLATE_NONE_OPTION_VALUE);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!destMachine && slaveOptions.length > 0) {
      setDestMachine(slaveOptions[0].MachineName);
    }
  }, [destMachine, slaveOptions]);

  React.useEffect(() => {
    if (!destNfs && mountOptions.length > 0) {
      setDestNfs(String(mountOptions[0].NfsShare.Id));
    }
  }, [destNfs, mountOptions]);
  const selectedNfsLabel = React.useMemo(() => {
    const selected = mountOptions.find((m) => String(m.NfsShare.Id) === destNfs);
    if (!selected) {
      return undefined;
    }
    const { Name, MachineName } = selected.NfsShare;
    return Name?.trim() && Name.trim().length > 0
      ? `${Name.trim()} (${MachineName})`
      : `${MachineName} (${selected.NfsShare.Id})`;
  }, [destNfs, mountOptions]);
  const selectedXmlTemplateLabel = React.useMemo(() => {
    if (xmlTemplateId === XML_TEMPLATE_NONE_OPTION_VALUE) {
      return XML_TEMPLATE_NONE_OPTION_LABEL;
    }
    const selected = xmlTemplateOptions.find((template) => String(template.id) === xmlTemplateId);
    return selected ? `#${selected.id} - ${selected.name}` : undefined;
  }, [xmlTemplateId, xmlTemplateOptions]);

  const sanitizedName = newName.trim();
  const nameError =
    sanitizedName.length === 0
      ? "Name is required"
      : !/^[a-zA-Z0-9-]+$/.test(sanitizedName)
        ? "Use only letters, numbers, or hyphens (no spaces)"
        : null;

  const isValid = !nameError && destMachine && destNfs;

  const handleSubmit = async () => {
    if (!isValid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onClone({
        newName: sanitizedName,
        destNfs,
        destMachine,
        templateId: normalizeOptionalTemplateId(xmlTemplateId),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cloning VM.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <Input variant="outline" className="rounded-md">
        <InputField placeholder="New VM name" value={newName} onChangeText={setNewName} />
      </Input>
      {nameError && (
        <Text className="text-xs text-error-600 dark:text-error-400">{nameError}</Text>
      )}

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Destination (Slave)
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={destMachine}
          onValueChange={setDestMachine}
          isDisabled={loadingOptions || slaveOptions.length === 0}
        >
          <SelectTrigger>
            <SelectInput placeholder={loadingOptions ? "Loading..." : "Select"} />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              {slaveOptions.length === 0 ? (
                <SelectItem
                  label={loadingOptions ? "Loading..." : "No slave found"}
                  value=""
                  isDisabled
                />
              ) : (
                slaveOptions.map((s) => (
                  <SelectItem
                    key={s.MachineName}
                    label={s.MachineName}
                    value={s.MachineName}
                  />
                ))
              )}
            </SelectContent>
          </SelectPortal>
        </Select>
      </FormControl>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Destination NFS
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={destNfs}
          onValueChange={setDestNfs}
          isDisabled={loadingOptions || mountOptions.length === 0}
        >
          <SelectTrigger>
            <SelectInput placeholder={loadingOptions ? "Loading..." : "Select"} value={selectedNfsLabel} />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              {mountOptions.length === 0 ? (
                <SelectItem
                  label={loadingOptions ? "Loading..." : "No NFS found"}
                  value=""
                  isDisabled
                />
              ) : (
                mountOptions.map((m) => (
                  <SelectItem
                    key={m.NfsShare.Id}
                    label={`${m.NfsShare.Name} (${m.NfsShare.MachineName})`}
                    value={String(m.NfsShare.Id)}
                  />
                ))
              )}
            </SelectContent>
          </SelectPortal>
        </Select>
      </FormControl>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            XML Template (optional)
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={xmlTemplateId}
          onValueChange={setXmlTemplateId}
          isDisabled={loadingOptions}
        >
          <SelectTrigger>
            <SelectInput
              placeholder={loadingOptions ? "Loading..." : "Use default behavior"}
              value={selectedXmlTemplateLabel}
            />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              <SelectItem label={XML_TEMPLATE_NONE_OPTION_LABEL} value={XML_TEMPLATE_NONE_OPTION_VALUE} />
              {xmlTemplateOptions.map((template) => (
                <SelectItem
                  key={template.id}
                  label={`#${template.id} - ${template.name}`}
                  value={String(template.id)}
                />
              ))}
              {!loadingOptions && xmlTemplateOptions.length === 0 ? (
                <SelectItem label="No XML templates available" value="__none-available" isDisabled />
              ) : null}
            </SelectContent>
          </SelectPortal>
        </Select>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            If selected, `template_id` is sent in the clone request body.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>

      {error && (
        <HStack className="items-start gap-2 rounded-lg border border-error-300 dark:border-error-700 bg-error-50 dark:bg-error-900/20 px-3 py-2">
          <AlertCircle size={16} className="text-error-600 dark:text-error-400 mt-0.5" />
          <Text className="text-sm text-error-700 dark:text-error-200 flex-1">{error}</Text>
        </HStack>
      )}

      <HStack className="justify-end gap-2 mt-2">
        <Button
          className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
          disabled={!isValid || saving}
          onPress={handleSubmit}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Clone</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function MigrateVmForm({
  vm,
  slaveChoices,
  xmlTemplateOptions,
  optionsLoading,
  onMigrate,
  loading,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  slaveChoices: string[];
  xmlTemplateOptions: XmlTemplate[];
  optionsLoading: boolean;
  onMigrate: (payload: {
    targetSlave: string;
    mode: "hot" | "cold";
    live?: boolean;
    timeout?: number;
    templateId?: number;
  }) => Promise<void>;
  loading: boolean;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const uniqueChoices = Array.from(new Set(slaveChoices));
  const initial = uniqueChoices.find((s) => s !== vm.machineName) || vm.machineName;
  const [target, setTarget] = React.useState(initial);
  const canHotMigrate = vm.isLive;
  const [mode, setMode] = React.useState<"hot" | "cold">(
    vm.state === VmState.RUNNING && canHotMigrate ? "hot" : "cold"
  );
  const [live, setLive] = React.useState(true);
  const [timeout, setTimeoutValue] = React.useState("500");
  const [xmlTemplateId, setXmlTemplateId] = React.useState<string>(XML_TEMPLATE_NONE_OPTION_VALUE);
  const [error, setError] = React.useState<string | null>(null);
  const isHot = mode === "hot";
  const selectedXmlTemplateLabel = React.useMemo(() => {
    if (xmlTemplateId === XML_TEMPLATE_NONE_OPTION_VALUE) {
      return XML_TEMPLATE_NONE_OPTION_LABEL;
    }
    const selected = xmlTemplateOptions.find((template) => String(template.id) === xmlTemplateId);
    return selected ? `#${selected.id} - ${selected.name}` : undefined;
  }, [xmlTemplateId, xmlTemplateOptions]);

  const handleSubmit = async () => {
    setError(null);
    if (target === vm.machineName) {
      setError("Select a destination different from the current host.");
      return;
    }
    let parsedTimeout: number | undefined;
    const shouldIncludeTimeout = isHot && live;
    if (shouldIncludeTimeout) {
      parsedTimeout = Number(timeout);
      if (!Number.isFinite(parsedTimeout) || parsedTimeout <= 0) {
        setError("Timeout must be a positive number.");
        return;
      }
    }
    try {
      await onMigrate({
        targetSlave: target,
        mode,
        live,
        timeout: parsedTimeout,
        templateId: isHot ? undefined : normalizeOptionalTemplateId(xmlTemplateId),
      });
    } catch (err) {
      const message =
        err instanceof ApiError && typeof err.data === "string"
          ? err.data
          : err instanceof Error
            ? err.message
            : "Error migrating VM.";
      setError(message);
    }
  };
  return (
    <VStack className="gap-4">
      <Text className="text-typography-700 dark:text-[#8A94A8]">
        Migrate {vm.name} from <Text className="font-semibold">{vm.machineName}</Text> to:
      </Text>
      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Destination (Slave)
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={target}
          onValueChange={setTarget}
          isDisabled={uniqueChoices.length === 0}
        >
          <SelectTrigger>
            <SelectInput value={target} />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              <SelectDragIndicatorWrapper>
                <SelectDragIndicator />
              </SelectDragIndicatorWrapper>
              {uniqueChoices.length === 0 ? (
                <SelectItem label="No slave available" value="" isDisabled />
              ) : (
                uniqueChoices.map((s) => (
                  <SelectItem
                    key={s}
                    label={s === vm.machineName ? `${s} (current)` : s}
                    value={s}
                  />
                ))
              )}
            </SelectContent>
          </SelectPortal>
        </Select>
      </FormControl>
      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Migration type
          </FormControlLabelText>
        </FormControlLabel>
        <HStack className="gap-2">
          {canHotMigrate ? (
            <Button
              variant={isHot ? "solid" : "outline"}
              className={`flex-1 rounded-md h-auto py-2 web:h-10 ${isHot ? primaryButtonClass : "border border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E]"}`}
              onPress={() => setMode("hot")}
            >
              <ButtonText
                className={`text-xs text-center leading-snug web:text-sm ${isHot ? primaryButtonTextClass : "text-typography-900 dark:text-[#E8EBF0]"}`}
              >
                {`Hot (VM running)`}
              </ButtonText>
            </Button>
          ) : null}
          <Button
            variant={!isHot ? "solid" : "outline"}
            className={`flex-1 rounded-md h-auto py-2 web:h-10 ${!isHot ? primaryButtonClass : "border border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E]"}`}
            onPress={() => setMode("cold")}
          >
            <ButtonText
              className={`text-xs text-center leading-snug web:text-sm ${!isHot ? primaryButtonTextClass : "text-typography-900 dark:text-[#E8EBF0]"}`}
            >
              {`Cold (VM off)`}
            </ButtonText>
          </Button>
        </HStack>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            {canHotMigrate
              ? "Hot keeps the VM running during migration. Cold requires the VM to be powered off."
              : "Only cold migration is available for this VM."}
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>
      {isHot && (
        <FormControl>
          <HStack className="items-center justify-between">
            <FormControlLabel>
              <FormControlLabelText className="text-sm font-semibold text-typography-800">
                Live migration
              </FormControlLabelText>
            </FormControlLabel>
            <Switch value={live} onValueChange={setLive} />
          </HStack>
          <FormControlHelper>
            <FormControlHelperText className="text-xs text-typography-500">
              Enable to migrate without shutting down the VM (when supported).
            </FormControlHelperText>
          </FormControlHelper>
        </FormControl>
      )}
      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Timeout (seconds)
          </FormControlLabelText>
        </FormControlLabel>
        <Input variant="outline" className="rounded-md" isDisabled={!isHot || !live}>
          <InputField
            value={timeout}
            onChangeText={(value) => setTimeoutValue(value.replace(/[^0-9]/g, ""))}
            keyboardType="numeric"
            placeholder="500"
            editable={isHot && live}
          />
        </Input>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            Maximum time to complete the migration (default: 500 seconds). Available only in Hot and Live.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>
      {!isHot && (
        <FormControl>
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-typography-800">
              XML Template (optional)
            </FormControlLabelText>
          </FormControlLabel>
          <Select selectedValue={xmlTemplateId} onValueChange={setXmlTemplateId} isDisabled={loading || optionsLoading}>
            <SelectTrigger>
              <SelectInput
                placeholder={optionsLoading ? "Loading..." : "Use default behavior"}
                value={selectedXmlTemplateLabel}
              />
              <SelectIcon />
            </SelectTrigger>
            <SelectPortal>
              <SelectBackdrop />
              <SelectContent>
                <SelectDragIndicatorWrapper>
                  <SelectDragIndicator />
                </SelectDragIndicatorWrapper>
                <SelectItem label={XML_TEMPLATE_NONE_OPTION_LABEL} value={XML_TEMPLATE_NONE_OPTION_VALUE} />
                {xmlTemplateOptions.map((template) => (
                  <SelectItem key={template.id} label={`#${template.id} - ${template.name}`} value={String(template.id)} />
                ))}
                {!optionsLoading && xmlTemplateOptions.length === 0 ? (
                  <SelectItem label="No XML templates available" value="__none-available" isDisabled />
                ) : null}
              </SelectContent>
            </SelectPortal>
          </Select>
          <FormControlHelper>
            <FormControlHelperText className="text-xs text-typography-500">
              Applied only to cold migration (`/virsh/coldMigrate/...`).
            </FormControlHelperText>
          </FormControlHelper>
        </FormControl>
      )}
      {error && (
        <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text>
      )}
      <HStack className="justify-end gap-2 mt-2">
        <Button
          className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
          onPress={handleSubmit}
          disabled={loading || uniqueChoices.length === 0}
        >
          {loading ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Migrate</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function ChangeVncPasswordForm({
  vm,
  onCancel,
  onSubmit,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  onCancel: () => void;
  onSubmit: (password: string) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [password, setPassword] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmed = password.trim();
    if (!trimmed) {
      setError("Password is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error changing VNC password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <Text className="text-typography-700 dark:text-[#8A94A8]">
        Set a new VNC password for <Text className="font-semibold">{vm.name}</Text>.
      </Text>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            New password
          </FormControlLabelText>
        </FormControlLabel>
        <Input variant="outline" className="rounded-md">
          <InputField
            value={password}
            onChangeText={setPassword}
            placeholder="Enter new VNC password"
            secureTextEntry
          />
        </Input>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            This updates the password used by the NoVNC console.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>

      {error && (
        <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text>
      )}

      <HStack className="justify-end gap-2 mt-2">
        <Button
          variant="outline"
          className="rounded-xl px-4 py-2"
          onPress={onCancel}
          disabled={saving}
        >
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
        </Button>
        <Button
          className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
          onPress={handleSubmit}
          disabled={saving || !password.trim()}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Update</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function AddSshKeyForm({
  vm,
  onCancel,
  onSubmit,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  onCancel: () => void;
  onSubmit: (sshKey: string) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [sshKey, setSshKey] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async () => {
    const trimmed = sshKey.trim();
    if (!trimmed) {
      setError("SSH key is required.");
      return;
    }
    if (!trimmed.startsWith("ssh-")) {
      setError("Invalid SSH key format. Expected a key starting with 'ssh-'.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      setSshKey("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error adding SSH key.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <Text className="text-typography-700 dark:text-[#8A94A8]">
        Add a public SSH key to <Text className="font-semibold">{vm.name}</Text>.
      </Text>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            SSH public key
          </FormControlLabelText>
        </FormControlLabel>
        <Textarea className="rounded-md min-h-[120px]">
          <TextareaInput
            value={sshKey}
            onChangeText={setSshKey}
            placeholder="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAINk...user@example"
            multiline
            numberOfLines={4}
          />
        </Textarea>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            Paste the public key you want to authorize on the VM.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>

      {error && (
        <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text>
      )}

      <HStack className="justify-end gap-2 mt-2">
        <Button
          variant="outline"
          className="rounded-xl px-4 py-2"
          onPress={onCancel}
          disabled={saving}
        >
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
        </Button>
        <Button
          className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
          onPress={handleSubmit}
          disabled={saving || !sshKey.trim()}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Add</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function MoveDiskForm({
  vm,
  mountOptions,
  xmlTemplateOptions,
  loadingOptions,
  onCancel,
  onMove,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  mountOptions: Mount[];
  xmlTemplateOptions: XmlTemplate[];
  loadingOptions: boolean;
  onCancel: () => void;
  onMove: (payload: { destNfsId: string; newName: string; templateId?: number }) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [newName, setNewName] = React.useState(vm.name);
  const [destNfsId, setDestNfsId] = React.useState<string>("");
  const [xmlTemplateId, setXmlTemplateId] = React.useState<string>(XML_TEMPLATE_NONE_OPTION_VALUE);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const selectedNfsLabel = React.useMemo(() => {
    const current = mountOptions.find((mount) => String(mount.NfsShare.Id) === destNfsId);
    return current ? `${current.NfsShare.Name} (${current.NfsShare.MachineName})` : undefined;
  }, [destNfsId, mountOptions]);
  const selectedXmlTemplateLabel = React.useMemo(() => {
    if (xmlTemplateId === XML_TEMPLATE_NONE_OPTION_VALUE) {
      return XML_TEMPLATE_NONE_OPTION_LABEL;
    }
    const selected = xmlTemplateOptions.find((template) => String(template.id) === xmlTemplateId);
    return selected ? `#${selected.id} - ${selected.name}` : undefined;
  }, [xmlTemplateId, xmlTemplateOptions]);

  React.useEffect(() => {
    setNewName(vm.name);
  }, [vm]);

  React.useEffect(() => {
    if (!destNfsId && mountOptions.length > 0) {
      setDestNfsId(String(mountOptions[0].NfsShare.Id));
    }
  }, [destNfsId, mountOptions]);

  const isValid = Boolean(destNfsId && newName.trim());

  const handleSubmit = async () => {
    if (!isValid || saving) return;
    setSaving(true);
    setError(null);
    const normalizedName = newName.trim();
    if (!normalizedName) {
      setError("New disk name is required.");
      setSaving(false);
      return;
    }
    try {
      await onMove({
        destNfsId,
        newName: normalizedName,
        templateId: normalizeOptionalTemplateId(xmlTemplateId),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error moving disk.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <Text className="text-typography-700 dark:text-[#8A94A8]">
        Move disk from {vm.name} to another NFS.
      </Text>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Destination NFS
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={destNfsId}
          onValueChange={setDestNfsId}
          isDisabled={loadingOptions || mountOptions.length === 0}
        >
          <SelectTrigger>
            <SelectInput
              placeholder={loadingOptions ? "Loading..." : "Select"}
              value={selectedNfsLabel}
            />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              <SelectDragIndicatorWrapper>
                <SelectDragIndicator />
              </SelectDragIndicatorWrapper>
              {mountOptions.length === 0 ? (
                <SelectItem
                  label={loadingOptions ? "Loading..." : "No NFS found"}
                  value=""
                  isDisabled
                />
              ) : (
                mountOptions.map((m) => (
                  <SelectItem
                    key={m.NfsShare.Id}
                    label={`${m.NfsShare.Name} (${m.NfsShare.MachineName})`}
                    value={String(m.NfsShare.Id)}
                  />
                ))
              )}
            </SelectContent>
          </SelectPortal>
        </Select>
      </FormControl>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            New disk name
          </FormControlLabelText>
        </FormControlLabel>
        <Input variant="outline" className="rounded-md">
          <InputField
            placeholder={vm.name}
            value={newName}
            onChangeText={setNewName}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Input>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            The new disk file name that will be created on the selected NFS.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            XML Template (optional)
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={xmlTemplateId}
          onValueChange={setXmlTemplateId}
          isDisabled={loadingOptions}
        >
          <SelectTrigger>
            <SelectInput
              placeholder={loadingOptions ? "Loading..." : "Use default behavior"}
              value={selectedXmlTemplateLabel}
            />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              <SelectDragIndicatorWrapper>
                <SelectDragIndicator />
              </SelectDragIndicatorWrapper>
              <SelectItem label={XML_TEMPLATE_NONE_OPTION_LABEL} value={XML_TEMPLATE_NONE_OPTION_VALUE} />
              {xmlTemplateOptions.map((template) => (
                <SelectItem key={template.id} label={`#${template.id} - ${template.name}`} value={String(template.id)} />
              ))}
              {!loadingOptions && xmlTemplateOptions.length === 0 ? (
                <SelectItem label="No XML templates available" value="__none-available" isDisabled />
              ) : null}
            </SelectContent>
          </SelectPortal>
        </Select>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            Sends `template_id` in the move disk request body only when selected.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>

      {error && <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text>}

      <HStack className="justify-end gap-2 mt-2">
        <Button variant="outline" className="rounded-xl px-4 py-2" onPress={onCancel} disabled={saving}>
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
        </Button>
        <Button
          className={`rounded-xl px-4 py-2 ${primaryButtonClass}`}
          disabled={!isValid || saving}
          onPress={handleSubmit}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Move</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

const formatVmDiskSize = (value: unknown) => {
  const numberValue = Number(value);
  if (!Number.isFinite(numberValue)) {
    return "-";
  }
  return `${numberValue.toLocaleString(undefined, { maximumFractionDigits: 2 })} GB`;
};

function ManageVmDisksForm({
  vm,
  onChanged,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  onChanged: () => Promise<unknown>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const toast = useToast();
  const [attachedDisks, setAttachedDisks] = React.useState<VmAttachedDisk[]>([]);
  const [allDisks, setAllDisks] = React.useState<VmDisk[]>([]);
  const [selectedDiskId, setSelectedDiskId] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [detachingId, setDetachingId] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const showToast = React.useCallback(
    (title: string, description?: string, action: "success" | "error" = "success") => {
      toast.show({
        placement: "top",
        render: ({ id }) => (
          <Toast nativeID={`vm-disk-manage-toast-${id}`} className="px-5 py-3 gap-3 shadow-soft-1" action={action}>
            <ToastTitle size="sm">{title}</ToastTitle>
            {description ? <ToastDescription size="sm">{description}</ToastDescription> : null}
          </Toast>
        ),
      });
    },
    [toast]
  );

  const loadData = React.useCallback(
    async (mode: "initial" | "refresh" = "initial") => {
      if (mode === "initial") {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      try {
        const [attached, disks] = await Promise.all([
          listVmAttachedDisks(vm.name),
          listVmDisks(),
        ]);
        const normalizedAttached = Array.isArray(attached) ? attached : [];
        const normalizedDisks = Array.isArray(disks) ? disks : [];
        setAttachedDisks(normalizedAttached);
        setAllDisks(normalizedDisks);
        const attachedIds = new Set(normalizedAttached.map((disk) => disk.id));
        const firstAvailable = normalizedDisks.find((disk) => {
          const attachedVmName = String(disk.attached_vm_name ?? "").trim();
          return !attachedIds.has(disk.id) && !attachedVmName;
        });
        setSelectedDiskId(firstAvailable ? String(firstAvailable.id) : "");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unable to load VM disks.";
        setError(message);
        showToast("Error loading VM disks", message, "error");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [showToast, vm.name]
  );

  React.useEffect(() => {
    loadData("initial");
  }, [loadData]);

  const availableDisks = React.useMemo(() => {
    const attachedIds = new Set(attachedDisks.map((disk) => disk.id));
    return allDisks.filter((disk) => {
      const attachedVmName = String(disk.attached_vm_name ?? "").trim();
      return !attachedIds.has(disk.id) && !attachedVmName;
    });
  }, [allDisks, attachedDisks]);

  const selectedDiskLabel = React.useMemo(() => {
    const selected = availableDisks.find((disk) => String(disk.id) === selectedDiskId);
    return selected ? `${selected.name} (${formatVmDiskSize(selected.size_gb)}, ${selected.format})` : undefined;
  }, [availableDisks, selectedDiskId]);

  const handleAttach = async () => {
    const parsedDiskId = Number(selectedDiskId);
    if (!Number.isInteger(parsedDiskId) || parsedDiskId <= 0 || saving) {
      showToast("Select a disk", "Choose a free VM disk to attach.", "error");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const attached = await attachVmDisk(vm.name, parsedDiskId);
      setAttachedDisks((current) => [attached, ...current.filter((disk) => disk.id !== attached.id)]);
      setAllDisks((current) =>
        current.map((disk) =>
          disk.id === attached.id
            ? {
              ...disk,
              attached_vm_name: attached.attached_vm_name,
            }
            : disk
        )
      );
      setSelectedDiskId("");
      await onChanged();
      await loadData("refresh");
      showToast("VM disk attached", `${attached.name} attached to ${vm.name}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to attach VM disk.";
      setError(message);
      showToast("Error attaching disk", message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDetach = async (disk: VmAttachedDisk) => {
    if (detachingId !== null) {
      return;
    }
    setDetachingId(disk.id);
    setError(null);
    try {
      await detachVmDisk(vm.name, disk.id);
      setAttachedDisks((current) => current.filter((item) => item.id !== disk.id));
      setAllDisks((current) =>
        current.map((item) =>
          item.id === disk.id
            ? {
              ...item,
              attached_vm_name: "",
            }
            : item
        )
      );
      await onChanged();
      await loadData("refresh");
      showToast("VM disk detached", `${disk.name} detached from ${vm.name}.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to detach VM disk.";
      setError(message);
      showToast("Error detaching disk", message, "error");
    } finally {
      setDetachingId(null);
    }
  };

  return (
    <VStack className="gap-5">
      <Text className="text-sm text-typography-700 dark:text-[#8A94A8]">
        Attach existing VM disks to <Text className="font-semibold text-typography-900 dark:text-[#E8EBF0]">{vm.name}</Text> or detach disks already connected to it.
      </Text>

      <VStack className="gap-3 rounded-2xl border border-outline-100 dark:border-[#243247] bg-background-50 dark:bg-[#0B1424] p-4">
        <HStack className="items-center justify-between gap-3">
          <VStack className="flex-1 gap-1">
            <Text className="text-sm font-semibold text-typography-900 dark:text-[#E8EBF0]">Attach disk</Text>
            <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
              Only free VM disks are shown.
            </Text>
          </VStack>
          <Button
            size="sm"
            variant="outline"
            className="rounded-xl border-outline-200 dark:border-[#2A3B52]"
            onPress={() => loadData("refresh")}
            disabled={refreshing || loading}
          >
            {refreshing ? <ButtonSpinner /> : <ButtonIcon as={RefreshCw} className="text-typography-900 dark:text-[#E8EBF0]" />}
          </Button>
        </HStack>

        <HStack className="gap-3 items-end">
          <Box className="flex-1">
            <Select
              selectedValue={selectedDiskId}
              onValueChange={setSelectedDiskId}
              isDisabled={loading || saving || availableDisks.length === 0}
            >
              <SelectTrigger variant="outline" size="md" className="rounded-xl border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0F1A2E]">
				<SelectInput placeholder={loading && allDisks.length === 0 ? "Loading..." : "Select VM disk"} value={selectedDiskLabel} />
                <SelectIcon className="mr-3" as={ChevronDown} />
              </SelectTrigger>
              <SelectPortal>
                <SelectBackdrop />
                <SelectContent>
                  <SelectDragIndicatorWrapper>
                    <SelectDragIndicator />
                  </SelectDragIndicatorWrapper>
                  {availableDisks.length === 0 ? (
                    <SelectItem label={loading ? "Loading..." : "No free VM disks"} value="" isDisabled />
                  ) : (
                    availableDisks.map((disk) => (
                      <SelectItem
                        key={disk.id}
                        label={`${disk.name} (${formatVmDiskSize(disk.size_gb)}, ${disk.format})`}
                        value={String(disk.id)}
                      />
                    ))
                  )}
                </SelectContent>
              </SelectPortal>
            </Select>
          </Box>
          <Button
            className={`rounded-xl px-4 ${primaryButtonClass}`}
            onPress={handleAttach}
            disabled={saving || loading || !selectedDiskId}
          >
            {saving ? <ButtonSpinner /> : <ButtonIcon as={Link} className={`${primaryButtonTextClass}`} />}
            <ButtonText className={`${primaryButtonTextClass}`}>Attach</ButtonText>
          </Button>
        </HStack>
      </VStack>

      <VStack className="gap-3">
        <HStack className="items-center justify-between">
          <Text className="text-sm font-semibold text-typography-900 dark:text-[#E8EBF0]">
            Attached disks
          </Text>
          <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
            {attachedDisks.length} disk{attachedDisks.length === 1 ? "" : "s"}
          </Text>
        </HStack>

		{loading && attachedDisks.length === 0 ? (
          <VStack className="gap-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <Box key={`attached-disk-loading-${index}`} className="h-20 rounded-xl bg-background-100 dark:bg-[#1A2637] opacity-60" />
            ))}
          </VStack>
        ) : attachedDisks.length === 0 ? (
          <Box className="rounded-xl border border-outline-100 dark:border-[#243247] bg-background-50 dark:bg-[#0B1424] p-4">
            <Text className="text-sm text-typography-500 dark:text-[#8A94A8]">No VM disks attached.</Text>
          </Box>
        ) : (
          <VStack className="gap-2">
            {attachedDisks.map((disk) => (
              <HStack
                key={disk.id}
                className="items-center gap-3 rounded-xl border border-outline-100 dark:border-[#243247] bg-background-0 dark:bg-[#0F1A2E] p-3"
              >
                <Box className="w-10 h-10 rounded-xl bg-[#0EA5E914] dark:bg-[#38BDF81F] items-center justify-center">
                  <HardDrive size={19} className="text-[#0284C7] dark:text-[#7DD3FC]" />
                </Box>
                <VStack className="flex-1 min-w-0 gap-0.5">
                  <Text className="text-sm font-semibold text-typography-900 dark:text-[#E8EBF0]" numberOfLines={1}>
                    {disk.name}
                  </Text>
                  <Text className="text-xs text-typography-500 dark:text-[#8A94A8]" numberOfLines={1}>
                    {formatVmDiskSize(disk.size_gb)} • {disk.format} • {disk.attached_machine_name || vm.machineName}
                  </Text>
                  <Text className="text-xs text-typography-500 dark:text-[#8A94A8]" numberOfLines={1}>
                    {disk.disk_path}
                  </Text>
                </VStack>
                <Button
                  size="sm"
                  variant="outline"
                  className="rounded-xl border-red-500"
                  onPress={() => handleDetach(disk)}
                  disabled={detachingId !== null}
                >
                  {detachingId === disk.id ? (
                    <ButtonSpinner />
                  ) : (
                    <ButtonIcon as={Unlink} size="sm" className="text-red-500" />
                  )}
                  <ButtonText className="text-red-500">Detach</ButtonText>
                </Button>
              </HStack>
            ))}
          </VStack>
        )}
      </VStack>

      {error ? <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text> : null}
    </VStack>
  );
}

function BackupVmForm({
  vm,
  mountOptions,
  loadingOptions,
  onCancel,
  onCreate,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  mountOptions: Mount[];
  loadingOptions: boolean;
  onCancel: () => void;
  onCreate: (payload: { destNfsId: string }) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [destNfsId, setDestNfsId] = React.useState<string>("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const preferredNfsId = React.useMemo(() => {
    const diskPath = vm.diskPath?.toLowerCase() ?? "";
    if (!diskPath) {
      return "";
    }
    const match = mountOptions.find(({ NfsShare }) => {
      const folderPath = (NfsShare.FolderPath ?? "").toLowerCase();
      const target = (NfsShare.Target ?? "").toLowerCase();
      const source = (NfsShare.Source ?? "").toLowerCase();
      if (target && diskPath.startsWith(target)) {
        return true;
      }
      if (folderPath && diskPath.includes(folderPath)) {
        return true;
      }
      if (source && diskPath.includes(source)) {
        return true;
      }
      return false;
    });
    return match ? String(match.NfsShare.Id) : "";
  }, [vm.diskPath, mountOptions]);

  const selectedNfsLabel = React.useMemo(() => {
    const current = mountOptions.find((mount) => String(mount.NfsShare.Id) === destNfsId);
    return current ? `${current.NfsShare.Name} (${current.NfsShare.MachineName})` : undefined;
  }, [destNfsId, mountOptions]);

  React.useEffect(() => {
    setDestNfsId("");
  }, [vm.name]);

  React.useEffect(() => {
    if (!destNfsId) {
      if (preferredNfsId) {
        setDestNfsId(preferredNfsId);
        return;
      }
      if (mountOptions.length > 0) {
        setDestNfsId(String(mountOptions[0].NfsShare.Id));
      }
    }
  }, [destNfsId, preferredNfsId, mountOptions]);

  const isValid = Boolean(destNfsId);

  const handleSubmit = async () => {
    if (!isValid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await onCreate({ destNfsId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creating backup.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <Text className="text-typography-700 dark:text-[#8A94A8]">
        Create a backup for <Text className="font-semibold">{vm.name}</Text>.
      </Text>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Destination NFS
          </FormControlLabelText>
        </FormControlLabel>
        <Select
          selectedValue={destNfsId}
          onValueChange={setDestNfsId}
          isDisabled={loadingOptions || mountOptions.length === 0}
        >
          <SelectTrigger>
            <SelectInput
              placeholder={loadingOptions ? "Loading..." : "Select"}
              value={selectedNfsLabel}
            />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              <SelectDragIndicatorWrapper>
                <SelectDragIndicator />
              </SelectDragIndicatorWrapper>
              {mountOptions.length === 0 ? (
                <SelectItem
                  label={loadingOptions ? "Loading..." : "No NFS found"}
                  value=""
                  isDisabled
                />
              ) : (
                mountOptions.map((m) => (
                  <SelectItem
                    key={m.NfsShare.Id}
                    label={`${m.NfsShare.Name} (${m.NfsShare.MachineName})`}
                    value={String(m.NfsShare.Id)}
                  />
                ))
              )}
            </SelectContent>
          </SelectPortal>
        </Select>
      </FormControl>

      {error && <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text>}

      <HStack className="justify-end gap-2 mt-2">
        <Button variant="outline" className="rounded-xl px-4 py-2" onPress={onCancel} disabled={saving}>
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
        </Button>
        <Button
          className={`rounded-xl px-4 py-2 ${primaryButtonClass}`}
          disabled={!isValid || saving}
          onPress={handleSubmit}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Start Backup</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function EditVmXmlForm({
  vm,
  onCancel,
  onSave,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  onCancel: () => void;
  onSave: (payload: { machineName: string; vmXml: string }) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [machineName, setMachineName] = React.useState("");
  const [vmXmlText, setVmXmlText] = React.useState("");
  const [initialMachineName, setInitialMachineName] = React.useState("");
  const [initialVmXmlText, setInitialVmXmlText] = React.useState("");
  const [hasLoaded, setHasLoaded] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [reloading, setReloading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const loadXml = React.useCallback(
    async (options?: { machineName?: string; isReload?: boolean }) => {
      const isReload = Boolean(options?.isReload);
      if (isReload) {
        setReloading(true);
      } else {
        setLoading(true);
        setHasLoaded(false);
      }
      setError(null);

      try {
        const response = await getVmXml(vm.name, options?.machineName);
        const resolvedMachine = (response.machine_name ?? "").trim();
        setMachineName(resolvedMachine);
        setVmXmlText(response.vm_xml ?? "");
        setInitialMachineName(resolvedMachine);
        setInitialVmXmlText(response.vm_xml ?? "");
        setHasLoaded(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error loading VM XML.");
      } finally {
        if (isReload) {
          setReloading(false);
        } else {
          setLoading(false);
        }
      }
    },
    [vm.name]
  );

  React.useEffect(() => {
    void loadXml();
  }, [loadXml]);

  const normalizedMachineName = machineName.trim();
  const normalizedInitialMachineName = initialMachineName.trim();
  const hasVmXmlContent = vmXmlText.trim().length > 0;
  const isDirty =
    hasLoaded &&
    (vmXmlText !== initialVmXmlText || normalizedMachineName !== normalizedInitialMachineName);
  const lineCount = vmXmlText.length > 0 ? vmXmlText.split(/\r?\n/).length : 0;
  const charCount = vmXmlText.length;
  const saveDisabled = loading || reloading || saving || !hasVmXmlContent;
  const reloadDisabled = loading || reloading || saving;

  const handleReload = async () => {
    await loadXml({
      machineName: normalizedMachineName || undefined,
      isReload: true,
    });
  };

  const handleReset = () => {
    setMachineName(initialMachineName);
    setVmXmlText(initialVmXmlText);
    setError(null);
  };

  const handleSubmit = async () => {
    if (saveDisabled) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        machineName: normalizedMachineName,
        vmXml: vmXmlText,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error updating VM XML.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <VStack className="gap-2">
        <HStack className="items-center justify-between flex-wrap gap-2">
          <Text className="flex-1 min-w-0 text-typography-700 dark:text-[#8A94A8]">
            Edit the domain XML for <Text className="font-semibold">{vm.name}</Text>.
          </Text>
          <Badge
            className={`px-2 py-1 rounded-full ${isDirty
              ? "bg-amber-50 border border-amber-200"
              : "bg-background-50 border border-outline-200 dark:border-[#2A3B52]"
              }`}
          >
            <BadgeText className={`text-xs ${isDirty ? "text-amber-700" : "text-typography-600 dark:text-[#8A94A8]"}`}>
              {isDirty ? "Unsaved changes" : "Synced"}
            </BadgeText>
          </Badge>
        </HStack>
        <Text className="text-xs text-typography-500 dark:text-[#8A94A8]">
          Use <Text className="font-mono">machine_name</Text> only if you want to target a specific slave. If empty, the API resolves it automatically.
        </Text>
      </VStack>

      <HStack className="gap-2 items-end flex-wrap">
        <FormControl className="flex-1 w-full web:w-auto min-w-0 web:min-w-[220px]">
          <FormControlLabel>
            <FormControlLabelText className="text-sm font-semibold text-typography-800 dark:text-[#E8EBF0]">
              Machine name (optional)
            </FormControlLabelText>
          </FormControlLabel>
          <Input variant="outline" className="rounded-md border-outline-200 dark:border-[#2A3B52] bg-background-0 dark:bg-[#0E1524]">
            <InputField
              value={machineName}
              onChangeText={setMachineName}
              placeholder={vm.machineName || "slave-01"}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </Input>
        </FormControl>

        <Button
          variant="outline"
          className="rounded-md px-4 py-2 h-auto min-h-[42px] border-outline-200 dark:border-[#2A3B52]"
          onPress={() => {
            void handleReload();
          }}
          disabled={reloadDisabled}
        >
          {reloading ? <ButtonSpinner className="mr-2" /> : <ButtonIcon as={RefreshCw} className="mr-2" />}
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0] text-xs web:text-sm text-center">
            {reloading ? "Reloading..." : "Reload XML"}
          </ButtonText>
        </Button>

        {isDirty ? (
          <Button
            variant="outline"
            className="rounded-md px-4 py-2 h-auto min-h-[42px] border-outline-200 dark:border-[#2A3B52]"
            onPress={handleReset}
            disabled={loading || reloading || saving}
          >
            <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Reset</ButtonText>
          </Button>
        ) : null}
      </HStack>

      <HStack className="items-center justify-between flex-wrap gap-2">
        <Text className="flex-1 min-w-0 text-xs text-typography-500 dark:text-[#8A94A8]">
          {hasLoaded && normalizedInitialMachineName
            ? `Loaded from ${normalizedInitialMachineName}`
            : loading
              ? "Loading XML..."
              : "VM XML"}
        </Text>
        <Text className="text-xs text-typography-500 dark:text-[#8A94A8] font-mono shrink-0">
          {lineCount} lines · {charCount} chars
        </Text>
      </HStack>

      <Textarea
        size="md"
        className="rounded-xl min-h-[360px] overflow-hidden border-outline-200 dark:border-[#2A3B52] bg-background-50 dark:bg-[#0E1524]"
        isDisabled={loading || saving}
      >
        <TextareaInput
          value={vmXmlText}
          onChangeText={setVmXmlText}
          placeholder={loading ? "Loading VM XML..." : "<domain>...</domain>"}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          multiline
          numberOfLines={18}
          scrollEnabled
          style={Platform.OS === "web" ? ({ whiteSpace: "pre-wrap", overflowWrap: "anywhere" } as any) : undefined}
          className="w-full min-w-0 flex-1 font-mono text-xs web:text-sm text-typography-900 dark:text-[#E8EBF0]"
        />
      </Textarea>

      {error ? (
        <HStack className="items-start gap-2 rounded-lg border border-error-300 dark:border-error-700 bg-error-50 dark:bg-error-900/20 px-3 py-2">
          <AlertCircle size={16} className="text-error-600 dark:text-error-400 mt-0.5" />
          <Text className="text-sm text-error-700 dark:text-error-200 flex-1">{error}</Text>
        </HStack>
      ) : null}

      <HStack className="justify-end gap-2 mt-1">
        <Button
          variant="outline"
          className="rounded-md px-4 py-2 border-outline-200 dark:border-[#2A3B52]"
          onPress={onCancel}
          disabled={saving}
        >
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
        </Button>
        <Button
          className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
          onPress={() => {
            void handleSubmit();
          }}
          disabled={saveDisabled}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>
            {saving ? "Saving..." : "Save VM XML"}
          </ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}

function UpdateCpuXmlForm({
  vm,
  slaveOptions,
  onCancel,
  onUpdate,
  primaryButtonClass,
  primaryButtonTextClass,
}: {
  vm: VM;
  slaveOptions: Slave[];
  onCancel: () => void;
  onUpdate: (payload: { machineName: string; cpuXml: string }) => Promise<void>;
  primaryButtonClass: string;
  primaryButtonTextClass: string;
}) {
  const [machineName, setMachineName] = React.useState(vm.machineName);
  const [cpuXml, setCpuXml] = React.useState("");
  const [selectedSlaves, setSelectedSlaves] = React.useState<string[]>([]);
  const [currentSlaveSelect, setCurrentSlaveSelect] = React.useState("");
  const [loadingCpu, setLoadingCpu] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const availableSlaves = slaveOptions
    .map((s) => s.MachineName)
    .filter((s) => !selectedSlaves.includes(s));

  const handleFetchMutual = async () => {
    if (selectedSlaves.length === 0) {
      setError("Select at least one slave to calculate the CPU XML.");
      return;
    }
    setError(null);
    setLoadingCpu(true);
    try {
      const xml = await getCpuDisableFeatures(selectedSlaves);
      setCpuXml(xml);
    } catch (err) {
      setError("Error fetching mutual CPUs. Try again.");
    } finally {
      setLoadingCpu(false);
    }
  };

  const handleSubmit = async () => {
    const normalizedMachine = machineName.trim();
    const normalizedXml = cpuXml.trim();
    if (!normalizedMachine) {
      setError("Machine name is required.");
      return;
    }
    if (!normalizedXml) {
      setError("CPU XML is required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onUpdate({ machineName: normalizedMachine, cpuXml: normalizedXml });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error updating CPU XML.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack className="gap-4">
      <Text className="text-typography-700 dark:text-[#8A94A8]">
        Update CPU XML for VM <Text className="font-semibold">{vm.name}</Text>.
      </Text>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Machine name
          </FormControlLabelText>
        </FormControlLabel>
        <Input variant="outline" className="rounded-md">
          <InputField
            value={machineName}
            onChangeText={setMachineName}
            placeholder="machine_name"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Input>
      </FormControl>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            Slaves for Mutual CPUs (optional)
          </FormControlLabelText>
        </FormControlLabel>
        {selectedSlaves.length > 0 ? (
          <HStack className="flex-wrap gap-2 mb-2">
            {selectedSlaves.map((slave) => (
              <Badge
                key={slave}
                className="bg-background-50 border border-outline-200 px-3 rounded-full"
              >
                <HStack className="items-center gap-2">
                  <BadgeText className="text-xs text-typography-800">{slave}</BadgeText>
                  <Button
                    size="xs"
                    variant="link"
                    onPress={() =>
                      setSelectedSlaves((prev) => prev.filter((item) => item !== slave))
                    }
                    className="px-0 min-h-0"
                  >
                    <ButtonText className="text-xs text-typography-700">Remove</ButtonText>
                  </Button>
                </HStack>
              </Badge>
            ))}
          </HStack>
        ) : null}
        <Select
          selectedValue={currentSlaveSelect}
          onValueChange={(value) => {
            if (
              value &&
              !selectedSlaves.includes(value) &&
              slaveOptions.find((s) => s.MachineName === value)
            ) {
              setSelectedSlaves((prev) => [...prev, value]);
              setCurrentSlaveSelect("");
            }
          }}
          isDisabled={availableSlaves.length === 0}
        >
          <SelectTrigger>
            <SelectInput
              placeholder={
                availableSlaves.length === 0
                  ? "No other slaves available"
                  : "Add slave"
              }
            />
            <SelectIcon />
          </SelectTrigger>
          <SelectPortal>
            <SelectBackdrop />
            <SelectContent>
              <SelectDragIndicatorWrapper>
                <SelectDragIndicator />
              </SelectDragIndicatorWrapper>
              {availableSlaves.length === 0 ? (
                <SelectItem label="No options" value="" isDisabled />
              ) : (
                availableSlaves.map((s) => (
                  <SelectItem key={s} label={s} value={s} />
                ))
              )}
            </SelectContent>
          </SelectPortal>
        </Select>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            Select multiple slaves to calculate the common XML before sending.
          </FormControlHelperText>
        </FormControlHelper>
        <Button
          variant="outline"
          onPress={handleFetchMutual}
          isDisabled={selectedSlaves.length === 0 || loadingCpu}
          className="mt-2 rounded-md"
        >
          {loadingCpu ? <ButtonSpinner className="mr-2" /> : <ButtonIcon as={Cpu} className="mr-2" />}
          <ButtonText>
            {loadingCpu ? "Fetching CPUs..." : "Get Mutual CPUs"}
          </ButtonText>
        </Button>
      </FormControl>

      <FormControl>
        <FormControlLabel>
          <FormControlLabelText className="text-sm font-semibold text-typography-800">
            CPU XML
          </FormControlLabelText>
        </FormControlLabel>
        <Input variant="outline" className="rounded-md h-40">
          <InputField
            value={cpuXml}
            onChangeText={setCpuXml}
            multiline
            textAlignVertical="top"
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="<cpu>...</cpu>"
          />
        </Input>
        <FormControlHelper>
          <FormControlHelperText className="text-xs text-typography-500">
            Paste or edit the XML. It will be sent directly to the backend.
          </FormControlHelperText>
        </FormControlHelper>
      </FormControl>

      {error ? <Text className="text-sm text-error-600 dark:text-error-400">{error}</Text> : null}

      <HStack className="justify-end gap-2 mt-2">
        <Button
          variant="outline"
          className="rounded-md px-4 py-2"
          onPress={onCancel}
          disabled={saving}
        >
          <ButtonText className="text-typography-900 dark:text-[#E8EBF0]">Cancel</ButtonText>
        </Button>
        <Button
          className={`rounded-md px-4 py-2 ${primaryButtonClass}`}
          onPress={handleSubmit}
          disabled={saving}
        >
          {saving ? <ButtonSpinner className="mr-2" /> : null}
          <ButtonText className={`${primaryButtonTextClass}`}>Update</ButtonText>
        </Button>
      </HStack>
    </VStack>
  );
}
