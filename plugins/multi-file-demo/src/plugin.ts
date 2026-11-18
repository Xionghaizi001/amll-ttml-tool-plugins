import { definePlugin, type TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { DEMO_LABEL, FAIL_ACTIVATION } from "./config";
import { registerDemoCommands } from "./commands";

export function activate(context: TrustedJsActivationContextV0) {
  if (FAIL_ACTIVATION) throw new Error("多文件热重载示例：主动触发激活失败");
  return registerDemoCommands(context, DEMO_LABEL);
}

export default definePlugin({
  id: "example.multi-file-hot-reload-demo",
  name: "多文件热重载示例",
  version: "0.1.1",
  description: "验证多文件 trusted-js 项目的构建、监听和插件级热重载。",
  capabilities: ["ui.notify"],
  activate,
});
