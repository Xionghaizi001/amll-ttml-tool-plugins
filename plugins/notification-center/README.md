# 通知中心

出厂通知插件，使用 SDK 的 `titleBarActions.registerView` 挂载右上角 popup，并以 `settingsPlacement: "root"` 提供一级通知设置。

默认显示一次性弹出通知并隐藏通知中心按钮；改为通知中心后显示右上角入口，只记录通知并提示未读数量。一级“通知”设置位于“个性化”与“关于”之间，可关闭应用或已声明通知权限的插件来源；关闭后两种显示方式均不展示该来源通知，并移除该来源已有记录。显示模式和来源开关保存到插件 KV，通知历史只保留在当前会话内（最多 100 条）。插件卸载或崩溃时，宿主回退到默认弹出通知。

所有插件通过 `host.ui.notify` 发送通知，必须在 manifest 中声明 `"ui.notify"`。未声明时宿主静默丢弃；开发插件会显示缺少权限的提示。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

需要包含通知路由、一级设置和标题栏槽位接口的新版宿主及随包 SDK。
