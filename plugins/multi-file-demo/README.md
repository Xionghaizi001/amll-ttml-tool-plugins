# 多文件热重载示例插件

这是 `amll-ttml-tool-plugin-hot-reload-demo` 的多文件版本。入口仍然是
`src/plugin.ts`，但实现拆分到多个模块，用来验证 toolkit 的相对模块打包、
递归监听和宿主插件级热重载。

## 文件结构

```text
src/
  plugin.ts       # definePlugin() 元数据和 activate 入口
  config.ts       # 可编辑的演示标签和失败开关
  commands.ts     # 命令、菜单和延迟任务
  instance.ts     # 每次激活的实例状态与清理逻辑
tests/****
  plugin.test.ts  # SDK 合同和多文件行为测试
```

## 运行

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

在宿主“设置 → 插件 → 开发模式”选择仓库根目录的 `dist/multi-file-demo-<版本号>/`，确认开发授权并
保持热重载开启。可以分别编辑 `src/config.ts`、`src/commands.ts` 或
`src/instance.ts`；工具链会监听整个 `src/`，成功编译后宿主只重载这个插件。

## 手工检查

1. “工具”菜单出现三项 `[多文件热重载 v1]` 操作。
2. 修改 `src/config.ts` 的 `DEMO_LABEL` 为 `v2` 并保存；菜单应只剩 v2，旧命令和
   旧的 document 监听器不应残留。无需修改 version，也不会再次请求开发授权。
3. 点击“计数 +1”；模块闭包计数从 1 重新开始，但 KV 累计值和当前文档保留。
4. 点击延迟通知后立即修改任意源码；旧实例的 5 秒通知应被取消。
5. 将 `FAIL_ACTIVATION` 改为 `true`，保存后应看到失败通知且 v1 菜单仍可用；改回
   `false` 后再次保存即可恢复。
6. 在任意 `src/*.ts` 制造语法错误，终端应报告编译失败而 `dist/multi-file-demo-<版本号>/` 保留上一版；
   修复后自动恢复。

## 验证和打包

```powershell
pnpm test
pnpm run pack
```

正式安装包位于仓库根目录的 `dist/multi-file-demo-<版本号>.zip`。
