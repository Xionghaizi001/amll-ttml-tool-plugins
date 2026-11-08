import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { activateFormats } from "./index";
export function activate({ host }: TrustedJsActivationContextV0): void { activateFormats(host); }
