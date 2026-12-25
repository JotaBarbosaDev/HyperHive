// ----- CPU Topology (GET /virsh/cputopology/:machine_name) -----

export type CpuCore = {
  coreIndex: number;
  physicalId: number;
  siblings: number[];
};

export type NumaNode = {
  nodeId: number;
  totalMemoryMb: number;
  availableMemoryMb: number;
};

// Optional fields are missing or empty on older servers.
export type CpuSocket = {
  socketId: number;
  cores: CpuCore[];
  numaNodes?: NumaNode[];
  isolatedCoreIndices?: number[];
  pinnedVms?: string[];
  dedicateBlockedReason?: string;
};

export type CpuTopology = {
  sockets: CpuSocket[];
  /** "available", "off" or "not_needed"; empty on older servers. */
  numaStatus?: string;
};

// ----- CPU Pinning (GET /virsh/cpupinning/:vm_name) -----

export type CpuPin = {
  vcpu: number;
  cpuset: string;
  isHt: boolean;
};

export type CpuPinningInfo = {
  hasPinning: boolean;
  pins: CpuPin[];
  rangeStart: number;
  rangeEnd: number;
  hyperThreading: boolean;
  socketId: number;
  socketDedicated?: boolean;
  memoryNodeset?: string;
};

// ----- CPU Pinning Save (POST /virsh/cpupinning/:vm_name) -----

export type CpuPinningPayload = {
  range_start: number;
  range_end: number;
  hyper_threading: boolean;
  SocketID: number;
};
