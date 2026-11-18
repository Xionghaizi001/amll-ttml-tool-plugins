import type { TrustedJsNotificationV0 } from "@amll-ttml-tool/plugin-sdk-js";

export type NotificationMode = "toast" | "center";
export type NotificationEntry = TrustedJsNotificationV0 & {
	id: number;
	createdAt: number;
	read: boolean;
};

/** Session history adapted from amll-ttml-tool-test's notifications atoms. */
export function createNotificationModel(initialMode: unknown, mutedSources: unknown = []) {
	let snapshot = {
		mode: initialMode === "center" ? "center" as NotificationMode : "toast" as NotificationMode,
		open: false,
		items: [] as NotificationEntry[],
		mutedSources: Array.isArray(mutedSources) ? mutedSources.filter((id): id is string => typeof id === "string") : [],
	};
	let sequence = 0;
	const listeners = new Set<() => void>();
	const update = (patch: Partial<typeof snapshot>) => {
		snapshot = { ...snapshot, ...patch };
		for (const listener of listeners) listener();
	};
	return {
		getSnapshot: () => snapshot,
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => { listeners.delete(listener); };
		},
		receive: (notice: TrustedJsNotificationV0) => {
			if (snapshot.mutedSources.includes(notice.source ?? "$app")) return true;
			const entry = { ...notice, id: ++sequence, createdAt: Date.now(), read: snapshot.open };
			update({ items: [entry, ...snapshot.items].slice(0, 100) });
			return snapshot.mode === "center";
		},
		setMode: (mode: NotificationMode) => update({ mode, open: false }),
		setMutedSources: (mutedSources: string[]) => update({
			mutedSources,
			items: snapshot.items.filter((item) => !mutedSources.includes(item.source ?? "$app")),
		}),
		setOpen: (open: boolean) => update({
			open,
			items: open ? snapshot.items.map((item) => ({ ...item, read: true })) : snapshot.items,
		}),
		remove: (id: number) => update({ items: snapshot.items.filter((item) => item.id !== id) }),
		clear: () => update({ items: [] }),
	};
}
export type NotificationModel = ReturnType<typeof createNotificationModel>;
