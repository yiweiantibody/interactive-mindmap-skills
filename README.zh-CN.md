# 交互式思维导图 Skills

这个仓库包含两个可以组合使用的 Agent Skill：

- `interactive-mindmap-builder`：把已经确认的大纲或 `mindmap.json` 生成可展开、可拖动的静态网页，并额外导出单文件 HTML。
- `discussion-to-mindmap-workflow`：一次澄清一个会改变结构的问题，实时记录事实、假设、倾向、决定和待办，再调用前一个 Skill。

生成的网页只使用原生 HTML、CSS 和 JavaScript，不依赖框架、CDN、账号或网络。

## 安装

克隆仓库后，把 `skills/` 下的两个文件夹复制到对应 Agent 的用户 Skill 目录。

Codex：

```bash
mkdir -p ~/.codex/skills
cp -R skills/interactive-mindmap-builder skills/discussion-to-mindmap-workflow ~/.codex/skills/
```

Claude Code：

```bash
mkdir -p ~/.claude/skills
cp -R skills/interactive-mindmap-builder skills/discussion-to-mindmap-workflow ~/.claude/skills/
```

安装后重启 Agent。示例：

```text
使用 $discussion-to-mindmap-workflow，帮我把这段零散想法逐步澄清成一张交互式思维导图。
```

## 输出

每次生成两套内容：

- 可继续编辑的 `index.html`、`styles.css`、`app.js` 和 `mindmap.json`；
- 可以单独双击或转发的 `mindmap-standalone.html`。

右侧详情、五阶段闭环、会议 checklist、Markdown 导出和打印/PDF 都是可选模块。

## 隐私边界

公开仓库只放虚构案例。私人逐字稿、客户名、未公开预算、凭证和本机路径必须留在独立私库，不得作为公开示例提交。

## 验证

```bash
python3 -m unittest discover -s tests -v
bash scripts/verify-public-repo.sh
```
