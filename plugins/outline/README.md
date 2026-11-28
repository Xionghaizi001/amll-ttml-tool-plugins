# 大纲插件

AMLL TTML Tool 独立出厂插件，id：`builtin.outline`，侧栏：`builtin.outline.sidebar`。

保留歌词列表、背景行共享编号、对唱对齐、空行提示、选区高亮和全部原有翻译；使用公开 `host.document` / `host.selection` 订阅及 `host.editor` 复用多选、跳转、拖拽排序/复制、撤销与完整行右键菜单。宿主中不再保留大纲列表实现。

## 本地构建

`pnpm install --frozen-lockfile`，然后 `pnpm test`、`pnpm run pack`。安装包和商店目录文件分别位于仓库根目录的 `dist/outline-<版本号>.zip` 和 `dist/outline-<版本号>.catalog.json`。`pnpm run serve` 会打印本地 catalog URL。React 由宿主共享，无宿主内部路径依赖，构建 guard 检查依赖边界。

依赖的 SDK/工具链 tarball 已固定在仓库根目录 `../../vendor/`。SDK 源码真相源是宿主 packages；更新后先在宿主构建 API/SDK，再同步 toolkit/vendor 并打包 toolkit，把三份 tarball 放入插件仓库根目录 vendor 后更新 lock。SDK 仍为 0.1.0 开发快照，本插件需要 2026-10-27 新增的 host.editor 端口，不能安装到未开放这些接口的旧宿主。

## 出厂交付

宿主仅复制本项目生成的 ZIP 到 vendor/plugin-store，并更新 factory-plugins.lock.json 的版本和 SHA-256；运行宿主 catalog 构建收集，插件源代码不参与宿主编译。禁用/卸载自动删除贡献与订阅并取消正在进行的拖拽，重新启用恢复侧栏。旧 outline 侧栏配置由宿主迁移。

宿主 tests/plugins/browser/outline.browser-check.mjs 提供真实页面回归；原生 WebView、macOS/Linux 及远端商店发布仍需验收。
