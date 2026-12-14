import type { PluginLineV0 } from "@amll-ttml-tool/plugin-api";
import { defaults } from "./settings";

type Line = Pick<PluginLineV0, "startTime" | "endTime" | "isBackground">;
type Timed = Line & { index: number };

function locate(lines: Timed[], time: number) {
  let previous: Timed | undefined;
  for (const line of lines) {
    if (time < line.startTime) return previous ?? line;
    if (time < line.endTime) return line;
    previous = line;
  }
  return previous;
}

function bridge(lines: Timed[], time: number, gap: number) {
  let previous: Timed | undefined;
  for (const line of lines) {
    if (line.startTime > time) {
      if (previous && previous.endTime <= time && line.startTime - previous.endTime <= gap)
        return previous;
      break;
    }
    previous = line;
  }
}

export function createFollow(lines: Line[]) {
  const timed = lines.map(({ startTime, endTime, isBackground }, index) =>
    ({ startTime, endTime, isBackground, index })
  ).filter(({ startTime, endTime }) =>
    Number.isFinite(startTime) && Number.isFinite(endTime) && endTime > startTime
  );
  const main = timed.filter(line => !line.isBackground);
  return (time: number, settings = defaults) => {
    const active = (line: Timed) => line.startTime <= time && time < line.endTime;
    const highlight = settings.highlight || settings.bold
      ? main.find(active) ?? timed.find(active)
        ?? (settings.hold ? bridge(timed, time, Infinity)
          : bridge(main, time, settings.gap) ?? bridge(timed, time, settings.gap))
      : undefined;
    return {
      target: settings.scroll ? locate(main.length ? main : timed, time + settings.lead)?.index : undefined,
      highlight: highlight?.index,
    };
  };
}
