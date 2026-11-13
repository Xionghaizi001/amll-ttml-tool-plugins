import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { lintLine, lintWord, readSettings, type Issue, type Settings } from "./rules";

export const settingsKey = "rule-severities";
export function createLinter(host: TrustedJsHostV0, correct: (word: string) => boolean, initial: unknown) {
  let settings = readSettings(initial);
  let levels = readSettings(initial && typeof initial === "object" && "levels" in initial ? initial.levels : initial);
  for (const id of Object.keys(levels) as (keyof Settings)[]) {
    if (levels[id] === "off") levels[id] = readSettings(null)[id];
  }
  type Result = { text: string; issues: Issue[] };
  let state = { settings, levels, lines: new Map<string, Result>(), words: new Map<string, Result>() };
  const listeners = new Set<() => void>();
  let disposed = false;
  const refresh = (reset = false) => {
    const lines = new Map<string, Result>();
    const words = new Map<string, Result>();
    for (const line of host.document.readSnapshot().lines) {
      const text = line.words.map(word => word.text).join("");
      const cached = reset ? undefined : state.lines.get(line.id);
      lines.set(line.id, cached?.text === text ? cached : { text, issues: lintLine(text, settings) });
      for (const word of line.words) {
        const cachedWord = reset ? undefined : state.words.get(word.id);
        words.set(word.id, cachedWord?.text === word.text ? cachedWord : {
          text: word.text, issues: lintWord(word.text, settings, correct),
        });
      }
    }
    state = { settings, levels, lines, words };
    for (const listener of listeners) listener();
  };
  refresh();
  const subscription = host.document.onChanged(() => refresh());
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    async setSettings(next: Settings, preferred = levels) {
      const valid = readSettings(next);
      const nextLevels = { ...preferred };
      for (const id of Object.keys(valid) as (keyof Settings)[]) {
        if (valid[id] !== "off") nextLevels[id] = valid[id];
      }
      await host.storage.kv.set(settingsKey, { ...valid, levels: nextLevels });
      if (disposed) return;
      settings = valid;
      levels = nextLevels;
      refresh(true);
    },
    dispose() { disposed = true; subscription.dispose(); listeners.clear(); },
  };
}
export type Linter = ReturnType<typeof createLinter>;
