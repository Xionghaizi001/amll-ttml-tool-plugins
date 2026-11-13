import { ErrorBadgeIcon, WarningIcon } from "@fluentui/react-icons-mdl2";
import { Box, Button, Flex, Heading, Select, Switch, Text, Tooltip } from "@radix-ui/themes";
import { useState, useSyncExternalStore } from "react";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { rules, type RuleId, type Settings } from "./rules";
import type { Linter } from "./store";
import { ruleExamples, ruleHelp } from "./rule-help";
import notices from "../THIRD_PARTY_NOTICES.txt?raw";

export function Diagnostics({ store, targetId, kind }: { store: Linter; targetId: string; kind: "lines" | "words" }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const issues = state[kind].get(targetId)?.issues;
  if (!issues?.length) return null;
  const errorCount = issues.filter(issue => issue.severity === "error").length;
  const warningCount = issues.length - errorCount;
  const message = issues.map(issue => `${issue.severity === "error" ? "错误" : "警告"}：${issue.message}`).join("\n");
  return <Tooltip content={<span style={{ whiteSpace: "pre-line" }}>{message}</span>}>
    <span tabIndex={0} aria-label={message}
      onPointerDown={event => event.stopPropagation()} onDoubleClick={event => event.stopPropagation()}
      style={{ cursor: "help", flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 4, fontSize: 20 }}>
      {errorCount > 0 && <ErrorBadgeIcon data-severity="error" aria-hidden="true" style={{ color: "var(--red-11)" }} />}
      {warningCount > 0 && <WarningIcon data-severity="warning" aria-hidden="true" style={{ color: "var(--amber-11)" }} />}
    </span>
  </Tooltip>;
}

