import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { createInstance } from "./instance";

export function registerDemoCommands(
	{ host, pluginId, signal }: TrustedJsActivationContextV0,
	label: string
) {
	const instance = createInstance(label, host);
	const log = (message: string) =>
		console.info(`[multi-file-demo ${instance.id}] ${message}`);
	const register = (name: string, title: string, handler: () => unknown) => {
		const id = `${pluginId}.${name}`;
		host.commands.register({
			id,
			title: `[多文件热重载 ${label}] ${title}`,
			handler,
		});
		host.menus.register({ command: id, menu: "menu.tool" });
	};

	register("status", "查看实例与文档", () => {
		const document = host.document.readSnapshot();
		instance.notify(
			`当前 ${instance.id}；闭包计数 ${instance.localClicks}；文档 revision ${document.revision}；歌词 ${document.lines.length} 行`
		);
	});
	register("count", "计数 +1（KV 保留）", () => instance.count(signal));
	register("delayed", "5 秒后通知（重载应取消）", () =>
		instance.scheduleDelayed(signal)
	);

	const subscription = host.document.onChanged((event) =>
		log(`document.changed revision=${event.revision}`)
	);
	log("activate");
	instance.notify(`多文件示例 ${label} 已激活，请打开“工具”菜单。`);
	return () => {
		instance.dispose();
		subscription.dispose();
		log("cleanup");
	};
}
