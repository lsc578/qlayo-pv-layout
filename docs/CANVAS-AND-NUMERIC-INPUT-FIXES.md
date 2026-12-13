# 组件朝向、底图侧栏与数字输入问题修正记录

日期：2026-11-30

关联文档：[CANVAS-AND-NUMERIC-INPUT-CHANGES.md](./CANVAS-AND-NUMERIC-INPUT-CHANGES.md)

## 背景

在实现屋面边对齐、底图迁入左侧栏及保留草稿的数字/角度输入后，复盘排查出若干交互退化、边界缺陷与窄屏布局问题。本次统一完成了修复并补充了自动化测试。

## 修正内容

### 1. 数字与角度输入

| 问题 | 原因 | 修正方案 | 涉及文件 |
| --- | --- | --- | --- |
| 点击 2D/3D 画布不失焦，导致底图拖拽、切换屋面时草稿冻结，甚至将屋面 A 的方位角串写到屋面 B | 画布指针事件在 `pointerdown` 调用了 `e.preventDefault()`，阻止了浏览器默认失焦；仅旋转画布弹窗单独补了 `blur()` | 在画布 `bindPointer` 的 `pointerdown` 中统一主动失焦当前表单控件；为手动方位角补充 `key={roofId}`，为底图「比例 %」「宽度 m」补充 `key={current.id}` | `src/domain.ts`、`src/auto-panel.tsx`、`src/image-overlay-panel.tsx`、`src/main.tsx` |
| 全选后输入负号 `-` 或小数中间态被清空 | `NumericInput` 对 `type="number"` 处于 `badInput` 时仍调用 `setDraft("")`，触发 React 覆写 DOM | 改为非受控 DOM 同步模式：聚焦输入期间保留浏览器原始草稿，不覆写 `badInput`；失焦或外部 `value` 变化时自动同步 | `src/numeric-input.tsx` |
| 画布旋转、手动方位角与底图旋转丢失实时预览 | `AngleInput` 仅在 `blur`/`Enter` 提交 | `AngleInput` 保留文本草稿与光标不跳动的同时，解析出有效角度即实时预览；支持全角符号（`－`、`–`、`−`、`，`、`．`）；按 `Esc` 回退到聚焦前角度且不折叠侧栏 | `src/angle-input.tsx` |
| 部分数字框超限仍覆盖有效值、误触滚轮改数、按 `Esc` 误关侧栏 | 光照经纬度/时区缺范围校验；实测尺寸超限时直接置 `undefined`；阵列数量/间距超限无提示；部分 `NumericInput` 未拦截滚轮 | 补齐实景光照范围校验与实测尺寸仅清空时置空；阵列弹窗超限时即时提示；`NumericInput` 统一禁用滚轮改数、非表单回车归一化、按 `Esc` 恢复并阻止冒泡 | `src/numeric-input.tsx`、`src/number-property.tsx`、`src/photo-match-panel.tsx`、`src/photo-lines.tsx`、`src/area-arrange.tsx` |

### 2. 组件朝向与屋面边高亮

| 问题 | 原因 | 修正方案 | 涉及文件 |
| --- | --- | --- | --- |
| 旧项目/默认屋面下拉显示「边 C」，但 2D 画布不高亮该边 | 面板匹配隐式沿边朝向，而画布仅读取显式 `roofEdge` | 抽离 `resolvedRoofEdge`，统一面板选中态、点击箭头轮换与画布参考边高亮；增加索引越界保护 | `src/auto-layout.ts`、`src/auto-panel.tsx`、`src/layout-direction.ts`、`src/main.tsx` |
| 参考边高亮层级脆弱、辨识度偏弱，且显隐场景不完整 | 参考边 `renderOrder`（`10001`）低于选中屋面轮廓（`11001`）；编辑/底图态未隐藏；关闭「方向标记」时同步隐藏了参考边 | 将参考边提升至 `renderOrder = 11010`、加粗至 `1.9 × unit` 并使用不透明描边；在 `inlineDrawing` 和 `overlayOpen` 下隐藏方向标记；「方向标记」设为不显示时仍保留所选屋面边高亮且不响应点击 | `src/three.tsx`、`src/main.tsx` |
| 同边数重画轮廓（如 4→4）后 `roofEdge` 索引错位；转地理方位角后一律强制为手动模式 | `reshapeRegion` 仅检测类型互换或边数变化 | `reshapeRegion` 增加 `redraw` 标志并在重画入口传入 `true`；转换后若精确匹配正南/东/西/北，则保持自动地理方向（`azimuthMode: 'auto'`），否则转为手动方位角 | `src/reshape-region.ts`、`src/image-editor.tsx` |

