import { createElement } from "react";
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { FloatingPreview } from "./view";

export function activate({ host }: TrustedJsActivationContextV0) {
  if (!host.views.Preview) return;
  host.titleBarActions.registerView({
    id: "xionghaizi001.floating-preview.toggle",
    title: { default: "Floating preview", "zh-CN": "歌词预览浮窗" },
    slot: "after-title",
    order: 99,
    view: () => createElement(FloatingPreview, { host }),
  });
}
