# LRCLIB Import

出厂插件 `builtin.lrclib`，作为 `amll-ttml-tool-plugins/plugins/lrclib` 子包独立构建与发布。

保留搜索、歌词预览、同时间戳翻译/音译、纯文本回退、括号背景人声提取及可选自动分词。所有网络请求经 `host.network.request`，遵守宿主离线开关；仅访问公开 LRCLIB 搜索接口，不持有凭据，也不默认重试。API 返回先校验结构，兼容 name/trackName。

业务只依赖公开 API/SDK 与宿主共享 React/Radix；`host.segmentation` 使用宿主当前分词设置，算法尚在宿主，无外置分词插件依赖。`host.project.importDocument` 负责未保存确认、单次撤销、项目身份、默认作者、元数据文件名及选区清理。异步分词期间文档变化/卸载会取消导入；禁用移除命令/菜单/对话框并取消在途网络。搜索结果仅在当前对话框保存，重新启用恢复功能入口。

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

安装包和商店目录文件分别位于仓库根目录的 `dist/lrclib-<版本号>.zip` 和 `dist/lrclib-<版本号>.catalog.json`。宿主仅消费 `factory-plugins.lock.json` 锁定 ZIP，无源码目录依赖。发布标签使用 `lrclib/v<版本号>`，由根仓库 CI 识别。

测试在 `tests/lrclib.test.ts`；真实宿主合同在宿主 `tests/plugins/trusted/migrated-artifacts.test.ts`。浏览器步骤：在宿主启动 Vite 后运行 `node tests/plugins/browser/lrclib.browser-check.mjs http://127.0.0.1:5191/`，使用隔离 Chrome 会话和拦截的 LRCLIB 响应验证真实请求链路/UI，不请求远端服务。2026-11-09 真实 Chrome 经共享网络端口请求远端 LRCLIB 返回 HTTP 200、20 条结果；桌面原生 WebView/CORS 与生产包运行仍需实机验收。