export function SettingsView({ store, host }: { store: Linter; host: TrustedJsHostV0 }) {
  const title = useSyncExternalStore(
    listener => { const subscription = host.i18n.onLocaleChanged(listener); return () => subscription.dispose(); },
    () => host.i18n.t("title"),
    () => host.i18n.t("title"),
  );
  const { settings, levels } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [selected, setSelected] = useState<RuleId | "licenses" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const save = async (next: Settings, preferred = levels) => {
    setSaving(true);
    setError("");
    try { await store.setSettings(next, preferred); }
    catch (reason) { setError(`设置保存失败：${String(reason)}`); }
    finally { setSaving(false); }
  };
  return <Flex direction="column" gap="4" py="5" px={{ initial: "4", sm: "6" }}
    style={{ width: "100%", maxWidth: 880, marginInline: "auto", boxSizing: "border-box" }}>
    <style>{`
      .linter-rule-link { appearance: none; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; flex: 1; min-width: 0; padding: 16px 20px; }
      .linter-rule-link:hover { background: var(--gray-a3); }
      .linter-rule-link:focus-visible { outline: 2px solid var(--accent-9); outline-offset: -2px; }
    `}</style>
    {selected === "licenses" ? <>
      <Button autoFocus variant="ghost" style={{ alignSelf: "flex-start" }} onClick={() => setSelected(null)}>返回规则列表</Button>
      <Heading as="h2" size="5">词典与第三方许可证</Heading>
      <Text size="2" color="gray">拼写检查在本地完成，无需联网。以下为词典来源、组件说明及随插件分发的许可原文。</Text>
      <Flex direction="column" gap="3" p="4" style={{ background: "var(--gray-a3)", border: "1px solid var(--gray-a5)", borderRadius: "var(--radius-3)" }}>
        <Heading as="h3" size="3">离线英语词典</Heading>
        <Text size="2">dictionary-en 4.0.0 · 美式英语 Hunspell 词典</Text>
        <Text size="2" color="gray">来源于 SCOWL，由 nspell 2.1.5 提供拼写检查。专有名词、其他语言和歌词口语可能产生误报。</Text>
      </Flex>
      <Box style={{ border: "1px solid var(--gray-a5)", borderRadius: "var(--radius-3)", overflow: "hidden" }}>
        <Flex direction="column" gap="1" p="4" style={{ background: "var(--gray-a3)", borderBottom: "1px solid var(--gray-a5)" }}>
          <Heading as="h3" size="3">第三方声明与许可原文</Heading>
          <Text size="2" color="gray">保留原始语言及版权声明，供查阅与分发时参考。</Text>
        </Flex>
        <Box p="4" style={{ background: "var(--color-panel-solid)" }}>
          <pre style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "var(--code-font-family)", fontSize: 12, lineHeight: 1.8, color: "var(--gray-11)" }}>{notices}</pre>
        </Box>
      </Box>
    </> : selected ? <>
      <Button autoFocus variant="ghost" style={{ alignSelf: "flex-start" }} onClick={() => setSelected(null)}>返回规则列表</Button>
      <Heading as="h2" size="5">{rules[selected].label}</Heading>
      <Text color="gray">{ruleHelp[selected].description}</Text>
      {(["before", "after"] as const).map(side => <Box key={side}>
        <Text as="p" size="2" weight="medium" color="gray" mb="2">{side === "before" ? "错误示例" : "正确示例"}</Text>
        <Box style={{ background: "var(--gray-a3)", borderRadius: "var(--radius-3)", overflow: "hidden" }}>
          {ruleExamples[selected][side].map((tokens, row) => <Flex key={row} wrap="wrap" gap="1" px="3" py="3"
            style={{ borderTop: row ? "1px solid var(--gray-a5)" : undefined }}>
            {tokens.map((token, index) => <code key={index} style={{
              padding: "3px 6px", borderRadius: 4, fontSize: 13, whiteSpace: "pre-wrap", overflowWrap: "anywhere",
              background: typeof token === "string" ? "var(--gray-a4)" : side === "before" ? "var(--red-a4)" : "var(--green-a4)",
              color: typeof token === "string" ? "var(--gray-12)" : side === "before" ? "var(--red-11)" : "var(--green-11)",
              fontWeight: typeof token === "string" ? 400 : 600,
            }}>{typeof token === "string" ? token : token.highlight}</code>)}
          </Flex>)}
        </Box>
      </Box>)}
      <Text size="2" color="gray">{ruleHelp[selected].note}</Text>
      <Flex align="center" justify="between" gap="4">
        <Text id={`linter-${selected}`}>警告等级</Text>
        <Select.Root value={levels[selected]} disabled={saving} onValueChange={value => {
          if (value !== "warning" && value !== "error") return;
          void save({ ...settings, [selected]: settings[selected] === "off" ? "off" : value }, { ...levels, [selected]: value });
        }}>
          <Select.Trigger aria-labelledby={`linter-${selected}`} />
          <Select.Content>
            <Select.Item value="warning">警告</Select.Item>
            <Select.Item value="error">错误</Select.Item>
          </Select.Content>
        </Select.Root>
      </Flex>
      {settings[selected] === "off" && <Text size="2" color="gray">此规则已关闭，等级设置将在重新开启后生效。</Text>}
    </> : <>
      <Heading as="h2" size="5">{title}</Heading>
      <Text size="2" color="gray">点击规则查看示例和警告等级。修改自动保存并立即生效。</Text>
      <Box>
        <Text as="p" size="2" weight="medium" color="gray" mb="2">规则</Text>
        <Box style={{ background: "var(--gray-a3)", borderRadius: "var(--radius-3)", overflow: "hidden" }}>
          {(Object.keys(rules) as RuleId[]).map((id, index) => <Flex key={id} align="center"
            style={{ borderTop: index ? "1px solid var(--gray-a5)" : undefined }}>
            <button type="button" className="linter-rule-link" aria-label={`查看${rules[id].label}`} onClick={() => setSelected(id)}>
              <Text as="span" size="2" weight="medium" style={{ display: "block" }}>{rules[id].label}</Text>
              <Text as="span" size="2" color="gray" mt="1" style={{ display: "block" }}>{ruleHelp[id].description}</Text>
            </button>
            <Flex align="center" px="4" style={{ borderLeft: "1px solid var(--gray-a6)", flexShrink: 0 }}>
              <Switch aria-label={rules[id].label} checked={settings[id] !== "off"} disabled={saving}
                onCheckedChange={enabled => void save({ ...settings, [id]: enabled ? levels[id] : "off" })} />
            </Flex>
          </Flex>)}
        </Box>
      </Box>
      <Box style={{ background: "var(--gray-a3)", border: "1px solid var(--gray-a5)", borderRadius: "var(--radius-3)", overflow: "hidden" }}>
        <button type="button" className="linter-rule-link" style={{ width: "100%" }} onClick={() => setSelected("licenses")}>
          <Text as="span" size="2" weight="medium" style={{ display: "block" }}>词典与第三方许可证</Text>
          <Text as="span" size="2" color="gray" mt="1" style={{ display: "block" }}>查看离线词典来源、组件说明与许可原文</Text>
        </button>
      </Box>
    </>}
    {error && <Text role="alert" color="red">{error}</Text>}
  </Flex>;
}
