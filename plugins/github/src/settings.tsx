import { useCallback, useEffect, useState } from "react";
import { Badge, Box, Button, Card, Flex, Heading, Link, Separator, Text, TextField } from "@radix-ui/themes";
import type { GithubIdentityV0, TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import { icon as githubIcon } from "../manifest.json";

export function describeIdentity(identity: GithubIdentityV0): string {
	switch (identity.status) {
		case "ok": return `已登录：${identity.profile.login}（ID: ${identity.profile.id}）`;
		case "missing-token": return "尚未登录 GitHub";
		case "invalid-token": return "PAT 无效或已过期";
		case "user-error": return `GitHub 接口返回错误：${identity.code}`;
		case "user-missing": return "GitHub 返回的用户信息无效";
		case "cancelled": return "操作已取消";
		case "network-error": return "无法连接 GitHub，请检查网络及插件离线开关";
	}
}

function statusTone(identity: GithubIdentityV0 | null) {
	if (!identity || identity.status === "missing-token") return "gray" as const;
	if (identity.status === "ok") return "green" as const;
	return "red" as const;
}

export function Settings({ host, signal }: { host: TrustedJsHostV0; signal: AbortSignal }) {
	const t = host.i18n.t;
	const [token, setToken] = useState("");
	const [identity, setIdentity] = useState<GithubIdentityV0 | null>(null);
	const [message, setMessage] = useState(() => t("statusChecking"));
	const [busy, setBusy] = useState(true);

	const refresh = useCallback(async () => {
		setBusy(true);
		try {
			const result = await host.github.getIdentity();
			if (!signal.aborted) {
				setIdentity(result);
				setMessage(describeIdentity(result));
			}
		} catch {
			if (!signal.aborted) setMessage(t("readFailed"));
		} finally {
			if (!signal.aborted) setBusy(false);
		}
	}, [host, signal]);

	useEffect(() => { void refresh(); }, [refresh]);

	const run = async (action: () => Promise<GithubIdentityV0>) => {
		setBusy(true);
		try {
			const result = await action();
			if (!signal.aborted) {
				setIdentity(result);
				setMessage(describeIdentity(result));
			}
		} catch {
			if (!signal.aborted) setMessage(t("operationFailed"));
		} finally {
			setToken("");
			if (!signal.aborted) setBusy(false);
		}
	};

	const loggedIn = identity?.status === "ok";
	return (
		<div className="github-settings">
			<style>{settingsCss}</style>
			<header className="github-settings-header">
				<div className="github-settings-mark"><img src={githubIcon} width={44} height={44} alt="" /></div>
				<Box style={{ minWidth: 0, flex: 1 }}>
					<Text size="2" color="gray">{t("account")}</Text>
					<Heading size="7" mt="1">GitHub</Heading>
					<Text as="p" size="2" color="gray" mt="2" style={{ lineHeight: 1.7 }}>
						{t("loginHint")}
					</Text>
				</Box>
			</header>

			<Card size="3" className="github-account-card">
				<Flex align="center" justify="between" gap="3" wrap="wrap">
					<Flex align="center" gap="3">
						<div className="github-card-icon" aria-hidden="true"><span aria-hidden="true">●</span></div>
						<Box>
							<Text size="1" color="gray">{t("currentAccount")}</Text>
							<Heading as="h2" size="4" mt="1">{loggedIn ? identity.profile.login : t("notConnected")}</Heading>
						</Box>
					</Flex>
					<Badge color={statusTone(identity)} variant="soft" size="2">{busy ? t("checking") : loggedIn ? t("connected") : t("notConnected")}</Badge>
				</Flex>
				<Separator size="4" my="4" />
				<Flex align="start" gap="2">
					{loggedIn ? <span className="github-success" aria-hidden="true">✓</span> : <span className="github-muted" aria-hidden="true">i</span>}
					<Text as="p" size="2" color="gray" role="status" aria-live="polite">{message}</Text>
				</Flex>
				{loggedIn && <Text as="p" size="1" color="gray" mt="2">账号 ID：{identity.profile.id}</Text>}
				<Flex gap="2" mt="4" wrap="wrap">
					<Button variant="soft" disabled={busy} onClick={() => void refresh()}>{t("refresh")}</Button>
					{loggedIn && <Button variant="soft" color="red" disabled={busy} onClick={() => void run(async () => { host.github.logout(); return { status: "missing-token" }; })}>{t("logout")}</Button>}
				</Flex>
			</Card>

			<Card size="3">
				<Flex align="center" gap="3" mb="2">
					<div className="github-card-icon" aria-hidden="true"><span aria-hidden="true">◆</span></div>
					<Heading as="h2" size="4">{t("pat")}</Heading>
				</Flex>
				<Text as="p" size="2" color="gray" mb="4" style={{ lineHeight: 1.7 }}>
					{t("patHint")}
				</Text>
				<form onSubmit={(event) => { event.preventDefault(); if (!busy && token.trim()) void run(() => host.github.authenticate(token)); }}>
					<Flex direction="column" gap="3">
						<Text as="label" size="2" weight="medium" htmlFor="github-pat">Token</Text>
						<TextField.Root id="github-pat" type="password" autoComplete="off" spellCheck={false} value={token} onChange={(event) => setToken(event.target.value)} disabled={busy} placeholder="github_pat_… / ghp_…" />
						<Flex align="center" justify="between" gap="3" wrap="wrap">
							<Link href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noreferrer" size="2">在 GitHub 创建 PAT ↗</Link>
							<Button type="submit" disabled={busy || !token.trim()}><span aria-hidden="true">↥</span>{t("verify")}</Button>
						</Flex>
					</Flex>
				</form>
			</Card>

			<Box className="github-security-note">
				<Flex align="start" gap="2"><span className="github-muted" aria-hidden="true">!</span><Text size="2">{t("security")}</Text></Flex>
			</Box>
		</div>
	);
}

const settingsCss = `
.github-settings { box-sizing: border-box; width: 100%; max-width: 760px; margin: 0 auto; padding: clamp(20px, 4vw, 40px); display: flex; flex-direction: column; gap: 18px; }
.github-settings-header { display: flex; align-items: flex-start; gap: 18px; padding-bottom: 20px; border-bottom: 1px solid var(--gray-a5); }
.github-settings-mark { width: 64px; height: 64px; flex: 0 0 auto; display: grid; place-items: center; border-radius: var(--radius-4); background: var(--gray-a3); border: 1px solid var(--gray-a5); }
.github-settings-mark img { border-radius: 12px; }
.github-card-icon { width: 32px; height: 32px; display: grid; place-items: center; border-radius: var(--radius-3); color: var(--accent-11); background: var(--accent-a3); }
.github-success { color: var(--green-11); flex-shrink: 0; margin-top: 2px; }
.github-muted { color: var(--gray-10); flex-shrink: 0; margin-top: 2px; }
.github-security-note { padding: 14px 16px; border: 1px solid var(--gray-a5); border-radius: var(--radius-3); color: var(--gray-11); line-height: 1.7; }
@media (max-width: 520px) { .github-settings-header { flex-direction: column; } .github-settings-mark { width: 52px; height: 52px; } }
`;
