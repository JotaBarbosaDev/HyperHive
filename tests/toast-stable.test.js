import React, { act } from "react";
import { createRoot } from "react-dom/client";

import { useToast } from "../components/ui/toast";

const mockShow = jest.fn();
// Like the library: a new object whenever the toast list changes.
jest.mock("@gluestack-ui/core/toast/creator", () => ({ createToastHook: () => () => ({ show: mockShow }) }));
jest.mock("@gluestack-ui/utils/nativewind-utils", () => ({ tva: () => () => "", withStyleContext: (c) => c, useStyleContext: () => ({}) }));
jest.mock("nativewind", () => ({ cssInterop: jest.fn() }));
jest.mock("@legendapp/motion", () => ({ Motion: { View: "div" }, AnimatePresence: "div" }));

global.IS_REACT_ACT_ENVIRONMENT = true;

test("useToast keeps its identity, so effects that depend on it do not loop", async () => {
  const seen = new Set();
  function Screen() {
    seen.add(useToast());
    return null;
  }
  const root = createRoot(document.createElement("div"));
  await act(async () => root.render(<Screen key="a" n={1} />));
  await act(async () => root.render(<Screen key="a" n={2} />));
  expect(seen.size).toBe(1);
  const options = { render: () => null };
  [...seen][0].show(options);
  expect(mockShow).toHaveBeenCalledWith(options);
  await act(async () => root.unmount());
});
