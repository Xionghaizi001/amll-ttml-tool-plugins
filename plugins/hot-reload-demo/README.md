# 热重载测试插件

由本工作区 toolkit 的 trusted-js 模板创建，仅使用公开 SDK，不修改歌词。

## 运行

在本文件夹打开终端：

```powershell
pnpm dev
```

首次运行前执行 `pnpm install --frozen-lockfile`。脚本使用仓库根目录 `../../vendor/` 中固定版本的工具包，无需相邻的 toolkit 源码；宿主需要支持插件开发模式。

在宿主“设置 → 插件 → 开发模式”选择仓库根目录的 `dist/hot-reload-demo-<版本号>/`，确认开发授权并保持热重载开启。可关闭设置页继续操作。使用支持目录选择的 Chrome / Edge；刷新页面后需重新选择。

## 手工检查

1. 打开“工具”菜单，应看到三项 [热重载 v1] 操作。点击“查看实例与文档”查看实例标记和歌词行数。
2. 点击“计数 +1”两次。在 src/plugin.ts 把 DEMO_LABEL 从 v1 改为 v2 并保存。约 3–5 秒后，菜单应只有三项 v2 操作，没有残留 v1 项，也不再次弹授权。
3. 再点“计数 +1”：闭包计数从 1 开始，KV 累计继续增长。打开的歌词和编辑状态保留。KV 在多次测试间也保留，初始值不一定为 0。
4. 点击“5 秒后通知”，立即修改标签并保存，或点击设置中的“立即重载”。重载完成后不应出现旧实例的“延迟任务完成”通知。
5. 开发者工具 Console 过滤 hot-reload-demo：每次重载依次看到旧实例 abort、cleanup 和新实例 activate。手工修改歌词，每次文档变更应只有当前实例的 document.changed 日志。
6. 将 FAIL_ACTIVATION 改为 true 并保存：显示失败通知，旧版本菜单仍可用；再改回 false 恢复正常重载。
7. 故意制造 TypeScript 语法错误并保存：终端报告编译失败，旧插件仍可用。修复并保存后自动恢复。
8. 关闭“热重载”再改标签：不会自动替换；“立即重载”仍可手工更新。重新开启可继续监听。

无需修改 version。保持 id/runtime 不变；没有根 manifest，构建时从 definePlugin() 元数据生成。回退会重新激活旧模块，闭包计数也会重置。

## 验证和打包

```powershell
pnpm test
pnpm run pack
```

正式安装包位于仓库根目录的 `dist/hot-reload-demo-<版本号>.zip`。测试结束后将 FAIL_ACTIVATION 恢复为 false 再打包。
