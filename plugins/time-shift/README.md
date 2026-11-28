# Time Shift

SDK-only 的独立 trusted-js 插件。源码在 `src/`，插件测试在 `tests/`；宿主仅消费 ZIP。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
pnpm serve
```

Node 24+。API、SDK 和工具链使用仓库根目录 `../../vendor/` 中的固定 tarball；正式发布可将本地附件路径替换为相同版本 Release URL，不需要宿主源码。测试覆盖表单、逐行/逐词/Ruby 时间平移、单事务撤销，以及 SDK 的权威协议合同。

将仓库根目录下的 `dist/time-shift-<版本号>.catalog.json` 和 `dist/time-shift-<版本号>.zip` 放在静态商店的同一目录即可发布。每个版本仅保留一个 artifact，CI 再次构建校验摘要一致。宿主 `factory-plugins.lock.json` 锁定相同 ZIP；宿主保留对这个 artifact 的真实文档事务/撤销验收。

版本政策：API v0 使用精确 SDK 产物；破坏性变化按 SDK → 插件 → 宿主锁定文件的顺序协调发布。发布 tag 必须匹配 manifest 版本。远端仓库/静态源尚需配置；本地模板、构建和测试已可独立运行。
