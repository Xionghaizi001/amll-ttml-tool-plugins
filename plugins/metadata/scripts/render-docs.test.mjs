import { test } from "vitest";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { renderMarkdown } from "./render-docs.mjs";

test("renders semantic headings, inline code, tables and literal code safely", () => {
	const html = renderMarkdown('# Guide\r\n\r\nUse `read()` and <script>alert(1)</script>.\r\n\r\n| API | Type |\r\n| --- | --- |\r\n| `read()` | A<B> |\r\n\r\n```ts\r\nconst x = "<img onerror=1>";\r\n```');
	assert.match(html, /<h1>Guide<\/h1>/);
	assert.match(html, /<th scope="col">API<\/th>/);
	assert.match(html, /<td><code>read\(\)<\/code><\/td>/);
	assert.match(html, /&lt;script&gt;/);
	assert.match(html, /<pre><code>const x = &quot;&lt;img onerror=1&gt;&quot;;<\/code><\/pre>/);
	assert.doesNotMatch(html, /<script|<img/);
});

test("fails on broken fences and inconsistent tables", () => {
	assert.throws(() => renderMarkdown('```ts\nunfinished'), /Unclosed/);
	assert.throws(() => renderMarkdown('| A | B |\n| --- | --- |\n| one |'), /table row/);
});

test("bundled HTML is current and contains the guide's examples and API table", async () => {
	const md = await readFile(new URL('../docs/development-guide.md', import.meta.url), 'utf8');
	const html = await readFile(new URL('../docs/development-guide.html', import.meta.url), 'utf8');
	assert.equal(html, renderMarkdown(md));
	assert.match(html, /<table>/);
	assert.match(html, /builtin.metadata.getApi/);
	assert.match(html, /<pre><code>/);
});
