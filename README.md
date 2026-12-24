# TypeDex · 弱点图鉴 v2

Pokémon Champions（宝可梦冠军）**Reg M-D（Ver. 1.3.0）** 双打对战情报台 —— **真实数据驱动**的 Web 应用。

> v2 基于 `调研报告.md` 的市面调研重写。v1 仅凭抖音视频复刻，存在 510 EV 误用（Champions 实为 66 SP）、数据编造、内核缺失等根本问题，已推倒重来。随后按 Pokémon Champions 游戏本体最新标准（官方 M-D 赛制说明 + Ver.1.3.0 / 2026-12-02 平衡更新 + Bulbapedia Stat point 精确公式）完成内核校正。

## 快速开始

```bash
cd D:\TypeDex
npm install
npm run dev        # http://127.0.0.1:5173/
npm run build      # 构建到 dist/
npm run verify     # 35 项自动化自检（公式/规则/平衡更新/榜单自洽/对位引擎/快照对比/静态特性/热门配队/多套队伍/Showdown 无损/弱点五档/移动端/引用完整性）
npm run preview    # 生产构建预览（PWA / Service Worker 仅在生产构建生效）
```

> **离线可用**：生产构建会自动生成 Service Worker 并预缓存全部数据内核与分包，首次在线打开后即可断网使用（`npm run build && npm run preview` 可验证）。

访问 `http://127.0.0.1:5173/`，或用 URL 直达：`#meta` / `#calc` / `#team` / `#dex` / `#rank` / `#hud`。

## 六大模块

1. **环境情报** —— Pikalytics Reg M-D 真实快照（使用率/胜率/带入率、Tier、Showdown vs 游戏内双口径、周趋势、最佳首发、顶级队伍）+ **官方 M-D 规则与 Ver.1.3.0 平衡更新日志**。
2. **对战计算** —— 单一 `DamageEngine`：Champions 官方精确 SP 能力值 + 16 档随机伤害 + OHKO 概率 + 命中/畏缩率；**静态特性精确建模**（基于 Showdown 官方招式 flags，硬爪/铁拳/强壮之颚/锋锐/超级发射器、皮肤转属性、属性免疫、减伤、破格/穿透/狙击手等，界面标注生效特性）；**常见对局情景一键填充**（标准双打/晴天/雨天/电气场地/青草场地/双墙/剑舞+2/诡计+2/要害，复用同一引擎不引入新近似）；**参数面板与引擎全量对齐**（攻/守双方道具·性格·特性·SP、能力等级 −6~+6 微调、分散招式惩罚 ×0.75 开关，手动调参自动切为自定义情景）；单招 / 6v6 全对位矩阵 / 速度线 / 打击面；**对抗历史**（localStorage 快照对比不同 SP/道具/场地下的伤害差异与一键回放）。
3. **队伍工坊** —— **多套队伍库**（最多 12 套，新建/切换/重命名/复制/删除，旧单套存档自动迁移）、66 SP 分配器（Σ≤66、单项≤32）、M-D 合法性校验（**禁止重复持有物 / 每场一次 Mega / 牵绊变身甲贺忍蛙**）、**Showdown 标准英文格式双向无损转换**（物种/道具/特性/性格/招式全字段中英标准化 + Lv50 + 精确 EV↔SP 换算，可另存新队或覆盖当前）、**队伍分享卡片**（纯前端离线生成 SVG 并下载 PNG/SVG，含 6 只精灵属性/道具/特性/性格/66 SP/4 招）、**队伍盲点分析**（对照 M-D Top10 主流）、**对位推演**（6×6 胜负矩阵 / 最优首发 / 推荐换人 / 最危险对位，可切换 M-D Top6 与 4 支真实锦标赛队伍作假想敌）。
4. **图鉴资料** —— 513 只中文宝可梦（其中 290 只 Champions 可用，含 5 个已核实 Mega 实体）、属性相克、种族值、特性、498 个 Champions 可用招式（含 12 月新增学习招式）。
5. **热门配队** —— Pikalytics Top Teams 20 支真实高分锦标赛队伍排行榜（从高到低，可按榜单热度/胜率排序、按体系筛选）；点击任一队伍展开 6 只精灵的**道具 / 特性 / 性格 / 4 招**（Limitless 公开队伍表真实实测）与 **SP 分配参考**（Pikalytics 环境主流 SP，附占比并显式标注非选手实测）；支持一键「导入队伍工坊」编辑、跳转图鉴/伤害计算、查看原始队伍表。
6. **实战 HUD** —— 可拖拽半透明速查浮窗（弱点速查 / 速度线 / 实战信息），浮窗内可随时切换精灵与模式；弱点速查按 **4× 致命弱点 / 2× 弱点 / 4× 抗性（0.25×）/ 2× 抗性（0.5×）/ 免疫（0×）** 五档分列，不同档位以颜色与描边区分；桌面端自由拖拽，移动端自动切换底部抽屉式布局。

## 官方规则基准（Reg M-D · Ver. 1.3.0）

