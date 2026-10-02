import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { activateTimeShift } from "./index";
export const TIME_SHIFT_PLUGIN_VERSION = "1.1.1";
export function activate({ host }: TrustedJsActivationContextV0): void { activateTimeShift(host); }
