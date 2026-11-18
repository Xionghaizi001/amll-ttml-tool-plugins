# 歌词检查 / Lyrics Linter

独立、非出厂的 trusted-js 插件，ID 为 `lyrics.linter`。通过插件管理器安装后，编辑器的词块及歌词行右侧显示 ErrorBadge 错误图标和 Warning 警告图标，不显示文字或数量；悬停或键盘聚焦可查看全部原因。检查只读取正文，不改动歌词、翻译、罗马音或时间戳。

需要支持 SDK `word-adornment` / `line-adornment` 插槽的宿主版本（随本插件一起添加的宿主改动）。插件管理页面侧栏的「歌词检查」（英文界面为 Lyrics Linter）一级列表仅提供规则开关，点击规则进入二级页查看说明、前后示例并选择警告或错误等级；淡竖线分隔规则入口和开关。关闭规则会保留等级，设置自动保存于插件独立 KV 存储并立即生效。默认等级如下：

| 规则 | 位置 | 默认 |
| --- | --- | --- |
| 行尾逗号或句号（中英文） | 行 | 警告 |
| 行首字母未大写（跳过开头引号等标点） | 行 | 警告 |
| 行尾连字符，应替换为破折号 | 行 | 警告 |
| 常见英语缩写缺少撇号 | 词 | 警告 |
| CJK 部首补充、康熙部首字符 | 词 | 错误 |
| 英语词典中不存在的拉丁文词 | 词 | 警告 |
| 中英文成对圆括号，疑似内联和声 | 行 | 错误 |
| 作词、作曲、编曲等署名/制作信息 | 行 | 错误 |
| 一个 word 包含多个 CJK 文字或拉丁文单词 | 词 | 警告 |

一词多字按 NFKC 规范化后的文字计数，支持扩展汉字、韩文和半角片假名。日文小写假名、促音、组合浊音和长音符不单独计数；带撇号的缩写、连字符连接的复合词各算一词。行文本按原始 word 文本直接拼接，不插入额外空格。

拼写使用 `nspell` 与 `dictionary-en` 的美式英语 Hunspell 词典，词典和许可全文随插件打包，完全离线。它不是多语言语法检查器：专有名词、其他拉丁文字语言、口语和人为拆分的音节可能触发提示。`its / were / well / ill / shell` 等本身成立的单词不按缺撇号规则判断；内联括号与署名检查也是启发式。插件不自动修复。

```powershell
pnpm install --frozen-lockfile
pnpm test
pnpm exec tsc --noEmit
pnpm run pack
```

使用 `pnpm run pack` 生成可安装文件（不要使用 pnpm 内置的包发布命令）。输出为 `dist/plugins/store/*.zip` 与 `dist/plugins/catalog.json`；`pnpm build` 输出本地开发模块至 `dist/module/`。SDK/API/toolkit 固定在仓库根目录 `../../vendor/`，构建不依赖相邻仓库。

第三方许可见 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)，也可从插件设置页的独立卡片进入许可证详情页查看。
