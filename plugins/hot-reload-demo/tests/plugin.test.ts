import { it, expect, vi } from "vitest";
import { runHostContractTests } from "@amll-ttml-tool/plugin-api/testing";
import { MockTrustedJsHost, createTrustedJsHostUnderTest } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { activate } from "../src/plugin";

const pluginId = "example.hot-reload-demo";
const create = () => new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId, document: {
  revision: 0, metadata: [], lines: [{ id: "l1", words: [], translation: "", romanization: "", isBackground: false, isDuet: false, startTime: 0, endTime: 100, ignoreSync: false }],
} });
runHostContractTests(() => {
  const host = create();
  return createTrustedJsHostUnderTest(host, { undo: () => host.undo() });
});
it("increments KV without editing the open document", async () => {
  const host = create();
  const controller = new AbortController();
  const cleanup = activate({ host, pluginId, signal: controller.signal });
  const before = host.document.readSnapshot();
  await host.executeCommand(`${pluginId}.count`);
  await host.executeCommand(`${pluginId}.count`);
  expect(await host.storage.kv.get("clicks")).toBe(2);
  expect(host.document.readSnapshot()).toEqual(before);
  controller.abort();
  cleanup();
  host.dispose();
});
it("cancels the old instance's delayed notification on unload", async () => {
  vi.useFakeTimers();
  const host = create();
  const controller = new AbortController();
  const cleanup = activate({ host, pluginId, signal: controller.signal });
  try {
    await host.executeCommand(`${pluginId}.delayed`);
    const count = host.notifications.length;
		expect(count).toBeGreaterThan(0);
    controller.abort();
    cleanup();
    await vi.advanceTimersByTimeAsync(6000);
    expect(host.notifications).toHaveLength(count);
  } finally {
    host.dispose();
    vi.useRealTimers();
  }
});
