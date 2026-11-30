# dsh-skill-manager

> DSH Desktop 插件（workbench）：把环境里所有可用技能（skills）整合成一个可视化的 **技能库**，并支持按会话设置 **技能作用域**。
> A DSH Desktop workbench plugin that unifies every skill on your machine into a browsable **Skill Library** with per-session **Skill Scopes**.

## 功能

### 1. 技能库（左侧边栏 🧪）

- **扫描环境技能**：一键识别本机全部技能来源（约 3200+ 条，扫描约 1.5 秒）：
  - `~/.agents/skills/`（公共 agent 技能库：`ag-*`、`sci-*`、`cs-research` 等域）
  - `~/.workbuddy/skills/`（WorkBuddy：scholaraio、academic-research-skills、research-superpower 等）
  - DSH 内置技能（asar 内 SKILL.md 与 office-runtime/business-skills）
  - 宿主 SkillRegistry 注册的插件技能
- **按类别分文件夹**：被 `cs-research` 阶段索引覆盖的技能归入 9 个科研阶段文件夹（选题与假设、文献检索与综述、实验设计与评测、模型算法与训练、数据算力与可复现、代码实现与工程质量、论文写作与投稿、结论核验与 AI 安全），其余按领域/套件中文名分组
- **删除 / 恢复**：「仅移出技能库」随时可在「已删除」视图恢复；「永久删除源文件」只允许删除 `~/.agents`、`~/.workbuddy` 下的文件，DSH 内置与插件技能仅支持移出
- **查看指南**：点开任意技能直接阅读其 SKILL.md / GUIDE.md 全文

### 2. 技能作用域（聊天框工具行 🧪 按钮 / 输入 `/`）

- 勾选**整个文件夹**或**单个技能**（支持搜索）
- 指定作用的**工作区**与**工作文件**（可多选、可筛选）
- **仅作用于当前会话**：以系统提示词注入形式生效，不影响其他会话；可随时清除
- 在聊天框输入 `/` 也可直接搜索单个技能，选中即插入激活指令（例如 `/cs-research 使用技能「arbor」处理，先读取并遵循 …/GUIDE.md`）

## 安装

### 方式 A：安装发布包（推荐）

1. 下载 release 中的 `dsh-skill-manager-<版本>.tgz`
2. 打开 DSH Desktop → 插件管理器 → 安装本地包（install-local），选择该 tgz
3. 点击顶部横幅的「重启 Harness」（会保留当前会话；宿主半区改动只在启动时应用）

### 方式 B：从源码构建

```bash
git clone https://github.com/<你的用户名>/dsh-skill-manager.git
cd dsh-skill-manager
npm pack   # 产出 dsh-skill-manager-<版本>.tgz
```

然后按方式 A 的第 2-3 步安装。

## 卸载

插件管理器 → 卸载 `dsh-skill-manager`。

## 数据与隐私

- 技能库索引：`~/.dsh/skill-manager-library.json`（含删除墓碑，用于恢复）
- 会话作用域：`~/.dsh/skill-manager-scope.json`
- 纯本地运行：不联网、不上传，只读取上述本地技能目录；「永久删除」仅限用户自己的技能目录

## 开发

纯 JavaScript，**无构建步骤**：

| 文件 | 职责 |
| --- | --- |
| `index.js` | 宿主半区：HTTP API（`/skill-manager/api/*`）+ systemPrompt 注入 |
| `client.js` | Web 半区：React UI（侧边栏/主面板/composer chip/弹层）+ 斜杠菜单源 |
| `cordis.patch.yml` | 安装时把插件插入 profile 的 bundle 栈 |
| `package.json` | `dsh` 字段声明 bundle/client 半区与导出 |

宿主 API 一览：`GET /api/library`、`POST /api/scan`、`GET /api/guide?id=`、`POST /api/delete`（mode: library | source）、`POST /api/restore`、`GET /api/files?root=`、`GET|POST /api/scope`、`GET /api/preview?session=`。

修改后测试 → `npm pack` → 插件管理器安装本地包 → 重启 Harness。

## 兼容性

- DSH Desktop（`engines.dsh`: `>=0.2.2-rc.3 <0.3.0`）

## License

[MIT](./LICENSE)
