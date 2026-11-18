import { definePlugin, type TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";

// 改为 v2 并保存即可测试重载，无需改 version。
export const DEMO_LABEL = "v1";
// 改为 true 测试激活失败回退，结束后恢复 false。
export const FAIL_ACTIVATION = false;

export function activate({ host, pluginId, signal }: TrustedJsActivationContextV0) {
  if (FAIL_ACTIVATION) throw new Error("热重载示例：主动触发激活失败");
  const instance = `${DEMO_LABEL}/${Date.now()}`;
  let localClicks = 0;
  let pending: ReturnType<typeof setTimeout> | undefined;
  let counting = false;
  const log = (message: string) => console.info(`[hot-reload-demo ${instance}] ${message}`);
  const notify = (message: string) => host.ui.notify({ level: "info", message });
  const command = (name: string, title: string, handler: () => void | Promise<void>) => {
    const id = `${pluginId}.${name}`;
    host.commands.register({ id, title: `[热重载 ${DEMO_LABEL}] ${title}`, handler });
    host.menus.register({ command: id, menu: "menu.tool" });
  };

  command("status", "查看实例与文档", () => {
    const document = host.document.readSnapshot();
    notify(`当前 ${instance}；闭包计数 ${localClicks}；文档 revision ${document.revision}；歌词 ${document.lines.length} 行`);
  });
  command("count", "计数 +1（KV 保留）", async () => {
    if (counting || signal.aborted) return;
    counting = true;
    try {
      const saved = await host.storage.kv.get("clicks");
      if (signal.aborted) return;
      const next = (typeof saved === "number" ? saved : 0) + 1;
      await host.storage.kv.set("clicks", next);
      if (!signal.aborted) notify(`${DEMO_LABEL}：闭包计数 ${++localClicks}；KV 累计 ${next}`);
    } finally { counting = false; }
  });
  command("delayed", "5 秒后通知（重载应取消）", () => {
    clearTimeout(pending);
    pending = setTimeout(() => {
      if (!signal.aborted) notify(`${instance}：延迟任务完成`);
    }, 5000);
    notify("已安排 5 秒后的通知；现在重载，可检查旧任务是否被取消。");
  });

  const subscription = host.document.onChanged((event) => log(`document.changed revision=${event.revision}`));
  const onAbort = () => {
    clearTimeout(pending);
    log("abort（先于 cleanup）");
  };
  signal.addEventListener("abort", onAbort, { once: true });
  log("activate");
  notify(`热重载示例 ${DEMO_LABEL} 已激活，请打开“工具”菜单。`);
  return () => {
    clearTimeout(pending);
    signal.removeEventListener("abort", onAbort);
    subscription.dispose();
    log("cleanup");
    // commands / menus 由宿主 scope 统一回收。
  };
}

export default definePlugin({
  id: "example.hot-reload-demo",
  name: "热重载测试插件",
  version: "0.1.1",
  description: "手工检查热重载、KV 保留、旧任务取消及失败回退。",
  capabilities: ["ui.notify"],
  activate,
});
