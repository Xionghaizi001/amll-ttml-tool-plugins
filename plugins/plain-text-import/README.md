# Plain Text Import

SDK-only 的独立 trusted-js 插件，自宿主“文件 → 导入歌词 → 从纯文本导入”外置，入口位于“文件”菜单的插件区。以宿主同款 Radix 组件的 `dialog-view`（`size: "full"`）还原迁出前布局：左侧等宽大文本框，右侧两列设置（翻译/音译分行方式、单词分隔符、背景/对唱前缀与空拍符号，依赖项禁用而非隐藏）；选项保存在插件 KV，文本仅在本次会话内保留。

导入经 `host.project.importDocument` 提交：未保存修改时由宿主确认，按“打开文件”的语义分配项目 ID、默认作者元数据并清空选区，整次替换为一个可撤销事务。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

Node 24+。API、SDK 与工具链使用仓库根目录 `../../vendor/` 中的固定 tarball，需包含 `project.importDocument` 与 dialog-view `size` 的 SDK；`@radix-ui/themes` 3.3.0、React 19.2.7 仅作开发依赖，运行时由宿主 import map 提供。文案位于 `strings/strings.json`（由宿主原有 11 种语言迁入）。仓库根目录下的 `dist/plain-text-import-<版本号>.zip` 即宿主 `factory-plugins.lock.json` 锁定的出厂副本。旧宿主对话框的 localStorage 选项不迁移。远端仓库与静态商店尚未配置。
