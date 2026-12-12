import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";

export const API_BASE = "https://ncmapi.bikonoo.com";

export interface NeteaseProfile {
	userId: number;
	nickname: string;
	avatarUrl: string;
	vipType?: number;
}

/**
 * Keeps only `MUSIC_U`: the API accepts it alone, and the full Set-Cookie
 * dump returned by login would overflow the 2048-char URL limit.
 */
export function normalizeCookie(input: string): string | null {
	const value = /(?:^|[;\s])MUSIC_U=([0-9A-Za-z]+)/.exec(input.trim())?.[1];
	return value && value.length <= 1500 ? `MUSIC_U=${value};` : null;
}

export function parseProfile(input: unknown): NeteaseProfile {
	const value = input as Record<string, unknown> | null;
	if (
		!value ||
		typeof value !== "object" ||
		!Number.isSafeInteger(value.userId) ||
		typeof value.nickname !== "string" ||
		typeof value.avatarUrl !== "string"
	)
		throw new Error("Invalid NetEase profile");
	return {
		userId: value.userId as number,
		nickname: value.nickname,
		avatarUrl: value.avatarUrl.replace(/^http:/, "https:"),
		...(typeof value.vipType === "number" ? { vipType: value.vipType } : {}),
	};
}

export async function requestNetease<T = Record<string, unknown>>(
	host: TrustedJsHostV0,
	path: string,
	params: Record<string, string | number> = {},
	cookie?: string,
): Promise<T> {
	const query = new URLSearchParams({
		timestamp: String(Date.now()),
		randomCNIP: "true",
	});
	for (const [key, value] of Object.entries(params))
		query.set(key, String(value));
	if (cookie) query.set("cookie", cookie);
	const result = await host.network.request({
		url: `${API_BASE}${path}?${query}`,
		timeoutMs: 15_000,
	});
	if (!result.ok) throw new Error(result.error.message);
	let data: Record<string, unknown> | null = null;
	try {
		data = JSON.parse(result.value.body);
	} catch {}
	const code =
		data?.code ?? (data?.data as { code?: unknown } | undefined)?.code;
	if (!data || !result.value.ok || (code !== undefined && code !== 200))
		throw new Error(
			String(
				data?.msg ||
					data?.message ||
					`API Error: ${code ?? `HTTP ${result.value.status}`}`,
			),
		);
	return data as T;
}

export const NeteaseAuth = {
	sendCaptcha: (host: TrustedJsHostV0, phone: string, ctcode = "86") =>
		requestNetease(host, "/captcha/sent", { phone, ctcode }),
	async loginByPhone(
		host: TrustedJsHostV0,
		phone: string,
		captcha: string,
		ctcode = "86",
	) {
		const res = await requestNetease<{ cookie?: unknown; profile?: unknown }>(
			host,
			"/login/cellphone",
			{ phone, captcha, ctcode },
		);
		const cookie = normalizeCookie(String(res.cookie ?? ""));
		if (!cookie) throw new Error("Login response has no MUSIC_U cookie");
		return { cookie, profile: parseProfile(res.profile) };
	},
	async checkCookie(host: TrustedJsHostV0, cookie: string) {
		const res = await requestNetease<{
			data?: { profile?: unknown; account?: { vipType?: unknown } };
		}>(host, "/login/status", {}, cookie);
		if (!res.data?.profile) throw new Error("Cookie expired or not logged in");
		const vipType = res.data.account?.vipType;
		return parseProfile({
			...(res.data.profile as object),
			...(typeof vipType === "number" ? { vipType } : {}),
		});
	},
};
