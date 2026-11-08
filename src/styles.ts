export const styles = {
	rubyEditor: "amll-ruby-rubyEditor",
	rubyEditorCompact: "amll-ruby-rubyEditorCompact",
	autoSizeInput: "amll-ruby-autoSizeInput",
	autoSizeInputText: "amll-ruby-autoSizeInputText",
	autoSizeInputField: "amll-ruby-autoSizeInputField",
};
export const css = `.amll-ruby-rubyEditor {
	display: inline-flex;
	align-items: center;
	gap: var(--space-2);
}

.amll-ruby-rubyEditorCompact {
	gap: 0.25em;
}

.amll-ruby-autoSizeInput {
	position: relative;
	display: inline-block;
	min-width: 6ch;
}

.amll-ruby-autoSizeInputText {
	visibility: hidden;
	white-space: pre;
	font: inherit;
	line-height: inherit;
	padding: var(--space-1) var(--space-2);
}

.amll-ruby-autoSizeInputField {
	position: absolute;
	inset: 0;
	width: 100%;
	height: 100%;
}`;
