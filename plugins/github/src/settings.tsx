import { useEffect, useState } from "react";
import { Button, Flex, Heading, Text, TextField } from "@radix-ui/themes";
import type {
	GithubIdentityV0,
	TrustedJsHostV0,
} from "@amll-ttml-tool/plugin-sdk-js";
import { icon as githubIcon } from "../manifest.json";

export function describeIdentity(identity: GithubIdentityV0): string {
	switch (identity.status) {
		case "ok":
			return `已登录：${identity.profile.login}（ID: ${identity.profile.id}）`;
		case "missing-token":
			return "尚未登录 GitHub";
		case "invalid-token":
			return "PAT 无效或已过期";
		case "user-error":
			return `GitHub 接口返回错误：${identity.code}`;
		case "user-missing":
			return "GitHub 返回的用户信息无效";
		case "cancelled":
			return "操作已取消";
		case "network-error":
			return "无法连接 GitHub，请检查网络及插件离线开关";
	}
}

export function Settings({
	host,
	signal,
}: {
	host: TrustedJsHostV0;
	signal: AbortSignal;
}) {
	const [token, setToken] = useState("");
	const [message, setMessage] = useState("正在检查登录状态…");
	const [busy, setBusy] = useState(true);
	useEffect(() => {
		let active = true;
		void host.github
			.getIdentity()
			.then((result) => {
				if (active && !signal.aborted) {
					setMessage(describeIdentity(result));
					setBusy(false);
				}
			})
			.catch(() => {
				if (active) {
					setMessage("无法读取登录状态");
					setBusy(false);
				}
			});
		return () => {
			active = false;
		};
	}, [host, signal]);
	const run = async (action: () => Promise<GithubIdentityV0>) => {
		setBusy(true);
		try {
			const result = await action();
			if (!signal.aborted) setMessage(describeIdentity(result));
		} catch {
			if (!signal.aborted) setMessage("操作失败，无法读写本地凭据。请重试。");
		} finally {
			setToken("");
			setBusy(false);
		}
	};
	return (
		<Flex direction="column" gap="4" style={{ maxWidth: 640 }}>
			<Flex align="center" gap="3">
				<img src={githubIcon} width={40} height={40} alt="" />
				<Heading size="5">GitHub</Heading>
			</Flex>
			<Text as="p">
				使用 Personal Access Token 登录，供歌词提交与审阅等插件调用。
			</Text>
			<Text as="p" size="2">
				PAT
				由宿主保存在此设备的本地存储中（未加密），不写入插件数据或歌词文件。其他插件可通过接口使用当前账号发送请求，但不会获得
				PAT。仅身份查询无需额外仓库权限；提交时按目标仓库授予最小权限。
			</Text>
			<a
				href="https://github.com/settings/personal-access-tokens/new"
				target="_blank"
				rel="noreferrer"
			>
				在 GitHub 创建 PAT
			</a>
			<form
				onSubmit={(event) => {
					event.preventDefault();
					if (!busy && token.trim())
						void run(() => host.github.authenticate(token));
				}}
			>
				<Flex direction="column" gap="3">
					<label htmlFor="github-pat">Personal Access Token</label>
					<TextField.Root
						id="github-pat"
						type="password"
						autoComplete="off"
						spellCheck={false}
						value={token}
						onChange={(event) => setToken(event.target.value)}
						disabled={busy}
						placeholder="github_pat_… / ghp_…"
					/>
					<Flex gap="2" wrap="wrap">
						<Button type="submit" disabled={busy || !token.trim()}>
							验证并保存
						</Button>
						<Button
							type="button"
							variant="soft"
							disabled={busy}
							onClick={() => void run(() => host.github.getIdentity())}
						>
							刷新身份
						</Button>
						<Button
							type="button"
							variant="soft"
							color="red"
							disabled={busy}
							onClick={() =>
								void run(async () => {
									host.github.logout();
									return { status: "missing-token" };
								})
							}
						>
							退出并删除 PAT
						</Button>
					</Flex>
				</Flex>
			</form>
			<Text as="p" role="status" aria-live="polite">
				{message}
			</Text>
		</Flex>
	);
}
