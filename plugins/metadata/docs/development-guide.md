# Metadata Editor 插件开发指南

## 1. 使用与接入

启用 Metadata Editor 后，在插件管理侧栏打开“元数据提供者”。每个平台默认不勾选来源，只有显式选择当前已注册、支持该平台的来源，编辑器对应 ID 行才显示“获取元数据”。空值或无效 ID 不可获取，请求期间显示加载状态。

支持 ncmMusicId、qqMusicId、spotifyId、appleMusicId；ISRC 和歌词作者 GitHub 字段不是这四个音乐平台 ID。插件不自带任何远端来源，也不要求网络权限；网络请求及相应 capability 由提供者负责。

通过命令获取接口对象：

```ts
import type { MetadataApiV1 } from "./metadata-api";

const api = await host.commands.execute("builtin.metadata.getApi") as MetadataApiV1;
if (api.version !== 1) throw new Error("Unsupported metadata API");
```

将本插件 src/api.ts 复制为消费插件的 metadata-api.ts 可获得类型；类型导入不会把实现打入消费插件。getApi 不接收参数，返回同进程接口对象，不能序列化或传给 Worker。不要把回调或 AbortSignal 作为 commands.execute 的 JSON 参数传入。

宿主不会根据本插件 API 自动排序激活，也没有公开的通用插件激活事件。Metadata Editor 必须先启用；命令缺失/禁用时 execute 拒绝，消费方应捕获并以 warning 级别提示用户启用后重试，不应因此中断插件的其他功能。Metadata Editor 重启会清空注册，旧 API 失效；来源插件须重新获取 API 并注册（例如重新启用来源插件）。不要永久缓存失效接口。

## 2. 元数据增删改查

所有操作面向当前文档，只操作元数据，不替换歌词行。key 为非空字符串（保留原文），values 为 string[]，允许空数组和空字符串；与编辑器一样支持自定义键。读取返回独立副本。

| 方法 | 返回值与语义 |
| --- | --- |
| read() | { revision, metadata: { key, values }[] } |
| create(key, values, expectedRevision?) | 新增整个键；已存在则抛异常 |
| update(key, values, expectedRevision?) | 替换指定键的全部值；不存在则抛异常 |
| delete(key, expectedRevision?) | 删除整个键；不存在则抛异常 |
| registerProvider(provider) | 返回 { dispose() }，见下节 |

写入同步返回宿主 HostResult<ApplyEditResult>，一次调用是一条可撤销事务。必须判断 result.ok，失败读取 result.error.code/message。参数非法、键存在性不符合要求或 API 已卸载则抛异常。传入 expectedRevision 可防止基于旧快照覆盖新编辑；不传时以调用瞬间的 revision 写入。

```ts
const snapshot = api.read();
const existing = snapshot.metadata.find(entry => entry.key === "musicName");
const result = existing
  ? api.update("musicName", ["新曲名"], snapshot.revision)
  : api.create("musicName", ["新曲名"], snapshot.revision);
if (!result.ok) host.ui.notify({ level: "warning", message: result.error.message });

const current = api.read();
if (current.metadata.some(entry => entry.key === "custom")) {
  const removed = api.delete("custom", current.revision);
  if (!removed.ok) throw new Error(removed.error.message);
}
```

这些方法属于 trusted-js 同进程合作接口，不是权限隔离边界。事务归属 builtin.metadata；调用方名称不会自动传递到宿主事务来源中。读取或写入无需在设置页选择来源；来源选择只控制获取按钮。

## 3. 注册元数据提供者

元数据提供者可以只是插件的一部分功能，不要求开发或安装独立的提供者插件。已有插件可在注册自身其他功能时同时调用 registerProvider；接入暂时不可用时显示警告，保留其余功能正常运行。