- **赛期**：2026-12-02 10:00 ~ 2027-03-03 09:59（北京时间）；双打 6v6、Lv50、IV 固定 31。
- **能力点数（SP）**：EV 被 SP 取代，总 SP ≤ 66、单项 ≤ 32；官方精确式 `HP = Base + SP + 75`，`其他 = ⌊(Base + SP + 20) × 性格⌋`，即 **1 SP = +1 能力值**。
- **持有物**：参赛 6 只不可有 2 只及以上携带相同持有物。
- **超级进化**：通过万能指环（Omni Ring）使用，每场对战仅限一次；M-D 新增超级拉帝亚斯/拉帝欧斯/席多蓝恩/米立龙。
- **甲贺忍蛙（牵绊变身）**：可参赛，且特性无法训练更改。
- **计时**：总 20 分钟、玩家 7 分钟、每回合 45 秒、选出上场 90 秒；PP 固定 8/12/16/20。
- **特殊机制状态**：Mega 已实装；太晶化、Z 招、极巨化尚未实装（官网表述为「未来可能支持」）。
- **12 月平衡更新（适用于所有赛制）**：刺耳声/钢翼/金属音/冰息命中提升、岩崩命中 95% 且畏缩降至 20%、引火获得 Fire Boost（Mega 后保留）、坚毅无视替身、6 组新增学习招式。

## 数据内核

| 数据 | 来源 | 授权 |
|---|---|---|
| 513 物种中文名/种族值/属性/特性/可学招式 | PokeAPI | CC BY-SA 4.0 |
| 258 只首发名单 + 498 Champions 招式 + 583 道具 + M-D 新增 | pokemon-champions-data v1.1.0 | CC BY 4.0 |
| 5 个新 Mega 种族值（超级雷丘Y/超级拉帝亚斯/拉帝欧斯/席多蓝恩/米立龙） | Pokémon Database · 52poke 交叉印证 | 公开资料 |
| Reg M-D 使用率/胜率/首发/队伍（2026-12-18，59,781 场） | Pikalytics | 公开页面 |
| 赛制规则 / 平衡更新 / 精确 SP 公式 / 机制状态 | The Pokémon Company 官方公告 · Bulbapedia | 公开资料 |
| 494 招式精确 flags（contact/punch/bite/slicing/pulse 等）+ 特性中英映射 | Pokémon Showdown `data/moves.ts` / `abilities.ts` | 公开资料 |
| 20 支顶级队伍逐只配置（道具/特性/性格/4 招） | Pikalytics Top Teams · Limitless 公开队伍表 | 公开资料 |
| 49 只宝可梦环境主流 SP 分配（参考值） | Pikalytics Best Stat Point Builds · Ranked Battle Data | 公开资料 |

数据固化在 `src/data/real/champions-data.json` 与 `src/data/real/top-teams.json`，官方规则结构化在 `src/data/regulation-md.ts`，浏览时零外部请求。用 `node scripts/build-data.mjs` 可从 `.dataset/`（含 `ps-moves.ts`）重建，用 `node scripts/fetch-teams.mjs` + `fetch-sp-builds.mjs` + `build-top-teams.mjs` 可重建热门配队数据。

## 计算内核

- `src/engine/sp.ts` —— Champions 官方精确 66 SP 能力值公式 + `evToSp`（HOME 转入换算）
- `src/engine/damage.ts` —— 单一 DamageEngine（16 档 roll，天气/地形/屏障/能力等级/道具，含 Ver.1.3.0 Fire Boost 与太晶禁用）
- `src/engine/abilities.ts` —— 静态可无损建模的特性子集（招式 flags 精确倍率、皮肤转属性、属性免疫/减伤、破格/穿透/狙击手；需战斗状态/流程的特性不逐条硬编码，避免收益递减）
- `src/engine/types.ts` —— 18×18 属性相克
- `src/engine/analysis.ts` —— 速度线、打击面、队伍弱点
- `src/engine/team.ts` —— M-D 合法性校验、Showdown 标准英文格式双向无损转换（全字段中英标准化 + EV↔SP）
- `src/engine/teambook.ts` —— 多套队伍库 CRUD、套数上限、旧单套存档迁移
- `src/engine/matchup.ts` —— 对位胜负预测、最优首发、推荐换人（复用 DamageEngine）
- `src/engine/leaderboard.ts` —— 热门配队排行榜查询（热度/胜率排序、体系筛选、导入队伍工坊）
- `src/engine/scenarios.ts` —— 常见对局情景预设（一键填充天气/场地/屏障/能力等级，复用 DamageEngine）
- `src/engine/sharecard.ts` —— 队伍分享卡片（纯 SVG 生成 + PNG/SVG 离线下载）

所有伤害、打击面、6v6 矩阵、情景预设共用 `DamageEngine`，杜绝公式漂移。

## 边界与声明

- 能力值公式、招式命中/畏缩、新增学习招式、赛制规则均已对齐 Champions 官方 Ver.1.3.0；5 个 Z-A 新 Mega 种族值已按 Pokémon Database（与 52poke 交叉印证）补录。
- 环境榜单为 Pikalytics 2026-12-18 离线快照，非实时抓取。
- 运行 `npm run verify` 可自检公式、规则、平衡更新、榜单自洽、对位引擎、伤害快照对比、静态特性、热门配队、多套队伍与 Showdown 无损转换、弱点五档分列、移动端适配、情景预设、分享卡片与界面引用完整性（35 项）。
- Web 应用不读取游戏内存、不拦截进程、不发送封包；Android 截图 OCR + 悬浮窗属于用户自授权的本地辅助能力，不在本应用内自动执行。
- 与 Nintendo / Game Freak / The Pokémon Company 无关。
