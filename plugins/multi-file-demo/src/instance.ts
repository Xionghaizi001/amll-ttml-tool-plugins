import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";

export function createInstance(label: string, host: TrustedJsHostV0) {
	const id = `${label}/${Date.now()}`;
	let localClicks = 0;
	let pending: ReturnType<typeof setTimeout> | undefined;
	let counting = false;

	const notify = (message: string) =>
		host.ui.notify({ level: "info", message });
	const clearPending = () => {
		if (pending !== undefined) clearTimeout(pending);
		pending = undefined;
	};

	return {
		id,
		get localClicks() {
			return localClicks;
		},
		notify,
		async count(signal: AbortSignal) {
			if (counting || signal.aborted) return;
			counting = true;
			try {
				const saved = await host.storage.kv.get("clicks");
				if (signal.aborted) return;
				const next = (typeof saved === "number" ? saved : 0) + 1;
				await host.storage.kv.set("clicks", next);
				if (!signal.aborted)
					notify(`${label}：闭包计数 ${++localClicks}；KV 累计 ${next}`);
			} finally {
				counting = false;
			}
		},
		scheduleDelayed(signal: AbortSignal) {
			clearPending();
			pending = setTimeout(() => {
				if (!signal.aborted) notify(`${id}：延迟任务完成`);
			}, 5000);
			notify("已安排 5 秒后的通知；现在修改任意源码，可检查旧任务是否被取消。");
		},
		dispose() {
			clearPending();
		},
	};
}
