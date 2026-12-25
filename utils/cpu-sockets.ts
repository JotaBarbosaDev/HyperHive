import type { CoreIsolationStatus } from "@/services/core-isolation";
import type { CpuSocket } from "@/types/cpu-pinning";

// ----- Core isolation limits -----

export type SelectedBySocket = Record<number, number[]>;

export type SocketLimit = { cores: number[]; reserved: number[]; max: number };

/** total is null when the host agent is too old to report a machine limit. */
export type IsolationLimits = { total: number | null; sockets: Record<number, SocketLimit> };

export function isolationLimits(sockets: CpuSocket[], status?: CoreIsolationStatus | null): IsolationLimits {
  const limits: IsolationLimits = { total: status?.maxIsolatableCoresTotal || null, sockets: {} };
  sockets.forEach((socket) => {
    const reported = status?.sockets?.find((item) => item.socketId === socket.socketId);
    limits.sockets[socket.socketId] = {
      cores: socket.cores.map((core) => core.coreIndex),
      reserved: reported?.reservedCoreIndices ?? [],
      max: reported?.maxIsolatableCores ?? Math.floor(socket.cores.length / 2),
    };
  });
  return limits;
}

export const countSelected = (selected: SelectedBySocket) =>
  Object.values(selected).reduce((sum, cores) => sum + cores.length, 0);

const cores = (count: number) => `${count} core${count === 1 ? "" : "s"}`;

/** Why one more core cannot be selected on this socket, or null when it can. */
export function addCoreBlocked(limits: IsolationLimits, selected: SelectedBySocket, socketId: number): string | null {
  const { max } = limits.sockets[socketId];
  if ((selected[socketId] ?? []).length >= max) return `Socket ${socketId} allows up to ${cores(max)}.`;
  if (limits.total !== null && countSelected(selected) >= limits.total) {
    return `This machine allows up to ${cores(limits.total)} in total.`;
  }
  return null;
}

/** The most cores this socket can take beside the other sockets' selection, from the highest index down. */
export function fillSocket(limits: IsolationLimits, selected: SelectedBySocket, socketId: number): number[] {
  const socket = limits.sockets[socketId];
  const others = countSelected(selected) - (selected[socketId] ?? []).length;
  const count = Math.max(0, Math.min(socket.max, (limits.total ?? Infinity) - others));
  return socket.cores
    .filter((core) => !socket.reserved.includes(core))
    .sort((a, b) => b - a)
    .slice(0, count)
    .sort((a, b) => a - b);
}

export function socketSelectionError(limits: IsolationLimits, selected: SelectedBySocket, socketId: number): string | null {
  const { max, reserved } = limits.sockets[socketId];
  const current = selected[socketId] ?? [];
  const kept = current.filter((core) => reserved.includes(core));
  if (kept.length) return `Socket ${socketId}: core ${kept.join(", ")} must stay with the host. Deselect it to save.`;
  if (current.length > max) {
    return `Socket ${socketId}: ${current.length} selected, ${max} allowed. Deselect ${current.length - max} to save.`;
  }
  return null;
}

export function machineSelectionError(limits: IsolationLimits, selected: SelectedBySocket): string | null {
  const count = countSelected(selected);
  if (limits.total === null || count <= limits.total) return null;
  return `${count} cores selected, ${limits.total} allowed on this machine. Deselect ${count - limits.total} to save.`;
}

// ----- Socket dedication -----

/** What a VM would get from a socket, and why it cannot have it now (null when it can). */
export function socketOffer(socket: CpuSocket, vmName: string) {
  const isolated = new Set(socket.isolatedCoreIndices ?? []);
  const offered = socket.cores.filter((core) => isolated.has(core.coreIndex));
  const otherVms = (socket.pinnedVms ?? []).filter((name) => name !== vmName);
  const nodes = socket.numaNodes ?? [];
  let blockedReason = socket.dedicateBlockedReason || null;
  if (!blockedReason && !offered.length) blockedReason = "This socket has no isolated cores.";
  if (!blockedReason && otherVms.length) blockedReason = `Remove the pinning of ${otherVms.join(", ")} first.`;
  return {
    cores: offered.length,
    // siblings lists every thread of the core, itself included.
    threads: offered.reduce((sum, core) => sum + Math.max(1, core.siblings?.length ?? 0), 0),
    otherVms,
    memory: nodes.length
      ? {
          totalMb: nodes.reduce((sum, node) => sum + node.totalMemoryMb, 0),
          availableMb: nodes.reduce((sum, node) => sum + node.availableMemoryMb, 0),
        }
      : null,
    blockedReason,
  };
}
