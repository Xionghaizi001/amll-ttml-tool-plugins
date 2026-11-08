export const styles = {
	outlineContainer: "amll-outline-outlineContainer",
	itemWrapper: "amll-outline-itemWrapper",
	outlineItem: "amll-outline-outlineItem",
	dropIndicator: "amll-outline-dropIndicator",
	isDraggingGlobal: "amll-outline-isDraggingGlobal",
	emptyText: "amll-outline-emptyText",
	lineNumber: "amll-outline-lineNumber",
	textContent: "amll-outline-textContent",
	isDuet: "amll-outline-isDuet",
	primaryText: "amll-outline-primaryText",
	isBG: "amll-outline-isBG",
};
export const css =
	'.amll-outline-outlineContainer {\n\tdisplay: flex;\n\tflex-direction: column;\n\theight: 100%;\n\toverflow-y: auto;\n\tpadding: var(--space-2);\n\tgap: 2px;\n\tposition: relative;\n}\n\n.amll-outline-itemWrapper {\n\tposition: relative;\n\tborder-radius: var(--radius-2);\n}\n\n.amll-outline-outlineItem {\n\tdisplay: flex;\n\tflex-direction: row;\n\talign-items: center;\n\tpadding: var(--space-2) var(--space-3);\n\tborder-radius: var(--radius-2);\n\tuser-select: none;\n\tbackground: transparent;\n\tborder: 1px solid transparent;\n\ttransition:\n\t\tbackground-color 0.1s,\n\t\tborder-color 0.1s,\n\t\topacity 0.2s,\n\t\ttransform 0.2s;\n\tgap: var(--space-3);\n\ttouch-action: none;\n}\n\n.amll-outline-outlineItem[data-is-dragged="true"] {\n\topacity: 0.4;\n\ttransform: scale(0.95);\n}\n\n.amll-outline-outlineItem:hover {\n\tbackground: var(--gray-a3);\n}\n\n.amll-outline-outlineItem[data-selected="true"] {\n\tbackground: var(--accent-a3);\n\tborder-color: var(--accent-a5);\n}\n\n.amll-outline-dropIndicator {\n\tposition: absolute;\n\tleft: 0;\n\tright: 0;\n\theight: 2px;\n\tbackground-color: var(--accent-9);\n\tborder-radius: 2px;\n\tz-index: 10;\n\tpointer-events: none;\n\n\tdisplay: var(--drop-indicator-display, none);\n\ttransform: translateY(var(--drop-indicator-y, 0px));\n\n\twill-change: transform;\n}\n\n\n\n.amll-outline-isDraggingGlobal {\n\tcursor: grabbing;\n}\n.amll-outline-isDraggingGlobal * {\n\tcursor: grabbing;\n}\n.amll-outline-isDraggingGlobal .amll-outline-outlineItem {\n\tpointer-events: none;\n}\n\n.amll-outline-emptyText {\n\tcolor: var(--gray-7);\n\tfont-style: italic;\n}\n\n.amll-outline-lineNumber {\n\tflex: 0 0 15px;\n\tfont-size: 11px;\n\tcolor: var(--gray-8);\n\ttext-align: left;\n\tmargin-top: 0;\n\tfont-variant-numeric: tabular-nums;\n}\n.amll-outline-textContent {\n\tflex: 1 1 auto;\n\tdisplay: flex;\n\tflex-direction: column;\n\tmin-width: 0;\n}\n.amll-outline-isDuet {\n\ttext-align: right;\n}\n.amll-outline-primaryText {\n\tfont-size: 13px;\n\tcolor: var(--gray-12);\n\tline-height: 1.5;\n\twhite-space: pre-wrap;\n\tword-break: break-word;\n\ttransition: color 0.2s;\n}\n\n.amll-outline-isBG .amll-outline-primaryText {\n\tcolor: var(--gray-9);\n}\n';
