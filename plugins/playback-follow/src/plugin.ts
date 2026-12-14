import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { createFollow } from "./playback";
import { createElement } from "react";
import { SettingsView } from "./SettingsView";
import { readSettings, type Settings } from "./settings";

const row = '[data-part="lyric-line"][data-absolute-index]';
const editorRow = '[data-slot="lyric-editor"] ' + row;
const marker = "data-playback-follow";
const active = `[${marker}]`;

function styles({ highlight, bold, duration, color }: Settings) {
  return `
    ${active} { position: relative; isolation: isolate; }
    ${active}::before {
      content: ${highlight ? '""' : "none"}; position: absolute; inset: 0; z-index: -1;
      border-radius: inherit; pointer-events: none;
      background-color: var(--${color}-a3); box-shadow: 0 0 0 2px var(--${color}-a9);
      animation: playback-follow-slide ${duration}ms ease-out;
    }
    ${active}:hover::before { background-color: var(--${color}-a4); }
    ${active}[class*="selected"]::before { background-color: var(--${color}-a5); }
    ${active} > :first-child > :first-child {
      ${highlight ? `color: var(--${color}-a11);` : ""}
      ${bold ? "font-weight: 600;" : ""}
    }
    @keyframes playback-follow-slide {
      from { transform: translateY(var(--follow-y)) scaleY(var(--follow-scale)); }
    }`;
}

export async function activate({ host, pluginId, signal }: TrustedJsActivationContextV0) {
  let settings = readSettings(await host.storage.kv.get("settings").catch(() => null));
  if (signal.aborted) return;
  const style = document.createElement("style");
  style.textContent = styles(settings);
  document.head.append(style);

  let follow = createFollow(host.document.readSnapshot().lines);
  let state = follow(host.audio.getState().currentTimeMs, settings);
  let list: HTMLElement | null = null;
  let marked: HTMLElement | null = null;
  let pending = false;
  let frame = 0;

  function mark(next: HTMLElement | null) {
    if (marked === next) return;
    const old = marked?.isConnected ? marked.getBoundingClientRect() : null;
    marked?.removeAttribute(marker);
    marked?.style.removeProperty("--follow-y");
    marked?.style.removeProperty("--follow-scale");
    marked = next;
    if (!next) return;
    const rect = next.getBoundingClientRect();
    const dy = old ? old.top - rect.top + (old.height - rect.height) / 2 : 0;
    next.style.setProperty("--follow-y", dy + "px");
    next.style.setProperty("--follow-scale", String(old && rect.height ? old.height / rect.height : 1));
    next.setAttribute(marker, "");
  }

  function render() {
    frame = 0;
    const first = document.querySelector<HTMLElement>(editorRow);
    if (list !== first?.parentElement) {
      list = first?.parentElement ?? null;
      pending = state.target !== undefined;
    }
    if (!first || !list) return mark(null);
    const at = (index?: number) => index === undefined ? null :
      list!.querySelector<HTMLElement>(`${row}[data-absolute-index="${index}"]`);
    mark(at(state.highlight));
    if (!pending || state.target === undefined) return;
    const target = at(state.target);
    const offset = list.clientHeight / 2 - 50;
    if (target) {
      list.scrollTop = target.offsetTop - offset;
      pending = false;
    } else {
      // Jump into the virtualized range, then align once the row mounts.
      const rows = list.querySelectorAll<HTMLElement>(row);
      const last = rows[rows.length - 1];
      const stride = rows.length > 1
        ? (last.offsetTop - first.offsetTop) / (rows.length - 1)
        : first.offsetHeight;
      list.scrollTop = first.offsetTop + (state.target - Number(first.dataset.absoluteIndex)) * stride - offset;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function update(time: number) {
    const next = follow(time, settings);
    if (next.target !== state.target) pending = next.target !== undefined;
    if (list && (pending || next.highlight !== state.highlight)) schedule();
    state = next;
  }

  let writing = Promise.resolve();
  function save(next: Settings) {
    settings = next;
    style.textContent = styles(settings);
    update(host.audio.getState().currentTimeMs);
    writing = writing.catch(() => {}).then(() => host.storage.kv.set("settings", next));
    return writing;
  }
  host.views.registerView({
    id: `${pluginId}.settings`, kind: "settings-view", title: "自动翻页与行高亮",
    view: () => createElement(SettingsView, { initial: settings, save }),
  });

  const observer = new MutationObserver(records => {
    if (list && !list.isConnected) return schedule();
    for (const change of records) {
      if (change.target === list || change.type === "attributes") return schedule();
      if (!list && Array.from(change.addedNodes).some(node =>
        node instanceof Element && (node.matches(row) || node.querySelector(row))
      )) return schedule();
    }
  });
  observer.observe(document.body, {
    childList: true, subtree: true, attributeFilter: ["data-absolute-index"],
  });
  host.audio.onChanged(audio => update(audio.currentTimeMs));
  host.document.onChanged(() => {
    follow = createFollow(host.document.readSnapshot().lines);
    update(host.audio.getState().currentTimeMs);
    schedule();
  });
  render();
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    mark(null);
    style.remove();
  };
}
