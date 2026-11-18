# Lyric Formats

SDK-only 的独立 trusted-js 插件（`builtin.formats`），自宿主外置 LRC、ESLyRiC、QRC、YRC 与 Lyricify Syllable 的导入/导出 provider。宿主根据 provider 自动派生“文件 → 导入歌词/导出歌词”菜单项与 Ctrl+O/拖放的扩展名匹配；TTML（宿主原生）、ASS 导出与 LRCLIB 导入仍在宿主。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

Node 24+。API、SDK 与工具链使用仓库根目录 `../../vendor/` 中的固定 tarball，工具链需包含放宽后的 `$/` 产物检查（正则结尾锚点不再误报）。插件 formatId 带插件命名空间（`builtin.formats.lrc` 等），派生命令 id 随之变为 `core.formats.import.builtin.formats.lrc`。LRC 解析与宿主 LRCLIB 使用的解析规则相同（同时间戳的第 2/3 行读作翻译/音译），其余格式来自 `@applemusic-like-lyrics/lyric@1.0.2`；导出时间四舍五入到整毫秒。

产物打包了第三方代码：`@applemusic-like-lyrics/lyric`（AGPL-3.0-only）与 `pako`（MIT/Zlib）。发布前需为本仓库确定与之兼容的许可证并附带声明。`dist/plugins/store/<sha256>.zip` 即宿主 `factory-plugins.lock.json` 锁定的出厂副本。远端仓库与静态商店尚未配置。
