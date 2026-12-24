import { defineConfig } from "vitest/config";

// SDK 0.1.4 uses extensionless ESM imports that require Vite resolution.
export default defineConfig({
	test: { server: { deps: { inline: ["@amll-ttml-tool/plugin-sdk-js"] } } },
});
