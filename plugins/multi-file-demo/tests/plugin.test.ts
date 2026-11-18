import { it, expect, vi } from "vitest";
import { runHostContractTests } from "@amll-ttml-tool/plugin-api/testing";
import { MockTrustedJsHost, createTrustedJsHostUnderTest } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { activate } from "../src/plugin";

const pluginId = "example.multi-file-hot-reload-demo";
const create = () => new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId, document: {
  revision: 0, metadata: [], lines: [{ id: "l1", words: [], translation: "", romanization: "", isBackground: false, isDuet: false, startTime: 0, endTime: 100, ignoreSync: false }],
} });
runHostContractTests(() => {
  const host = create();
  return createTrustedJsHostUnderTest(host, { undo: () => host.undo() });
});

it("loads commands from modules and preserves KV across activation", async () => {
  const host = create();
  const controller = new AbortController();
  const cleanup = activate({ host, pluginId, signal: controller.signal });
  await host.executeCommand(`${pluginId}.count`);
  expect(await host.storage.kv.get("clicks")).toBe(1);
  controller.abort();
  cleanup?.();
  host.dispose();
});

it("cleans a delayed task owned by a module", async () => {
  vi.useFakeTimers();
  const host = create();
  const controller = new AbortController();
  const cleanup = activate({ host, pluginId, signal: controller.signal });
  try {
    await host.executeCommand(`${pluginId}.delayed`);
    const notifications = host.notifications.length;
		expect(notifications).toBeGreaterThan(0);
    controller.abort();
    cleanup?.();
    await vi.advanceTimersByTimeAsync(6000);
    expect(host.notifications).toHaveLength(notifications);
  } finally {
    host.dispose();
    vi.useRealTimers();
  }
});
