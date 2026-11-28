# GitHub (`github.auth`)

外置插件，提供 PAT 登录、当前 GitHub 身份及带凭据的 JSON POST。设置页在「插件管理器 → GitHub」。不加入宿主 factory lock，也不随应用内置。需要包含 `host.github`、`commands.execute` 与 manifest PNG icon 支持的新版宿主。

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

安装包和商店目录文件分别位于仓库根目录的 `dist/github-<版本号>.zip` 和 `dist/github-<版本号>.catalog.json`。图标从 GitHub 官方下载，原始文件及来源见 `assets/`，PNG 字节嵌入 manifest.icon 和设置页，不依赖远程图片。API/SDK/toolkit 均锁定于仓库根目录 `../../vendor/`，不依赖相邻源码。

## 登录与存储

输入 fine-grained PAT 或 classic PAT，点击「验证并保存」。成功调用 `/user` 后才替换旧凭据；失败保留原账号。宿主单独在本机 localStorage 保存 PAT（未加密），插件 KV、歌词文档、包快照和接口结果均不含 PAT。退出会删除凭据并取消在途请求。禁用/卸载删除设置页及命令并中断请求；账号凭据由宿主保留，重新启用或安装后可恢复，需清除时先退出账号。旧测试分支的设置不会自动读取或迁移。

仅身份查询不需要仓库写权限。提交/审阅调用者应告知用户目标仓库需要的最小 PAT 权限；本插件不根据登录成功推断仓库权限。trusted-js 是应用级代码，这些接口约束不是恶意代码沙箱。

## 调用接口

消费者 manifest 声明依赖：

```json
{ "dependencies": [{ "id": "github.auth", "version": "^1.0.0" }] }
```

通过公开 SDK 调用，不导入此插件源码，不接触 PAT：

```ts
import type { GithubIdentityV0 } from "@amll-ttml-tool/plugin-sdk-js";
import type { HostResult, HttpResponseV0 } from "@amll-ttml-tool/plugin-api";

const identity = await host.commands.execute("github.auth.getIdentity") as GithubIdentityV0;
if (identity.status === "ok") {
  console.log(identity.profile.login, identity.profile.id);
}
const result = await host.commands.execute("github.auth.post", {
  path: "/repos/OWNER/REPO/issues",
  body: { title: "歌词提交", body: "提交内容" },
}) as HostResult<HttpResponseV0>;
if (!result.ok) throw new Error(result.error.message);
if (!result.value.ok) throw new Error(`GitHub HTTP ${result.value.status}`);
const response = JSON.parse(result.value.body);
```

身份结果区分 `ok`、`missing-token`、`invalid-token`、`user-error`（含 HTTP code）、`user-missing`、`network-error` 和 `cancelled`。每次查询访问 `/user`，不会把旧缓存误报为当前身份。

POST 仅接受 `api.github.com` 下的相对 REST 路径，禁止绝对 URL、查询串、fragment、百分号编码及点路径。请求体为 JSON，最多 1 MiB UTF-8，响应最多 8 MiB，30 秒超时；继承插件离线开关，禁止 cookies、重定向和自动重试。支持创建 issue、PR、评论等 POST 路由；PUT/PATCH/DELETE、任意地址代理和审阅业务权限判断不在本插件范围。

HTTP 401/403/422 等仍返回 `ok: true` 的传输结果，调用者检查内层 `value.ok/status`。传输失败返回 `ok: false`，存储故障、参数形状错误或提供者停用会拒绝调用。超时/取消可能发生在 GitHub 已经提交之后，调用者必须核对远端结果，不能盲目重试。卸载提供者会中断网络；卸载调用者只阻止向已失效调用者返回成功，不保证撤回服务端动作。

## 验证范围

插件测试覆盖设置页/接口注册与清理、POST 参数透传、身份文案、PNG 打包及 manifest 校验。宿主测试覆盖凭据持久化、失败保留旧凭据、域名/请求预算、离线、卸载与真实 registry 调用。未使用真实 PAT 做在线写入验收。
