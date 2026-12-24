import type { TrustedJsNotificationV0 } from "@amll-ttml-tool/plugin-sdk-js";

export type NotificationMode = "toast" | "center";
export type NotificationEntry = TrustedJsNotificationV0 & {
	source: string;
	id: number;
	createdAt: number;
	read: boolean;
};

export const canDismiss = (notice: TrustedJsNotificationV0) =>
	!notice.persistent || (notice.clearOnComplete === true && notice.progress === 1);

export const needsCenter = (notice: TrustedJsNotificationV0) =>
	Boolean(notice.persistent || notice.progress !== undefined || notice.actions?.length);

/** Session history adapted from amll-ttml-tool-test's notifications atoms. */
export function createNotificationModel(initialMode: unknown, mutedSources: unknown = []) {
	let snapshot = {
		mode: initialMode === "center" ? "center" as NotificationMode : "toast" as NotificationMode,
		open: false,
		previewIds: [] as number[],
		items: [] as NotificationEntry[],
		mutedSources: Array.isArray(mutedSources) ? mutedSources.filter((id): id is string => typeof id === "string") : [],
	};
	let sequence = 0;
	const listeners = new Set<() => void>();
	const update = (patch: Partial<typeof snapshot>) => {
		snapshot = { ...snapshot, ...patch };
		if (snapshot.open || snapshot.mode !== "center") {
			snapshot.previewIds = [];
		} else if (patch.items && snapshot.previewIds.length) {
			const ids = new Set(patch.items.map((item) => item.id));
			snapshot.previewIds = snapshot.previewIds.filter((id) => ids.has(id));
		}
		if (snapshot.mode === "toast" && !snapshot.items.some(needsCenter)) {
			snapshot.open = false;
		}
		for (const listener of listeners) listener();
	};
	return {
		getSnapshot: () => snapshot,
		subscribe: (listener: () => void) => {
			listeners.add(listener);
			return () => { listeners.delete(listener); };
		},
		receive: ({ source = "$app", ...fields }: TrustedJsNotificationV0) => {
			if (snapshot.mutedSources.includes(source)) return true;
			const notice = {
				...fields,
				level: fields.progress !== undefined && fields.progress >= 1 ? "success" as const : fields.level,
				source,
			};
			const existing = notice.key === undefined
				? undefined
				: snapshot.items.find((item) => item.key === notice.key);
			const items = existing
				? snapshot.items.map((item) => item === existing
					? { ...notice, id: item.id, createdAt: item.createdAt, read: item.read }
					: item)
				: [{
					...notice,
					id: ++sequence,
					createdAt: Date.now(),
					read: snapshot.open && (snapshot.mode === "center" || needsCenter(notice)),
				}, ...snapshot.items];
			let ordinaryCount = 0;
			update({
				items: items.filter((item) => item.persistent || ++ordinaryCount <= 100),
				previewIds: existing ? snapshot.previewIds : [...snapshot.previewIds, sequence],
			});
			return snapshot.mode === "center" || needsCenter(notice);
		},
		finishPreview: (id: number) => {
			if (snapshot.previewIds[0] === id) update({ previewIds: snapshot.previewIds.slice(1) });
		},
		setMode: (mode: NotificationMode) => update({ mode, open: false }),
		setMutedSources: (mutedSources: string[]) => update({
			mutedSources,
			items: snapshot.items.filter((item) => !mutedSources.includes(item.source)),
		}),
		setOpen: (open: boolean) => update({
			open,
			items: open
				? snapshot.items.map((item) => snapshot.mode === "center" || needsCenter(item)
					? { ...item, read: true }
					: item)
				: snapshot.items,
		}),
		remove: (id: number) => update({
			items: snapshot.items.filter((item) => item.id !== id || !canDismiss(item)),
		}),
		clear: () => update({
			items: snapshot.items.filter((item) =>
				!canDismiss(item) || (snapshot.mode === "toast" && !needsCenter(item))),
		}),
	};
}
export type NotificationModel = ReturnType<typeof createNotificationModel>;
