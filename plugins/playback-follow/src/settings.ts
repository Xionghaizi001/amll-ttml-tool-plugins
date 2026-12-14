export const colors = {
  blue: "蓝色", cyan: "青色", teal: "蓝绿", green: "绿色", amber: "琥珀",
  orange: "橙色", red: "红色", pink: "粉色", purple: "紫色", gray: "灰色",
};

export const defaults = {
  scroll: true, highlight: true, bold: true, hold: false,
  lead: 250, duration: 160, gap: 280, color: "blue" as keyof typeof colors,
};
export type Settings = typeof defaults;

export function readSettings(value: unknown): Settings {
  const result = { ...defaults };
  if (!value || typeof value !== "object") return result;
  const data = value as Record<string, unknown>;
  for (const key of ["scroll", "highlight", "bold", "hold"] as const) {
    const v = data[key];
    if (typeof v === "boolean") result[key] = v;
  }
  for (const key of ["lead", "duration", "gap"] as const) {
    const v = data[key];
    if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 60000)
      result[key] = v;
  }
  if (typeof data.color === "string" && Object.hasOwn(colors, data.color))
    result.color = data.color as Settings["color"];
  return result;
}
