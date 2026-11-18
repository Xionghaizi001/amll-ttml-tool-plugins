import { describe, expect, it, vi } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import nspell from "nspell";
import aff from "../node_modules/dictionary-en/index.aff?raw";
import dic from "../node_modules/dictionary-en/index.dic?raw";
import { lintLine, lintWord, readSettings } from "../src/rules";
import { createLinter, settingsKey } from "../src/store";
import { activate } from "../src/plugin";

const defaults = readSettings(null);
const lineRules = (text: string) => lintLine(text, defaults).map(issue => issue.rule);
const wordRules = (text: string) => lintWord(text, defaults, () => true).map(issue => issue.rule);

describe("line rules", () => {
  it.each(["Hello,", "Hello.", "你好，", "你好。", "Hello.”  "])("flags terminal punctuation: %s", text => {
    expect(lineRules(text)).toContain("punctuation");
  });
  it.each(["hello", "“hello”,", "étoile"])("requires initial capitalization: %s", text => {
    expect(lineRules(text)).toContain("capitalization");
  });
  it.each(["Hello-", "Hello‐", "Hello‑"])("flags terminal hyphens: %s", text => {
    expect(lineRules(text)).toContain("hyphen");
  });
  it.each(["这是一句歌词（这是和声）", "Hello (echo)"])("flags inline harmony: %s", text => {
    expect(lineRules(text)).toContain("harmony");
  });
  it.each(["作词：某某", "作曲: Someone", "【編曲：某某】", "Lyrics by Someone", "Music: Someone"])("flags credits: %s", text => {
    expect(lineRules(text)).toContain("credits");
  });
  it.each(["", "Hello!", "你好", "Hello—", "Hello (echo）", "作曲的人在唱歌", "Music is my life"])("avoids unrelated matches: %s", text => {
    expect(lineRules(text)).toEqual([]);
  });
});

describe("word rules", () => {
  it.each(["dont", "youre", "Im", "DIDNT"])("detects missing apostrophes: %s", text => {
    expect(wordRules(text)).toContain("apostrophe");
  });
  it.each(["don't", "you’re", "were", "well", "its"])("preserves valid or ambiguous words: %s", text => {
    expect(wordRules(text)).not.toContain("apostrophe");
  });
  it.each(["⼈", "⺀"])("detects radicals before normalization: %s", text => {
    expect(wordRules(text)).toContain("radical");
  });
  it.each(["你好", "𠮷野", "かな", "hello world", "Hello,world", "한글", "字word"])("finds multiple units: %s", text => {
    expect(wordRules(text)).toContain("multiple");
  });
  it.each(["你", "きゃ", "ファ", "あっ", "ｷｬ", "カー", "カㇰ", "か\u3099", "hello", "don't", "mother-in-law", "123", ""])("keeps single units: %s", text => {
    expect(wordRules(text)).not.toContain("multiple");
  });
  it("uses the real dictionary with inflections and curly apostrophes", () => {
    const dictionary = nspell(aff, dic);
    const check = (text: string) => lintWord(text, defaults, word => dictionary.correct(word));
    for (const text of ["Hello", "singing", "cats", "don’t", "你好", "きゃ"])
      expect(check(text).filter(issue => issue.rule === "spelling")).toEqual([]);
    expect(check("helllo")).toContainEqual(expect.objectContaining({ rule: "spelling", severity: "warning" }));
  });
  it("validates persisted settings and honors every rule level", () => {
    expect(readSettings({ radical: "off", spelling: "error", hyphen: "bogus" })).toEqual({ ...defaults, radical: "off", spelling: "error" });
    const settings = readSettings(Object.fromEntries(Object.keys(defaults).map(id => [id, "off"])));
    expect(lintLine("作曲：hello (echo).", settings)).toEqual([]);
    const check = vi.fn(() => false);
    expect(lintWord("⼈dont hello", settings, check)).toEqual([]);
    expect(check).not.toHaveBeenCalled();
  });
});

