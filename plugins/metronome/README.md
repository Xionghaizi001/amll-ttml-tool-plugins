# Metronome

AMLL TTML Tool 出厂节拍器，插件 id：`builtin.metronome`，版本 1.0.0。

源码仅依赖公开 SDK 与宿主共享 React/Radix。BPM 面板、打拍窗口与锚点算法归插件；音频分析/播放时钟/延迟校准输入/频谱绘制由宿主提供。需要包含 2026-10-26 `bpm.connect/setTapMode/applyCalibration/getTapKeyLabel` 的 SDK 宿主；早期同名 0.1.0 tarball 不具备这些接口。仓库根目录 `../../vendor/` 中是本次构建所用固定副本。

`pnpm install --frozen-lockfile` 后运行 `pnpm test`、`pnpm exec tsc --noEmit`、`pnpm run pack`。安装包和商店目录文件分别位于仓库根目录的 `dist/metronome-<版本号>.zip` 和 `dist/metronome-<版本号>.catalog.json`。宿主按相同 ZIP 摘要锁定出厂副本。不要用 `pnpm pack` 代替 `pnpm run pack`。

关闭插件会撤销侧栏、拍线、打拍监听与计时器；重新启用恢复宿主保存的跟随倍速/拍线偏好。提示已读状态属于插件 KV。手动校准属于当前音频会话，重启后重新分析。

测试涵盖滑动窗口、间隔/逆序重置、校准/分析重置与释放后重新连接。宿主真实 ZIP 合同位于宿主 tests/plugins/trusted/migrated-artifacts.test.ts。跨平台桌面生产包与真实音频硬件复核仍待验收；本仓库未配置远端。
