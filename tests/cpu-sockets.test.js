import {
  addCoreBlocked, fillSocket, isolationLimits, machineSelectionError, socketOffer, socketSelectionError,
} from "../utils/cpu-sockets";

const socket = (socketId, extra = {}) => ({
  socketId,
  cores: [0, 1, 2, 3].map((i) => ({ coreIndex: i, physicalId: i, siblings: [i, i + 8] })),
  ...extra,
});
const sockets = [socket(0), socket(1)];
// 8 cores: 75% is 6 in total; socket 0 keeps core 0.
const status = {
  maxIsolatableCoresTotal: 6,
  sockets: [
    { socketId: 0, totalPhysicalCores: 4, maxIsolatableCores: 3, isolatedCoreIndices: [], reservedCoreIndices: [0] },
    { socketId: 1, totalPhysicalCores: 4, maxIsolatableCores: 4, isolatedCoreIndices: [], reservedCoreIndices: [] },
  ],
};
const limits = isolationLimits(sockets, status);

test("fill takes the highest cores within both limits and skips reserved cores", () => {
  expect(fillSocket(limits, {}, 0)).toEqual([1, 2, 3]);
  expect(fillSocket(limits, {}, 1)).toEqual([0, 1, 2, 3]);
  expect(fillSocket(limits, { 1: [0, 1, 2, 3] }, 0)).toEqual([2, 3]);
  expect(fillSocket(limits, { 0: [1], 1: [0, 1, 2, 3] }, 1)).toEqual([0, 1, 2, 3]);
});

test("adding a core stops at the socket and machine limits", () => {
  expect(addCoreBlocked(limits, { 0: [1, 2] }, 0)).toBeNull();
  expect(addCoreBlocked(limits, { 0: [1, 2, 3] }, 0)).toMatch(/Socket 0/);
  expect(addCoreBlocked(limits, { 0: [2, 3], 1: [0, 1, 2, 3] }, 0)).toMatch(/machine/);
});

test("a selection over the limits is explained", () => {
  expect(socketSelectionError(limits, { 0: [0, 1] }, 0)).toMatch(/core 0 must stay/);
  expect(machineSelectionError(limits, { 0: [1, 2, 3], 1: [0, 1, 2, 3] })).toMatch(/Deselect 1/);
  expect(machineSelectionError(limits, { 0: [2, 3], 1: [0, 1, 2, 3] })).toBeNull();
});

test("an older host agent keeps the per-socket limits only", () => {
  const old = isolationLimits(sockets, {
    maxIsolatableCoresTotal: 0,
    sockets: sockets.map(({ socketId }) => ({ socketId, totalPhysicalCores: 4, maxIsolatableCores: 2, isolatedCoreIndices: [] })),
  });
  expect(old.total).toBeNull();
  expect(fillSocket(old, { 0: [2, 3] }, 1)).toEqual([2, 3]);
  expect(machineSelectionError(old, { 0: [2, 3], 1: [2, 3] })).toBeNull();
  expect(socketSelectionError(old, { 0: [1, 2, 3] }, 0)).toMatch(/3 selected, 2 allowed/);
});

test("a socket offer ignores this VM's own pinning and reports blockers", () => {
  const base = { isolatedCoreIndices: [1, 2, 3], pinnedVms: ["mine"] };
  expect(socketOffer(socket(1, base), "mine")).toMatchObject({ cores: 3, threads: 6, otherVms: [], memory: null, blockedReason: null });
  expect(socketOffer(socket(1, { ...base, pinnedVms: ["mine", "db"] }), "mine").blockedReason).toMatch(/db/);
  expect(socketOffer(socket(1, { ...base, dedicateBlockedReason: "reboot pending" }), "mine").blockedReason).toBe("reboot pending");
  expect(socketOffer(socket(1), "mine").blockedReason).toMatch(/no isolated cores/);
});
