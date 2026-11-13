import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import nspell from "nspell";
import aff from "../node_modules/dictionary-en/index.aff?raw";
import dic from "../node_modules/dictionary-en/index.dic?raw";
import { createLinter, settingsKey } from "./store";
import { Diagnostics, SettingsView } from "./views";
import strings from "../strings/strings.json";

export async function activate({ host, pluginId, signal }: TrustedJsActivationContextV0) {
  let saved: unknown;
  try { saved = await host.storage.kv.get(settingsKey); }
  catch (error) {
    if (!signal.aborted) host.ui.notify({ level: "warning", message: "无法读取歌词检查设置，使用默认等级。", detail: String(error) });
  }
  if (signal.aborted) return;
  const dictionary = nspell(aff, dic);
  const store = createLinter(host, word => dictionary.correct(word), saved);
  host.views.registerView({
    id: `${pluginId}.settings`, kind: "settings-view", title: strings.title,
    view: () => createElement(SettingsView, { store, host }),
  });
  for (const [kind, target] of [["line-adornment", "lines"], ["word-adornment", "words"]] as const) {
    host.views.registerView({
      id: `${pluginId}.${kind}`, kind, title: strings.title,
      view: ({ targetId }) => createElement(Diagnostics, { store, kind: target, targetId }),
    });
  }
  return () => store.dispose();
}
