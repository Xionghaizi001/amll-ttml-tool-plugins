import { PauseIcon, PlayIcon } from "@radix-ui/react-icons";
import { Flex, IconButton, Slider, Text } from "@radix-ui/themes";
import { useEffect, useState } from "react";
import { createFollow } from "./playback";
import type { Settings } from "./settings";

const lyrics = ["列车驶出长长的夜", "窗边有一片海", "潮水沿着光的方向", "把清晨推上站台", "我在第一缕风里醒来"];
const follow = createFollow(lyrics.map((_, i) => ({
  startTime: i * 2000, endTime: i * 2000 + (i === 2 ? 900 : 1800), isBackground: false,
})));

export function Preview({ settings }: { settings: Settings }) {
  const [time, seek] = useState(2400);
  const [playing, play] = useState(false);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      const elapsed = now - last;
      last = now;
      seek(t => (t + elapsed) % 10000);
    }, 40);
    return () => clearInterval(timer);
  }, [playing]);
  const { target, highlight } = follow(time, settings);
  const tint = (level: number) => `var(--${settings.color}-a${level})`;
  const label = playing ? "暂停预览" : "播放预览";
  return <div style={{ background: "var(--gray-2)", border: "1px solid var(--gray-a5)", borderRadius: 8 }}>
    <div style={{ height: 170, overflow: "hidden", paddingInline: 12 }}>
      <div style={{ position: "relative", transform: `translateY(${(2 - (target ?? 2)) * 34}px)`,
        transition: "transform 180ms ease-out" }}>
        {settings.highlight && highlight !== undefined && <div style={{
          position: "absolute", insetInline: 0, top: 2, height: 30, borderRadius: 6,
          background: tint(3), boxShadow: `0 0 0 2px ${tint(9)}`,
          transform: `translateY(${highlight * 34}px)`, transition: `transform ${settings.duration}ms ease-out`,
        }} />}
        {lyrics.map((text, i) => <Flex key={text} align="center" gap="3" px="3"
          style={{ height: 34, position: "relative", fontSize: 13 }}>
          <span style={{ fontVariantNumeric: "tabular-nums", fontSize: 12,
            color: highlight === i && settings.highlight ? tint(11) : "var(--gray-10)",
            fontWeight: highlight === i && settings.bold ? 600 : 400 }}>0{i + 1}</span>
          {text}
        </Flex>)}
      </div>
    </div>
    <Flex align="center" gap="3" px="3" py="2" style={{ borderTop: "1px solid var(--gray-a4)" }}>
      <IconButton size="1" radius="full" color={settings.color} title={label} aria-label={label}
        onClick={() => play(!playing)}>{playing ? <PauseIcon /> : <PlayIcon />}</IconButton>
      <Slider size="1" color={settings.color} aria-label="示例进度" max={9999} step={10}
        value={[time]} onValueChange={([t]) => { play(false); seek(t); }} />
      <Text size="1" color="gray" style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
        {(time / 1000).toFixed(1)} / 10 s
      </Text>
    </Flex>
  </div>;
}
