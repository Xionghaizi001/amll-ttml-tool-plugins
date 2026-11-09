import { expect, it, vi } from "vitest";
import { MockTrustedJsHost } from "@amll-ttml-tool/plugin-sdk-js/testing";
import { activate } from "../src/plugin";
import { describeIdentity } from "../src/settings";
import manifest from "../manifest.json";
import { parseManifest } from "@amll-ttml-tool/plugin-api";
import { readFileSync } from "node:fs";

it("registers settings and credential-free identity / POST commands, cleans up on disable", async () => {
	const post = vi.fn(async () => ({
		ok: true as const,
		value: {
			ok: true,
			status: 201,
			statusText: "Created",
			headers: {},
			body: "{}",
		},
	}));
	const host = new MockTrustedJsHost({
		pluginId: "github.auth",
		github: {
			authenticate: async () => ({ status: "invalid-token" }),
			getIdentity: async () => ({
				status: "ok",
				profile: { login: "tester", id: 7 },
			}),
			logout: () => {},
			post,
		},
	});
	activate({
		host,
		pluginId: "github.auth",
		signal: new AbortController().signal,
	});
	expect(host.getCommandIds()).toEqual([
		"github.auth.getIdentity",
		"github.auth.post",
	]);
	expect(await host.commands.execute("github.auth.getIdentity")).toEqual({
		status: "ok",
		profile: { login: "tester", id: 7 },
	});
	await host.commands.execute("github.auth.post", {
		path: "/repos/a/b/issues",
		body: { title: "test" },
	});
	expect(post).toHaveBeenCalledWith("/repos/a/b/issues", { title: "test" });
	await expect(
		host.commands.execute("github.auth.post", { path: "/user" }),
	).rejects.toThrow("Expected");
	expect(host.getViews()).toEqual([
		expect.objectContaining({
			id: "github.auth.settings",
			kind: "settings-view",
		}),
	]);
	host.dispose();
	expect(host.getCommandIds()).toEqual([]);
	expect(host.getViews()).toEqual([]);
});
it("ships the downloaded PNG icon inside the manifest", () => {
	expect(parseManifest(manifest).ok).toBe(true);
	expect(Buffer.from(manifest.icon.split(",")[1], "base64")).toEqual(
		readFileSync(new URL("../assets/github-mark.png", import.meta.url)),
	);
	expect(
		parseManifest({ ...manifest, icon: "https://example.com/icon.png" }).ok,
	).toBe(false);
});
it("distinguishes identity failures", () => {
	expect(describeIdentity({ status: "invalid-token" })).toContain("PAT");
	expect(describeIdentity({ status: "user-error", code: 403 })).toContain(
		"403",
	);
	expect(describeIdentity({ status: "network-error" })).toContain("离线");
});
