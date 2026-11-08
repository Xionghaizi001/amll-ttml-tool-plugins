import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { useEffect, useRef, useState } from "react";
import { displayNumbers } from "./numbers";
import { css, styles } from "./styles";

export function OutlinePanel({ host }: { host: TrustedJsHostV0 }) {
	const [document, setDocument] = useState(() => host.document.readSnapshot());
	const [selection, setSelection] = useState(() => host.selection.get());
	const [, setLocale] = useState(0);
	useEffect(() => {
		const doc = host.document.onChanged(() =>
			setDocument(host.document.readSnapshot()),
		);
		const selected = host.selection.onChanged(setSelection);
		const locale = host.i18n.onLocaleChanged(() => setLocale((n) => n + 1));
		setDocument(host.document.readSnapshot());
		setSelection(host.selection.get());
		return () => {
			doc.dispose();
			selected.dispose();
			locale.dispose();
		};
	}, [host]);
	const containerRef = useRef<HTMLDivElement>(null);
	const { isDragging, isDraggingSource, onPointerDown } =
		host.editor.useLineList(containerRef);
	const { LineContextMenu } = host.editor;
	const numbers = displayNumbers(document.lines);
	const selected = new Set(selection.lineIds);
	return (
		<div
			ref={containerRef}
			className={
				styles.outlineContainer +
				(isDragging ? " " + styles.isDraggingGlobal : "")
			}
		>
			<style>{css}</style>
			<div className={styles.dropIndicator} />
			{document.lines.map((line, index) => {
				const text = line.words.map((word) => word.text).join("");
				return (
					<div
						key={line.id}
						className={styles.itemWrapper}
						data-line-id={line.id}
						data-absolute-index={index}
					>
						<LineContextMenu lineId={line.id}>
							<div
								className={styles.outlineItem}
								data-selected={selected.has(line.id)}
								data-is-dragged={isDraggingSource && selected.has(line.id)}
								onPointerDown={(event) => onPointerDown(event, line.id)}
								onDoubleClick={() => host.editor.revealLine(line.id)}
							>
								<div className={styles.lineNumber}>{numbers[index]}</div>
								<div
									className={[
										styles.textContent,
										line.isBackground ? styles.isBG : "",
										line.isDuet ? styles.isDuet : "",
									].join(" ")}
								>
									<div className={styles.primaryText}>
										{text.trim() ? (
											text
										) : (
											<span className={styles.emptyText}>
												{host.i18n.t("emptyLine")}
											</span>
										)}
									</div>
								</div>
							</div>
						</LineContextMenu>
					</div>
				);
			})}
		</div>
	);
}
