import { ResetIcon } from "@radix-ui/react-icons";
import { IconButton, Flex, Separator, Switch, Text, TextField } from "@radix-ui/themes";
import { Preview } from "./Preview";
import { useState } from "react";
import { colors, defaults, type Settings } from "./settings";

export function SettingsView({ initial, save }: {
  initial: Settings;
  save: (next: Settings) => Promise<void>;
}) {
  const [value, setValue] = useState(initial);
  const [error, setError] = useState(false);
  function change(patch: Partial<Settings>) {
    const next = { ...value, ...patch };
    setValue(next);
    save(next).then(() => setError(false), () => setError(true));
  }
  function toggle(key: "scroll" | "highlight" | "bold" | "hold", label: string) {
    return <Flex align="center" justify="between" gap="3">
      <Text size="2">{label}</Text>
      <Switch color={value.color} aria-label={label} checked={value[key]} onCheckedChange={v => change({ [key]: v })} />
    </Flex>;
  }
  function timing(key: "duration" | "gap" | "lead", label: string, disabled: boolean) {
    return <Flex align="center" justify="between" gap="3">
      <Text size="2" color={disabled ? "gray" : undefined}>{label}</Text>
      <TextField.Root type="number" aria-label={label} min={0} max={60000} disabled={disabled}
        style={{ width: 120 }} defaultValue={value[key]}
        key={key + value[key]}
        onBlur={event => {
          const input = event.currentTarget;
          if (input.value && input.validity.valid) change({ [key]: input.valueAsNumber });
          else input.value = String(value[key]);
        }}
        onKeyDown={event => { if (event.key === "Enter") event.currentTarget.blur(); }}>
        <TextField.Slot side="right">ms</TextField.Slot>
      </TextField.Root>
    </Flex>;
  }
  return <Flex gap="5" py="2" wrap="wrap" align="start">
    <Flex direction="column" gap="3" style={{ flex: "1 1 280px", minWidth: 0 }}>
    <Flex justify="between" align="center">
      <Text size="2" weight="medium">歌词预览</Text>
      <IconButton size="1" variant="ghost" color="gray" title="恢复默认设置"
        aria-label="恢复默认设置" onClick={() => change(defaults)}><ResetIcon /></IconButton>
    </Flex>
    <Preview settings={value} />
    <Text size="2">高亮颜色 · {colors[value.color]}</Text>
    <Flex gap="2" wrap="wrap">
      {(Object.keys(colors) as Settings["color"][]).map(color =>
        <button key={color} type="button" title={colors[color]} aria-label={colors[color]}
          aria-pressed={value.color === color} onClick={() => change({ color })}
          style={{ width: 24, height: 24, borderRadius: "50%", cursor: "pointer",
            background: `var(--${color}-9)`, border: "2px solid var(--color-panel-solid)",
            outline: value.color === color ? "2px solid var(--gray-12)" : "none" }} />
      )}
    </Flex>
    {error && <Text role="alert" color="red" size="2">保存失败，当前更改仅本次生效。</Text>}
    </Flex>
    <Flex direction="column" gap="3" style={{ flex: "1 1 260px", minWidth: 0 }}>
      <Text weight="medium" size="2" color={value.color}>播放跟随</Text>
      {toggle("scroll", "自动翻页")}
      {timing("lead", "翻页提前量", !value.scroll)}
      {toggle("hold", "行常亮")}
      {timing("gap", "高亮阈值（行间隔）", value.hold)}
      <Separator size="4" />
      <Text weight="medium" size="2" color={value.color}>当前行外观</Text>
      {toggle("highlight", "行高亮")}
      {toggle("bold", "行号加粗")}
      {timing("duration", "过渡动画时长", !value.highlight)}
    </Flex>
  </Flex>;
}
