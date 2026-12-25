import { apiFetch, onApiResult } from "../services/api-client";

jest.mock("../config/apiConfig", () => ({ getApiBaseUrl: () => "https://hh.test/api" }));

test("an aborted request is not reported, whatever error the platform throws", async () => {
  const controller = new AbortController();
  controller.abort();
  global.fetch = jest.fn(async () => { throw new Error("fetch failed: The operation was aborted."); });
  const listener = jest.fn();
  const unsubscribe = onApiResult(listener);
  await expect(apiFetch("/x", { signal: controller.signal })).rejects.toThrow("aborted");
  expect(listener).not.toHaveBeenCalled();
  unsubscribe();
});
