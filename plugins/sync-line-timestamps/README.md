# Sync Line Timestamps

SDK-only 的独立 trusted-js 插件，自宿主“工具 → 同步行时间戳”外置。确认后按每行首尾单词设置行起止时间；紧随其后的背景行会扩展前一行的范围；无单词的行保持不变。整次修改为一个可撤销事务。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

Node 24+。API、SDK 与工具链使用仓库根目录 `../../vendor/` 中的固定 tarball。文案位于 `strings/strings.json`（由宿主原有 11 种语言迁入），打包为 `resources/strings/strings.json`，可被语言包覆盖。仓库根目录下的 `dist/sync-line-timestamps-<版本号>.zip` 即宿主 `factory-plugins.lock.json` 锁定的出厂副本；宿主保留该 artifact 的真实宿主验收测试。远端仓库与静态商店尚未配置。
