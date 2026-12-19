# Plugins

AMLL TTML Tool 插件源码总仓库。每个 `plugins/<名称>/` 都是独立的 pnpm 项目，保留自己的依赖、锁文件、版本、测试和安装包；修改一个插件不要求发布其他插件。

## 插件目录

| 目录 | 用途 |
| --- | --- |
| [floating-preview](plugins/floating-preview) | 可拖动、缩放的歌词预览浮窗 |
| [formats](plugins/formats) | 歌词格式支持 |
| [github](plugins/github) | GitHub PAT 登录、身份查询与带凭据 POST（非内置） |
| [hot-reload-demo](plugins/hot-reload-demo) | 热重载示例 |
| [lrclib](plugins/lrclib) | LRCLIB 搜索、预览与导入 |
| [lyric-i18n](plugins/lyric-i18n) | TTML 多语言翻译、音译与逐字音译（出厂插件） |
| [linter](plugins/linter) | 实时歌词检查、离线英语词典、可配置等级（非内置） |
| [metadata](plugins/metadata) | 元数据工具 |
| [metronome](plugins/metronome) | 节拍器 |
| [notification-center](plugins/notification-center) | 右上角通知中心、通知显示设置（出厂插件） |
| [multi-file-demo](plugins/multi-file-demo) | 多文件插件示例 |
| [netease-cloud-music](plugins/netease-cloud-music) | 网易云音乐登录、按 ID 加载音频、元数据提供者（非内置） |
| [outline](plugins/outline) | 歌词大纲 |
| [plain-text-import](plugins/plain-text-import) | 纯文本导入 |
| [playback-follow](plugins/playback-follow) | 自动翻页与行高亮 |
| [ruby](plugins/ruby) | 注音工具 |
| [segmentation](plugins/segmentation) | 分词工具 |
| [sync-line-timestamps](plugins/sync-line-timestamps) | 行时间戳同步 |
| [time-shift](plugins/time-shift) | 时间平移 |
| [word-tools](plugins/word-tools) | 词级工具 |

toolkit 和 KRL 不包含在本仓库。所有插件通过仓库根目录 `vendor/` 中同一份固定版本的工具包、API 和 SDK 构建，避免每个插件重复提交 tarball。商店服务独立部署，不包含在本仓库。

调用 `host.ui.notify` 的插件必须在 `manifest.json` 或 `definePlugin()` 中声明 `"ui.notify"` 权限；测试中的 `MockTrustedJsHost` 也应传入相同的 `capabilities`。未声明的通知会被新版宿主丢弃，开发模式会弹框提醒。已授权的通知由通知中心统一展示，并遵循用户的显示方式及来源开关设置。

## 单独开发

使用 Node.js 24 和 pnpm 10.28.2，与 CI 保持一致。例如从仓库根目录运行：

```powershell
cd plugins/time-shift
pnpm install --frozen-lockfile
pnpm test
pnpm run pack
```

也可以留在根目录使用 `pnpm --dir plugins/time-shift run pack`。无需根目录安装，也不使用 pnpm workspace。两个示例插件还支持 `pnpm dev`。

产物统一写入仓库根目录的 `dist/`，以 `插件目录名-版本号` 命名。以 `time-shift` 1.1.2 为例，`dist/time-shift-1.1.2/` 是宿主开发加载目录，`dist/time-shift-1.1.2.zip` 是安装包，`dist/time-shift-1.1.2.catalog.json` 是商店目录文件。`pnpm run serve` 会打印该插件的本地 catalog URL。`node_modules/`、`dist/` 和本地日志不提交。

插件目录依赖根目录共享包，因此从本仓库开发时应在插件目录运行安装命令；不再复制或移动插件自己的 `vendor/` 文件。

目前 segmentation 没有自动测试套件，CI 对它执行安装、构建和打包校验；其余插件执行各自的 `pnpm test`。

## 单独发布

1. 只修改目标插件。更新其 `package.json` 版本，以及 `manifest.json` 或 `src/plugin.ts` 中 `definePlugin()` 的版本，两者必须一致。
2. 安装、测试、打包后提交代码。新增或调整依赖时一并提交该插件的 `pnpm-lock.yaml`。
3. 推送分支，再推送带插件名称的标签，例如：

```powershell
git push origin main
git tag time-shift/v1.1.2
git push origin time-shift/v1.1.2
```

版本号只是示例，必须与当前目标插件一致。Git 标签仍指向整个仓库的提交，发布工作流只构建标签指定的插件。

GitHub Actions 会运行该插件的测试、构建两次检查产物可复现性、核对版本和 SHA-256，然后创建同名 Release，附上以 `插件目录名-版本号` 命名的 ZIP 和 catalog。它不会升级其他插件，也不会部署或覆盖远程商店。Release 默认不标记为整个仓库的 Latest，请按插件标签查找版本。

普通 push / pull request 只构建目录有改动的插件。`vendor/` 下的共享 tarball 有改动时，也构建锁文件引用该 tarball 的插件。没有受影响的插件时跳过构建。新分支首次推送以它与默认分支的共同祖先为基准，默认分支首次推送或新分支没有共同祖先时构建全部插件。Actions 的手动运行支持输入一个插件目录名，留空构建全部，产物可在 Actions 页面下载。根目录选择逻辑可用 `node --test tests/select-plugins.test.mjs` 检查。

发布到自有静态商店时，把 ZIP 和 catalog 放在同一目录。catalog 的 `entry` 是相对于 catalog 的 ZIP 文件名，宿主使用静态商店中的 catalog URL 订阅。

## Git 历史与首次上传

原来已有 Git 仓库的九个插件保留了原始提交历史，通过合并提交引入对应子目录。三个原本没有 Git 仓库的插件从本次迁移开始记录历史。迁移未修改插件 ID 或原始提交的署名。

在 GitHub 创建一个空的 `plugins` 仓库后配置远程并推送：

```powershell
git remote add origin https://github.com/<你的账号>/plugins.git
git push -u origin main
```

工作流统一放在根目录 `.github/workflows/`。原插件的 Pages 工作流已移除，因为商店使用已有远程服务。
