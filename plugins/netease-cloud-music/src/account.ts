import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { normalizeCookie, parseProfile, type NeteaseProfile } from "./client";

export interface NeteaseAccount {
	cookie: string;
	profile: NeteaseProfile;
}

const KEY = "account.v1";

/** Corrupt or foreign values read as logged out instead of throwing. */
export async function readAccount(
	host: TrustedJsHostV0,
): Promise<NeteaseAccount | null> {
	const value = (await host.storage.kv.get(KEY)) as Record<
		string,
		unknown
	> | null;
	const cookie =
		typeof value?.cookie === "string" ? normalizeCookie(value.cookie) : null;
	if (!cookie) return null;
	try {
		return { cookie, profile: parseProfile(value?.profile) };
	} catch {
		return null;
	}
}

export const saveAccount = (host: TrustedJsHostV0, account: NeteaseAccount) =>
	host.storage.kv.set(KEY, {
		cookie: account.cookie,
		profile: { ...account.profile },
	});

export const clearAccount = (host: TrustedJsHostV0) =>
	host.storage.kv.delete(KEY);
