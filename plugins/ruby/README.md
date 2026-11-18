# Ruby Editor

AMLL TTML Tool 外置注音编辑器（`builtin.ruby`）。保留简洁/高级词块原位编辑、自适应输入宽度、退格合并、批量应用、自动注音、注音分词、`|` 快捷输入和每个项目首次添加警告。文档修改通过公开 SDK 单事务提交，异步分词/批量应用检查原 revision；插件禁用不会删除已有注音或影响原生保存/同步打轴。

已合入上游 `45494a142508c2a6876868213e87d3b0d423177e`：跳过 Latin 歌词、忽略假名标点、最后项删除后清除结构；原生导出的空白/纯标点清洗仍在宿主。

```sh
pnpm install
pnpm test
pnpm run pack
pnpm serve
```

仓库根目录 `../../vendor/` 为本次新增 word-editor、host.segmentation 和 ruby:null 支持的公开 API/SDK/toolkit tarball。视图只收 PluginWordV0/layout，不访问宿主 Jotai/内部类型；分词复用 `host.segmentation` 当前配置，无私有导入或复制分词实现。共享算法当前仍在宿主，后续分词插件化后再声明依赖并切换 provider。警告状态仅保留到本次激活结束，不存储歌词副本。

产物 `dist/plugins/store/<sha256>.zip` 与宿主 factory lock 一致；宿主真实 artifact 合同及 `tests/plugins/browser/ruby.browser-check.mjs` 验证消费与启停。远端尚未发布；Tauri/macOS/Linux 和生产安装包未验收。许可证沿用上游 LICENSE。
