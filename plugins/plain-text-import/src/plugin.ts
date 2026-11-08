import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { activatePlainTextImport } from "./index";
export function activate({ host }: TrustedJsActivationContextV0): void { activatePlainTextImport(host); }
