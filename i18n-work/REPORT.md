# Grindfesta 汉化验收报告

- 上游：https://github.com/countto25/grindfesta/  commit `91507bf5c941aecf21bffe6c660bd93fa53fcb26`（2026-08-15）
- 路线：源码补丁 + 运行时精确词典（游戏无 i18n 系统，文案硬编码）
- 默认语言：简体中文；设置面板内可切 `中文 / EN`

## 一、覆盖数据

| 项目 | 数值 |
| --- | --- |
| 词典条目（src/i18n/zh.ts） | 1241 |
| 数据层待译串（i18n-work/en/*.json） | 1151（40 个文件） |
| 数据层缺失键 | 0 |
| 数据层未译 / 仅拉丁字母 | 2（均为代码 token：cooldownMs、eterniaSilent29624）/ 0 |
| 组件层 t() 调用点 | 104 处去重字面量 |
| 组件层 t() 字面量缺词典 | 0 |
| 译文残留英文（专名除外） | 8 条，全部为专名 H'Sak / Shift 与 2 个 token |
| 同原文多译法冲突 | 16 条，已全部在构建期用 OVERRIDES/TERM_FIXES 统一 |

## 二、静态验证

- `npx svelte-check --tsconfig ./tsconfig.json`：205 文件，**0 ERRORS**（唯一 WARNING 是上游既有的 tsconfig.node.json emit 提示）
- `npx vite build`：通过，产出 dist/（base=/grindfesta/）
- `node tools/validate.mjs`：40 文件 / 1151 键，缺失键 0、多余键 0
- `node tools/audit.mjs`：代码中 103 个 t("…") 字面量全部能在词典命中
- `node tools/quality.mjs`：译文残留英文仅专名类

## 三、运行时验证（无头 Edge，扫描可见文本节点 + title/aria-label/placeholder）

| 视图 | 注入存档 | 扫描节点 | 未译英文 |
| --- | --- | --- | --- |
| 主界面（新档） | 无 | 17 | 0 |
| 设置面板 | 无 | 27 | 0 |
| 主界面（进度档） | save-endgame | 144 | 0 |
| 设置面板 | save-endgame | 154 | 0 |
| 结算界面（能量耗尽） | save-endrun | 158 | 0 |
| 回溯视图（结算内） | save-endrun | 158 | 0 |
| 回溯路由（直达） | save-retracing | 58 | 0 |
| 英文对照（同一进度档） | save-endgame | 144 / 154 | 109 / 117（英文原文，符合预期） |

- 控制台错误：0
- 中英切换回归 `tools/switch-test.mjs`：中文 → EN → 中文 往返成功，localStorage["grindfesta.language"] 依次为 en / zh，文本同步切换。

## 四、人工抽查

- 动作标题/说明、日志、物品名与描述、知识、里程碑、成就、低语、地区面包屑全部为中文；
- 结算界面里程碑按纪元分组，纪元名、达成数、剩余数均为中文；
- 回溯视图的方案名、跃迁目的地、时间/精力预估为中文；
- 卡片布局未被中文撑破（截图 i18n-work/screenshot-zh.png）。

## 五、反馈修复记录

用户截图反馈：回溯页底部按钮仍显示 `Back`。已改为 `t("Back")`（返回），并做同族排查——扫描全部 `.svelte` 模板中未包裹的英文可见文本，仅此一处；其余可见文本均在 `t()` 内。

## 五之二、存档文件导入导出（新增功能）

原版只有剪贴板方式，现补充文件方式，入口仍在设置面板的存档弹窗内：

| 功能 | 入口 | 实现 | 验证 |
| --- | --- | --- | --- |
| 导出文件 | 导出存档 → 下载存档文件 | Blob + a[download]，文件名带时间戳 | 下载得到 10392 字节 .txt，base64 解码后 global/run 结构完整（loop=6） |
| 导入文件 | 导入存档 → 选择存档文件 | `<input type=file>` → `decodeSave` → 写 save_0 → reload | 上传导出文件后 localStorage.save_0 还原成功（loop=6、背包 33 项） |
| 错误处理 | 同上 | 解码失败在弹窗内显示中文错误，不写存档 | 上传非存档文件显示「这不是有效的存档码。」 |

复用上游 `encodeSave/decodeSave`，未新增存档格式；剪贴板路径保持原样。

## 五之三、第二轮漏译复盘（举一反三）

用户截图反馈两处漏译：百货商店动作说明「2 Zenny. Department store markup」与市政厅日志整句英文。根因有两条，都是系统性的：

1. **抽取器误杀含 `let` 的句子**：旧规则用 `\b(function|const|let|return|import|export)\b` 排除代码，而 `let's`、`please let` 这类英文句子会被当成代码过滤掉。改用新抽取器（v3，无该词表过滤）后，一次性捞出 18 条此前从未进入词典的整句，全部补译。
2. **运行时拼接串无法精确匹配**：`departmentStorePriceText()` 用模板串拼 `价格 + 加价后缀 + 效果`，顺序与中文语序不一致，光靠词条查表永远命中不了。改为双语分支构造（中文 `6 泽尼（百货店加价），恢复 2 点精力`），并把 `Requires N of Zenny` 这类函数式文案改成 `fmt/pick` 模板。

复核手段（这次建成了可复用的流水线）：

| 检查 | 方法 | 结果 |
| --- | --- | --- |
| 静态全覆盖 | `tools/extract3.mjs` + `tools/diff3.mjs`（含模板串、含 `;`、含 `let/const` 词） | 抽取 1520 条，未译仅剩 34 条，全部是代码 token（键名 / CSS / 图标 id / 媒体查询） |
| 结构化抽查 | `tools/log-audit.mjs` 对 `addLog/title/flavourText` 字面量逐个比对 | 全部命中 |
| 运行时漏译探针 | `t()` 命中失败时记录到 `window.__i18nMissing`（`localStorage.grindfesta.i18nDebug=1` 开启） | 探针自检通过（注入英文日志能被捕获） |
| 全场景巡检 | `tools/miss-scan.mjs`：遍历 4 个纪元 × 全部 56 个地点/子地点 + 结算 + 回溯视图 | 0 条未译 |
| 自动游玩巡检 | `tools/play-scan.mjs`：随机点击动作 29 个场景、累计数分钟 | 0 条未译 |

## 五之四、第三轮漏译复盘（空白字符与提示语）

用户又反馈两处：里程碑提示仍是英文碎片、一句日志「Some freak wants to get ancient bones…」没译。根因是**字面量与词条的空格不一致**——词典键在抽取时被 trim/折叠，而源码里存在 `"…collection. "`（尾随空格）与 `"ranks  in Rapid"`（双空格），精确查表必然落空。

修复：

- `t()` 增加空白归一化回退：精确未命中时用 `trim()` + 折叠连续空白再查一次（`src/i18n/index.ts`）。
- 静态审计 `tools/lookup-audit.mjs` 按同一套语义复核 1191 条字面量：空格差异 2 条（已被回退覆盖），真漏译 1 条（「往昔遗物特展」），已补译。
- 顺带重做中文里程碑提示：原先按「固定窗口滑 2 字」切片，会把词切断（出现「…落你… …都能…」这类碎片）；改为按标点切句、取首句 12 字 + 3 个分句前 4 字，读起来像正经预告（见 `src/system/milestoneHints.ts`）。

## 五之五、需求提示（revealConditionExplained）修正

反馈：动作未解锁时同时列出「Requires 1 of Zenny」与「小电池 已经装满了」，而后者的状态并不成立（电池只有 2/10）。

1. **英文残留**：`Requires N of Zenny` 在上一版已改为 `fmt(pick(...))`；用户看到的英文来自浏览器里仍在运行的旧 bundle（dev 服务器进程已退出，页面没有重载）。本次已重启 dev 服务器，并在 `vite.config.ts` 打开 `server.watch.usePolling`，避免 Windows 上原子替换文件后 watcher 漏事件导致「改了但页面还是旧的」。
2. **提示逻辑**：`SingleAction.svelte` 原先无条件渲染 `revealConditionExplained` 全部条目，所以哪怕条件成立也会列出来。改为按索引与 `revealCondition[index]` 配对，只显示**未满足**的那几条（与 `RetracingNode` 的既有行为一致）。
3. **措辞**：`Needs inventory space for X` 原译 `X 已经装满了` 语义反了，改为 `需要给X留出背包空间`。

线上验证（泽尼 1、小电池 10/10、充能电池 10/10、全天电池 2/10）：

- 买一节电池 → `需要 2 泽尼` + `需要给小电池留出背包空间`
- 购买充能电池 → `需要 6 泽尼` + `需要给充能电池留出背包空间`
- 买一节全天电池 → 仅 `需要 10 泽尼`（背包有空位，不再误报）

## 六、已知限制

1. 语言切换整页重载，非热切换。
2. 开发用图标生成页仅汉化少量标签。
3. 上游新增动作/文案会回退英文，需重新跑 extract → 翻译 → build-i18n。
4. 存档内的 id / flag / 位置字符串保持英文原值，保证跨版本兼容。
