import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { activateSyncLineTimestamps } from "./index";
export function activate({ host }: TrustedJsActivationContextV0): void { activateSyncLineTimestamps(host); }
