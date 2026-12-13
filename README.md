# 铁馆 FITFORGE

一个硬朗工业健身风格的健身应用集合，包含微信小程序、本地单机版、网页预览版和 AI 健身教练技能包。

## 目录结构

| 目录 | 说明 |
|---|---|
| `fitforge/` | 微信小程序工程（原生 WXML/WXSS/JS，接入 WorkBuddy 云服务） |
| `fitforge-local/` | 单文件本地版，双击 `index.html` 即用，数据存浏览器 localStorage |
| `fitforge-preview/` | 网页预览版（静态展示） |
| `fitforge-skill/` | WorkBuddy 健身教练技能包（AI 助手可加载） |

## 功能

- **身体数据**：身高、体重、体脂、训练目标、每周天数、强度、伤病史
- **体态评估**：BMI 计算、体态观察、训练建议（小程序版支持 AI 视觉分析）
- **训练计划**：按目标/天数/强度生成分化计划，含动作组数次数要点，伤病史自动规避
- **打卡**：每日训练打卡与统计
- **社区**：发布动态、点赞、打卡任务
- **动作库**：22 个标准动作，按部位/器械/难度检索，支持自建动作
- **数据备份**：本地版支持 JSON 导出/导入

## 视觉风格

近黑底（`#0b0c0e`）+ 荧光黄绿（`#d6ff3f`），粗边框、斜切角、大号数字，硬朗工业健身风。

## 使用方式

### 本地版（最快）
双击 `fitforge-local/index.html`，用浏览器打开即可。无需网络、无需服务器。

### 小程序版
用微信开发者工具导入 `fitforge/` 目录，填入自己的 AppID 后编译。云服务配置在 `fitforge/utils/cloud.js`，需替换为自己的 WorkBuddy 云服务 publicConfig。

### 健身教练 Skill
把 `fitforge-skill/` 复制到 `~/.workbuddy/skills/` 下即可被 WorkBuddy 识别；其他 AI 助手可把 `SKILL.md` 作为系统提示词加载。

## 技术栈

- 小程序：原生微信小程序 + WorkBuddy Cloud SDK（数据库 / 登录 / 存储 / LLM）
- 本地版：单文件 HTML + CSS + 原生 JS + localStorage
- Skill：Markdown 指令 + 知识库

## 风险与免责

体态评估与训练计划仅供参考，不构成医学诊断。如有疼痛、伤病或健康问题，请咨询医生或专业物理治疗师。训练前充分热身，动作标准优先于重量，疼痛立即停止。

## License

MIT
