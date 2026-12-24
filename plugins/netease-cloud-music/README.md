# NetEase Cloud Music (`provider.NeteaseCloudMusic`)

外置插件，作者 xionghaizi001。把测试分支（`amll-ttml-tool-test`）宿主内的网易云音乐功能改写为插件：

- **登录**：「插件管理器 → 网易云音乐」设置页，支持手机号验证码和 Cookie（含 `MUSIC_U`）两种方式。登录前须勾选风险确认。只在插件 KV 保存 `MUSIC_U` 与公开资料（未加密），不写入歌词文件。
- **获取音频**：在左下角音频入口选择网易云音乐，使用文档中的 `ncmMusicId`，或输入数字 ID、`https://music.163.com/song?id=123` 链接。支持标准、高质量、无损和 Hi-Res，未指定音质时默认请求无损，下载进度显示在通知中。宿主负责处理路由和会话加载。
- **元数据提供者**：向 Metadata Editor（`builtin.metadata`，可选依赖）注册 `provider.NeteaseCloudMusic.metadata`，平台 `ncmMusicId`。返回 `musicName`（曲名、别名、译名）、`artists`、`album` 及歌词署名行（作词/作曲/制作人等映射到 TTML 键）。在「元数据提供者」设置页勾选后，编辑器中 ncmMusicId 行才出现「获取元数据」。Metadata Editor 未启用或重启后，需要重新启用本插件来重新注册。

接口经第三方代理 `https://ncmapi.bikonoo.com`，音频来自 `*.music.126.net`。Web 端受 CORS 约束，建议使用桌面端。

需要提供 `host.network.download` 和 `host.audio.registerProvider` 的宿主。构建使用 API 0.1.3 和 SDK 0.1.4。

已移除旧文件菜单和 `provider.NeteaseCloudMusic.loadAudio` 命令。其他插件可以通过宿主统一获取并加载，省略 `providerId` 即由宿主选择提供者。仅获取文件时使用 `host.audio.fetch({ source })`。

```ts
const source = { kind: "platform-track", platformId: "com.netease.music", trackId: "123" } as const;
if (host.audio.acquire) {
  const result = await host.audio.acquire({
    source,
    providerId: "provider.NeteaseCloudMusic.audio",
    steps: ["fetch", "load"],
  });
  if (!result.ok) throw new Error(result.error.message);
}
```

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

## 与测试分支的差异

- 不再使用 IndexedDB 音频缓存：每次加载都重新下载。
- 不再自动后台校验登录状态，改为设置页「检查状态」按钮；接口失败时通知中会显示原因。
- 「音频代理服务器」设置属于歌词站功能，不在本插件范围。
- 旧分支 localStorage 中的 `neteaseCookie` / `neteaseUser` 不会迁移，需重新登录。

## 限制

单次下载超时上限为 120 秒，响应上限 256 MiB；网速较慢时 lossless 文件可能超时。SDK 0.1.4 的网络请求不接受取消信号，取消后丢弃已发起请求的结果并停止后续步骤。未使用真实账号做在线验收，测试使用 MockTrustedJsHost 脚本化响应。
