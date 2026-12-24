import { useEffect, useState } from "react";
import {
	Avatar,
	Box,
	Button,
	Callout,
	Card,
	Checkbox,
	Flex,
	Heading,
	Tabs,
	Text,
	TextArea,
	TextField,
} from "@radix-ui/themes";
import type { TrustedJsHostV0 } from "@amll-ttml-tool/plugin-sdk-js";
import {
	clearAccount,
	readAccount,
	saveAccount,
	type NeteaseAccount,
} from "./account";
import { NeteaseAuth, normalizeCookie } from "./client";

const errorText = (error: unknown) =>
	error instanceof Error ? error.message : String(error);

export function Settings({
	host,
	signal,
}: {
	host: TrustedJsHostV0;
	signal: AbortSignal;
}) {
	const t = host.i18n.t;
	const [account, setAccount] = useState<NeteaseAccount | null>(null);
	const [busy, setBusy] = useState(true);
	const [risk, setRisk] = useState(false);
	const [phone, setPhone] = useState("");
	const [captcha, setCaptcha] = useState("");
	const [cookie, setCookie] = useState("");
	const [countdown, setCountdown] = useState(0);
	const [sendingCaptcha, setSendingCaptcha] = useState(false);
	const notify = (level: "success" | "warning" | "error" | "info", message: string) =>
		!signal.aborted && host.ui.notify({ level, message });

	useEffect(() => {
		readAccount(host)
			.then((value) => !signal.aborted && setAccount(value))
			.catch((error) => notify("warning", t("storage.failed", { message: errorText(error) })))
			.finally(() => !signal.aborted && setBusy(false));
	}, [host, signal]);

	useEffect(() => {
		if (countdown <= 0) return;
		const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
		return () => clearTimeout(timer);
	}, [countdown]);

	const run = async (action: () => Promise<void>, failure: string) => {
		setBusy(true);
		try {
			await action();
		} catch (error) {
			notify("error", t(failure, { message: errorText(error) }));
		} finally {
			if (!signal.aborted) setBusy(false);
		}
	};
	const login = async (next: NeteaseAccount) => {
		await saveAccount(host, next);
		if (signal.aborted) return;
		setAccount(next);
		setPhone("");
		setCaptcha("");
		setCookie("");
		notify("success", t("login.success", { name: next.profile.nickname }));
	};

	const sendCaptcha = async () => {
		if (sendingCaptcha) return;
		setSendingCaptcha(true);
		try {
			await NeteaseAuth.sendCaptcha(host, phone.trim());
			notify("success", t("captcha.sent"));
			if (!signal.aborted) setCountdown(60);
		} catch (error) {
			notify("error", t("captcha.failed", { message: errorText(error) }));
		} finally {
			if (!signal.aborted) setSendingCaptcha(false);
		}
	};
	const phoneLogin = () =>
		run(
			async () => login(await NeteaseAuth.loginByPhone(host, phone.trim(), captcha.trim())),
			"login.failed",
		);
	const cookieLogin = () =>
		run(async () => {
			const normalized = normalizeCookie(cookie);
			if (!normalized) throw new Error(t("cookie.invalid"));
			const profile = await NeteaseAuth.checkCookie(host, normalized);
			await login({ cookie: normalized, profile });
		}, "login.failed");
	const refresh = () =>
		run(async () => {
			if (!account) return;
			try {
				const profile = await NeteaseAuth.checkCookie(host, account.cookie);
				await saveAccount(host, { ...account, profile });
				if (!signal.aborted) setAccount({ ...account, profile });
				notify("success", t("refresh.ok"));
			} catch (error) {
				notify("warning", t("refresh.expired", { message: errorText(error) }));
			}
		}, "login.failed");
	const logout = () =>
		run(async () => {
			await clearAccount(host);
			if (!signal.aborted) setAccount(null);
			notify("info", t("logout.done"));
		}, "storage.failed");

	const locked = busy || !risk;
	return (
		<Flex direction="column" gap="4" p="5" style={{ maxWidth: 640, margin: "0 auto" }}>
			<Box>
				<Heading size="6">{t("title")}</Heading>
				<Text as="p" size="2" color="gray" mt="2">
					{t("settings.desc")}
				</Text>
			</Box>
			<Card size="2">
				<Flex align="center" gap="3" wrap="wrap">
					{account ? (
						<>
							<Avatar
								size="3"
								radius="full"
								src={account.profile.avatarUrl}
								fallback={account.profile.nickname.slice(0, 1) || "?"}
							/>
							<Box style={{ flex: 1, minWidth: 0 }}>
								<Text as="div" size="2" weight="medium">
									{account.profile.nickname}
								</Text>
								<Text as="div" size="1" color="gray">
									UID: {account.profile.userId}
								</Text>
							</Box>
							<Button variant="soft" disabled={busy} onClick={() => void refresh()}>
								{t("refresh")}
							</Button>
							<Button variant="soft" color="red" disabled={busy} onClick={() => void logout()}>
								{t("logout")}
							</Button>
						</>
					) : (
						<Text size="2" color="gray">
							{busy ? t("checking") : t("notLoggedIn")}
						</Text>
					)}
				</Flex>
			</Card>
			{!account && !busy && (
				<Card size="2">
					<Callout.Root color="orange" size="1" mb="3">
						<Callout.Text>{t("risk.text")}</Callout.Text>
					</Callout.Root>
					<Text as="label" size="2" mb="3" style={{ display: "flex", gap: 8 }}>
						<Checkbox checked={risk} onCheckedChange={(value) => setRisk(value === true)} />
						{t("risk.confirm")}
					</Text>
					<Tabs.Root defaultValue="phone">
						<Tabs.List>
							<Tabs.Trigger value="phone">{t("tab.phone")}</Tabs.Trigger>
							<Tabs.Trigger value="cookie">Cookie</Tabs.Trigger>
						</Tabs.List>
						<Box pt="3">
							<Tabs.Content value="phone">
								<Flex direction="column" gap="3">
									<TextField.Root
										placeholder={t("phone.placeholder")}
										inputMode="numeric"
										value={phone}
										onChange={(event) => setPhone(event.currentTarget.value)}
									/>
									<Flex gap="2">
										<TextField.Root
											style={{ flex: 1 }}
											placeholder={t("captcha.placeholder")}
											inputMode="numeric"
											value={captcha}
											onChange={(event) => setCaptcha(event.currentTarget.value)}
										/>
										<Button
											variant="soft"
											style={{ minWidth: 96 }}
											disabled={locked || sendingCaptcha || countdown > 0 || !phone.trim()}
											onClick={() => void sendCaptcha()}
										>
											{countdown > 0 ? `${countdown}s` : t("captcha.send")}
										</Button>
									</Flex>
									<Button
										disabled={locked || !phone.trim() || !captcha.trim()}
										onClick={() => void phoneLogin()}
									>
										{t("login")}
									</Button>
								</Flex>
							</Tabs.Content>
							<Tabs.Content value="cookie">
								<Flex direction="column" gap="3">
									<Text size="1" color="gray">
										{t("cookie.hint")}
									</Text>
									<TextArea
										rows={4}
										spellCheck={false}
										placeholder="MUSIC_U=...;"
										value={cookie}
										onChange={(event) => setCookie(event.currentTarget.value)}
									/>
									<Button disabled={locked || !cookie.trim()} onClick={() => void cookieLogin()}>
										{t("cookie.verify")}
									</Button>
								</Flex>
							</Tabs.Content>
						</Box>
					</Tabs.Root>
				</Card>
			)}
			<Text size="1" color="gray">
				{t("storage.note")}
			</Text>
		</Flex>
	);
}