### 3. 底图侧栏、窄屏工具条与扩展兼容

| 问题 | 原因 | 修正方案 | 涉及文件 |
| --- | --- | --- | --- |
| 打开/关闭「底图」丢失原侧栏状态，且画布/左侧栏聚焦时按 `Esc` 无法关闭底图 | 侧栏使用条件渲染卸载了原面板；`Escape` 仅绑在 `<aside>` 上 | 改用 `.sidebar-panel-stack` 配合 `hidden={overlayOpen}` 保留原侧栏实例及滚动/折叠/编辑态；打开底图时清除右键阵列浮层；增加窗口级 `Escape` 监听关闭底图 | `src/main.tsx`、`src/theme/workbench.css` |
| 715 px 窄屏下 Pro 工具条下载按钮单独折到第二行；折行时部分浮层与底部控件碰撞 | `540px` 容器断点下按钮偏宽；`.display-popover`、`.capture-error` 与窄屏底部偏移仍写死像素值 | 在 `540px` / `420px` 容器断点收紧视角切换与图标按钮尺寸，使 715 px 下保持单行；让 `.display-popover`、`.capture-error`、`.measure-hint` 及 `--canvas-bottom-offset` 全部跟随 `--canvas-toolbar-height` 动态定位 | `src/theme/workbench.css`、`src/viewport-tools.css` |
| 英文界面左侧栏「底图」溢出；底图标题栏边框未通栏；`beforeOverlay` 改名破坏兼容 | `'底图'` 译为 `'Base drawing'` 超出 `42px` 栏宽；标题在带内边距的滚动容器内；插件字段直接重命名为 `leading` | 英文标签改为 `'Base'`；拆出 `.underlay-body` 滚动区，使标题栏通栏 `45px` 与左侧栏对齐并去掉主底图小标题多余底边距；保留 `beforeOverlay` 兼容回退（`leading ?? beforeOverlay`） | `src/i18n-en.ts`、`src/image-overlay-panel.tsx`、`src/theme/workbench.css`、`src/workbench-addons.ts`、`src/main.tsx` |

## 验证结果

- **类型检查**：`tsc --noEmit` 通过，无错误。
- **单元测试**：`vitest run` 共 30 个测试文件、224 项测试全部通过（新增覆盖默认/旧项目沿边高亮一致性、越界索引降级、拖动顶点与重画轮廓的 `roofEdge` 处理，以及角度草稿解析的负号/全角/非法文本用例）。
- **生产构建**：`vite build` 打包通过（6404 个模块转换完成，无报错）。
- **双版浏览器复测**：在 715 × 600 窗口确认 Core 和 Pro 的顶部工具条均保持单行。在旋转角度框中输入新值后，按 Esc 恢复到开始编辑前的角度。退出输入焦点后再按 Esc 关闭弹窗。按 Enter 保留当前角度并关闭弹窗。
- **阵列边界复测**：在 1440 × 900 窗口确认空值、数量 21 和超限间距均使「确定」保持禁用。失焦后保留无效输入和提示，按钮位置不变。改成 20 和有效间距后，可以提交 20 个新增副本。
- **Pro 测试**：同步后类型检查通过，109 个测试文件、709 项测试全部通过。
