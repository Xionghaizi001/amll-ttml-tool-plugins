# Metadata Editor

AMLL TTML Tool 外置元数据编辑器，插件 id：`builtin.metadata`。保留分类导航、字段校验、重复提示、平台链接、自定义键及拖放去重。通过公开 SDK 文档投影与 `setMetadata` 事务读写；无宿主源码/atom 依赖、无独立存储，撤销由宿主负责。

```sh
pnpm install
pnpm test
pnpm run pack
pnpm serve
```

仓库根目录 `../../vendor/` 保存公开 API/SDK/toolkit 的锁定 tarball；React/Radix 由宿主共享。`dist/plugins/store/<sha256>.zip` 同时用于商店与宿主 factory lock，源码和业务单元测试仅在本仓库维护。宿主中的真实 artifact 合同与 `tests/plugins/browser/metadata.browser-check.mjs` 覆盖消费、编辑和启停恢复。远端未发布，Tauri/macOS/Linux 与生产包尚未验收。

文件名推导、默认作者元数据和文件保存流程由宿主负责；Ruby 与分词不在本插件范围。许可证沿用上游 LICENSE。

支持元数据提供者注册及跨插件 CRUD API。在插件管理的“元数据提供者”设置页为各平台勾选一个或多个已注册来源后，对应 ID 才显示“获取元数据”；默认关闭，结果追加去重且可撤销。

开发接入见 [开发指南](docs/development-guide.md) 与 [接口类型](src/api.ts)。指南在构建时预渲染为 HTML，随插件包嵌入；可从设置页进入二级页面离线阅读，并导出原始 Markdown。未新增依赖。