```ts
import type { TrustedJsActivationContextV0 } from "@amll-ttml-tool/plugin-sdk-js";
import type { MetadataApiV1 } from "./metadata-api";

export async function activate({ host, pluginId, signal }: TrustedJsActivationContextV0) {
  try {
    const api = await host.commands.execute("builtin.metadata.getApi") as MetadataApiV1;
    if (api.version !== 1) throw new Error("Unsupported metadata API");
    const registration = api.registerProvider({
      id: `${pluginId}.catalog`,
      title: "示例元数据源",
      platforms: ["ncmMusicId", "qqMusicId"],
      signal,
      async fetch({ platform, id, signal: requestSignal }) {
        requestSignal.throwIfAborted();
        // 演示返回结构；实际实现应在此查询自己的数据源并校验响应。
        return [
          { key: "musicName", values: ["示例曲名", "别名"] },
          { key: "artists", values: ["歌手 A", "歌手 B"] },
          { key: platform, values: [id] },
        ];
      },
    });
    return () => registration.dispose();
  } catch (error) {
    if (!signal.aborted) host.ui.notify({
      level: "warning", message: "元数据接入暂不可用，请启用 Metadata Editor 后重试", detail: String(error),
    });
  }
}
```

| 字段 | 合同 |
| --- | --- |
| id | 稳定且唯一；建议 <pluginId>.<source>，各段由字母、数字、下划线、连字符组成，至少两段；重复注册拒绝 |
| title | 非空显示名称 |
| platforms | 非空受支持平台数组；一个来源可支持多个平台 |
| signal | 必须使用来源插件 activate 的 AbortSignal；卸载自动注销 |
| fetch | 接收 { platform, id, signal }，返回 Promise<{ key, values }[]> |

手动 dispose 幂等，立即注销来源；提供者卸载、Metadata Editor 卸载时也会注销。请求信号合并双方生命周期和 30 秒超时；即使提供者忽略取消，超时或卸载也会结束等待，迟到结果不会写入。提供者仍应尊重 signal，以停止不必要的请求。不要在 fetch 中自行写当前文档，应只返回数据。

返回键必须唯一且非空，值必须全部为字符串。每个来源的响应先完整校验，非法响应不会部分写入。值会 trim、去除空值并按键追加去重，保留已有的非空值及未涉及的键；已有值同时规范化、去重。点击获取时并行请求全部已勾选且可用的来源，按勾选顺序合并成功响应并去重，所有有效返回项在一个事务中写入，可一次撤销。单个来源失败或卸载不影响其他有效来源；部分成功时显示 warning 通知，全部失败则不写入，并由编辑器显示 warning 通知。返回 [] 不增加字段。

请求开始时记录文档 revision 和项目 ID，完成时检查当前来源及项目，再使用 expectedRevision 提交。期间文档编辑、切换项目、修改该平台勾选项或 Metadata Editor 卸载均不会覆盖新数据。注销、卸载或超时的来源结果会被丢弃；请求未能完成的提示以 warning 级别显示，用户可重新获取。并发请求基于旧 revision 的后续提交同样会被拒绝。

## 4. 来源设置与存储

每个平台可勾选多个来源，也可全部取消勾选以隐藏获取按钮。选项仅包含实时注册并声明支持该平台的来源，注册本身不会自动选中。设置写入 host.storage.kv 的 providers.v1，每个平台保存来源 ID 数组；旧版单个字符串会自动读取为单项数组，下次保存时写入新格式；保存成功后更新 UI，失败显示 warning 通知并保留先前选择。

已保存来源暂时缺席时，UI 保留带警告状态的勾选项，可以取消勾选。该来源重新注册后恢复使用；只要该平台还有一个已勾选的可用来源，获取按钮就保持显示。设置不存入歌词文件，也不参与文档撤销。存储读取失败会通知并使用默认关闭状态。

## 5. 本地开发与验收

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
pnpm serve
```

使用 vendor/ 锁定的 API/SDK/toolkit，不直接导入宿主源码。React 和 Radix 由宿主共享。pack 生成 dist/plugins/catalog.json 与内容寻址 ZIP；build、test、pack 会先运行 scripts/render-docs.mjs，将 Markdown 预渲染为 HTML；原始 Markdown 同时随包保存供导出，不引入 Markdown 运行时依赖。渲染器仅支持本文使用的标题、段落、行内代码、代码块和表格，扩展语法时需同步渲染器及测试。

验收重点：默认隐藏按钮；注册和设置选择后仅对应平台出现；空 ID 禁用；获取结果追加去重且可一次撤销；来源卸载即时隐藏；读取/保存失败通知；请求期间编辑或切换项目不覆盖；非法响应不产生部分写入；设置页文档离线可读。自动化测试不等同于真实第三方服务、Tauri 或各操作系统验收。
