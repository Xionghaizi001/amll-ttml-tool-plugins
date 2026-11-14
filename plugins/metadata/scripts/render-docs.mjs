import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const inline = text => text.split(/(`[^`]+`)/g).map(part => part.startsWith("`") ? `<code>${escape(part.slice(1, -1))}</code>` : escape(part)).join("");

// shortcut: only the guide's headings, paragraphs, code fences and tables; extend when its Markdown syntax changes.
export function renderMarkdown(markdown) {
	const lines = markdown.replaceAll("\r\n", "\n").split("\n");
	const html = [];
	for (let i = 0; i < lines.length;) {
		const line = lines[i];
		if (!line.trim()) { i++; continue; }
		if (/^```\w*$/.test(line)) {
			const code = [];
			i++;
			while (i < lines.length && lines[i] !== "```") code.push(lines[i++]);
			if (i === lines.length) throw new Error("Unclosed Markdown code fence");
			i++;
			html.push(`<pre><code>${escape(code.join("\n"))}</code></pre>`);
			continue;
		}
		const heading = /^(#{1,6}) (.+)$/.exec(line);
		if (heading) {
			const level = heading[1].length;
			html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
			i++;
			continue;
		}
		if (line.startsWith("|")) {
			const cells = row => row.trim().slice(1, -1).split("|").map(cell => cell.trim());
			const headers = cells(line);
			const separator = cells(lines[i + 1] ?? "");
			if (!line.endsWith("|") || separator.length !== headers.length || separator.some(cell => !/^:?-{3,}:?$/.test(cell))) throw new Error("Invalid Markdown table");
			i += 2;
			const rows = [];
			while (lines[i]?.startsWith("|")) {
				const row = cells(lines[i]);
				if (!lines[i].endsWith("|") || row.length !== headers.length) throw new Error("Invalid Markdown table row");
				rows.push(`<tr>${row.map(cell => `<td>${inline(cell)}</td>`).join("")}</tr>`);
				i++;
			}
			html.push(`<div class="amll-metadata-doc-table"><table><thead><tr>${headers.map(cell => `<th scope="col">${inline(cell)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`);
			continue;
		}
		const paragraph = [];
		while (i < lines.length && lines[i].trim() && !/^(#|```|\|)/.test(lines[i])) paragraph.push(lines[i++]);
		if (!paragraph.length) throw new Error(`Unsupported Markdown block: ${line}`);
		html.push(`<p>${inline(paragraph.join(" "))}</p>`);
	}
	return `${html.join("\n")}\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const input = new URL("../docs/development-guide.md", import.meta.url);
	await writeFile(new URL("../docs/development-guide.html", import.meta.url), renderMarkdown(await readFile(input, "utf8")));
}
