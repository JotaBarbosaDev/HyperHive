/** @jest-environment jsdom */
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useUpdates } from "../hooks/useUpdates";

const mockPending = {};
jest.mock("@/services/hyperhive", () => ({
  getMachineUpdates: (name) => new Promise((resolve) => { mockPending[name] = resolve; }),
}));

test("a slow answer for the previous machine does not replace the selected one", async () => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  let state;
  function Harness({ machineName }) { state = useUpdates({ machineName, token: "t" }); return null; }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Harness machineName="a" />));
  const staleRefresh = state.refresh;
  await act(async () => root.render(<Harness machineName="b" />));
  await act(async () => { mockPending.b(["pkg-b"]); });
  await act(async () => { mockPending.a(["pkg-a"]); });
  await act(async () => { void staleRefresh(); });
  expect(state.updates.machineName).toBe("b");
  expect(state.updates.items.map((item) => item.name)).toEqual(["pkg-b"]);
  expect(state.isLoading).toBe(false);
  await act(async () => root.unmount());
});
