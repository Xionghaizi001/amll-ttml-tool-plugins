# Word Tools

AMLL TTML Tool 外置词级工具（`builtin.word-tools`）：逐字音译自动分配与一致性检查、拆分单词、替换单词、平滑时间轴，以及编辑器内联罗马音建议（`host.romanization.registerPredictor`）。罗马音分配、警告与音节平滑算法归本插件；分词与按分段重算时间复用 `host.segmentation`。文档修改经公开 SDK 单事务提交，一次操作对应一次撤销；插件禁用后菜单、右键项、词块剪刀按钮和内联建议一并消失。

```sh
pnpm install
pnpm test
pnpm run pack
pnpm serve
```

宿主菜单位置由 `PINNED_FACTORY_COMMANDS` 固定在迁出前的槽位；右键拆分/替换与剪刀按钮以 `{ wordId }` 调用命令，未传参时回退到唯一选中的单词。拆分后的新单词清空罗马音、注音与空拍（与原宿主对话框一致），分段结果为空时保留原词。`builtin.segmentation` 在 manifest 中声明依赖本插件。

产物 `dist/plugins/store/<sha256>.zip` 与宿主 factory lock 一致；宿主 `tests/plugins/trusted/migrated-artifacts.test.ts` 验证真实 artifact。远端尚未发布；Tauri/macOS/Linux 和生产安装包未验收。