function makeHost() {
  return new MockTrustedJsHost({ capabilities: ["ui.notify"], pluginId: "lyrics.linter", document: {
    revision: 0, metadata: [], lines: [{
      id: "line", startTime: 0, endTime: 1000, translation: "", romanization: "",
      isBackground: false, isDuet: false, ignoreSync: false,
      words: [{ id: "word", text: "hello.", startTime: 0, endTime: 1000, emptyBeat: 0, romanText: "" }],
    }],
  } });
}

describe("live diagnostics and settings", () => {
  it("updates on edit, undo and deletion without writing to the lyrics", async () => {
    const host = makeHost();
    const correct = vi.fn(() => true);
    const store = createLinter(host, correct, null);
    const listener = vi.fn();
    store.subscribe(listener);
    expect(host.document.revision).toBe(0);
    expect(store.getSnapshot().lines.get("line")?.issues).toHaveLength(2);
    host.document.applyEdit([{ op: "updateWord", wordId: "word", patch: { startTime: 10 } }], "time");
    expect(correct).toHaveBeenCalledTimes(1);
    host.document.applyEdit([{ op: "updateWord", wordId: "word", patch: { text: "Hello" } }], "text");
    expect(store.getSnapshot().lines.get("line")?.issues).toEqual([]);
    host.undo();
    expect(store.getSnapshot().lines.get("line")?.issues).toHaveLength(2);
    await store.setSettings({ ...defaults, punctuation: "off", capitalization: "error" });
    expect(store.getSnapshot().lines.get("line")?.issues).toEqual([expect.objectContaining({ severity: "error" })]);
    expect(await host.storage.kv.get(settingsKey)).toEqual({ ...store.getSnapshot().settings, levels: store.getSnapshot().levels });
    const revision = host.document.revision;
    expect(revision).toBe(3);
    expect(host.document.applyEdit([{ op: "removeLine", lineId: "line" }], "delete").ok).toBe(true);
    expect(store.getSnapshot().lines.size).toBe(0);
    expect(store.getSnapshot().words.size).toBe(0);
    store.dispose();
    listener.mockClear();
    host.undo();
    expect(listener).not.toHaveBeenCalled();
  });
  it("leaves settings intact if storage fails", async () => {
    const host = makeHost();
    const store = createLinter(host, () => true, null);
    vi.spyOn(host.storage.kv, "set").mockRejectedValue(new Error("disk full"));
    await expect(store.setSettings({ ...defaults, punctuation: "off" })).rejects.toThrow("disk full");
    expect(store.getSnapshot().settings).toEqual(defaults);
    store.dispose();
  });
  it("remembers severity while disabled, including after reopening", async () => {
    const host = makeHost();
    const store = createLinter(host, () => true, null);
    await store.setSettings({ ...defaults, punctuation: "error" });
    await store.setSettings({ ...defaults, punctuation: "off" });
    expect(store.getSnapshot().levels.punctuation).toBe("error");
    await store.setSettings(store.getSnapshot().settings, { ...store.getSnapshot().levels, punctuation: "warning" });
    const restored = createLinter(host, () => true, await host.storage.kv.get(settingsKey));
    expect(restored.getSnapshot().settings.punctuation).toBe("off");
    expect(restored.getSnapshot().levels.punctuation).toBe("warning");
    store.dispose();
    restored.dispose();
  });
  it("registers both adornments and a manager settings page, respecting cancellation", async () => {
    const host = makeHost();
    const register = vi.spyOn(host.views, "registerView");
    const controller = new AbortController();
    const cleanup = await activate({ host, pluginId: "lyrics.linter", signal: controller.signal });
    expect(register.mock.calls.map(([input]) => input.kind)).toEqual(["settings-view", "line-adornment", "word-adornment"]);
    cleanup?.();
    controller.abort();
    register.mockClear();
    await activate({ host, pluginId: "lyrics.linter", signal: controller.signal });
    expect(register).not.toHaveBeenCalled();
  });
});
