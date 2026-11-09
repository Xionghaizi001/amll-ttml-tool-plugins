export const css =
	'.lrclib-dialogContent {\n\tmax-width: 800px;\n\theight: 600px;\n\tdisplay: flex;\n\tflex-direction: column;\n}\n\n.lrclib-searchBar {\n\tflex: 1;\n}\n\n.lrclib-scrollArea {\n\tflex: 1;\n\tpadding-right: 24px;\n}\n\n.lrclib-resultList {\n\tpadding: var(--space-1);\n}\n\n.lrclib-resultCard {\n\tcursor: pointer;\n\ttransition:\n\t\tbackground-color 0.15s ease,\n\t\ttransform 0.1s ease,\n\t\tborder-color 0.15s ease,\n\t\tbox-shadow 0.15s ease;\n\tborder: 1px solid var(--gray-alpha-4);\n}\n\n.lrclib-resultCard:hover {\n\tbackground-color: var(--gray-3);\n\ttransform: translateY(-2px);\n\tborder-color: var(--gray-8);\n\tbox-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);\n}\n\n.lrclib-resultCard:active {\n\ttransform: translateY(0);\n\tbackground-color: var(--gray-4);\n\tbox-shadow: none;\n}\n\n.lrclib-skeletonTitleBox {\n\twidth: 50%;\n}\n\n.lrclib-skeletonArtistBox {\n\twidth: 35%;\n}\n\n.lrclib-smallIcon {\n\twidth: 14px;\n\theight: 14px;\n}\n\n.lrclib-badgeIcon {\n\twidth: 12px;\n\theight: 12px;\n\tmargin-right: 4px;\n}\n\n.lrclib-emptyState {\n\theight: 200px;\n\tcolor: var(--gray-8);\n\tdisplay: flex;\n\tjustify-content: center;\n\talign-items: center;\n\tflex-direction: column;\n}\n\n.lrclib-emptyStateIcon {\n\twidth: 48px;\n\theight: 48px;\n\tmargin-bottom: var(--space-3);\n\topacity: 0.5;\n}\n\n.lrclib-previewEmptyState {\n\theight: 400px;\n\tdisplay: flex;\n\tflex-direction: column;\n\talign-items: center;\n\tjustify-content: center;\n\tcolor: var(--gray-8);\n}\n\n.lrclib-previewDialogContent {\n\tmax-width: 600px;\n}\n\n.lrclib-previewContainer {\n\tbackground-color: var(--gray-2);\n\tborder-radius: var(--radius-3);\n\tpadding: var(--space-2);\n}\n\n.lrclib-previewTextArea {\n\theight: 400px;\n\tfont-family: var(--code-font-family);\n\twhite-space: pre-wrap;\n}\n\n.rt-DialogContent:has(> [data-amll-plugin-scope="builtin.lrclib"]) {max-width:800px;}\n';
export const styles = {
	badgeIcon: "lrclib-badgeIcon",
	scrollArea: "lrclib-scrollArea",
	resultList: "lrclib-resultList",
	skeletonTitleBox: "lrclib-skeletonTitleBox",
	smallIcon: "lrclib-smallIcon",
	previewContainer: "lrclib-previewContainer",
	emptyState: "lrclib-emptyState",
	previewDialogContent: "lrclib-previewDialogContent",
	dialogContent: "lrclib-dialogContent",
	emptyStateIcon: "lrclib-emptyStateIcon",
	previewTextArea: "lrclib-previewTextArea",
	previewEmptyState: "lrclib-previewEmptyState",
	resultCard: "lrclib-resultCard",
	skeletonArtistBox: "lrclib-skeletonArtistBox",
	searchBar: "lrclib-searchBar",
};
