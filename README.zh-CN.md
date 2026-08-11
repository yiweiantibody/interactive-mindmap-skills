# 交互式思维导图 Skills

[English README](README.md)

很多思维导图，是在你已经想清楚之后才开始画的。

我的问题通常发生得更早。脑子里有一个还没定义好的中心点，旁边散着几个不知道该不该放在一起的分支，还有一个我暂时说不清楚的决定。如果这时直接把内容总结得很整齐，反而可能把没有想清楚的地方藏起来。

我做这两个 Agent Skill，就是为了这个阶段。一个 Skill 陪你把结构想清楚，另一个把已经确认的结构做成可以点击展开、拖动和继续编辑的 HTML 思维导图。

![两个 Skill 生成的虚构社区工作坊示例](docs/community-workshop-preview.png)

上面是一个完全虚构的例子。点击一个圈，它的直接分支才会出现。拖动一个圈，连线会跟着移动。

## 我应该用哪一个？

如果你的想法还很零散，用 `discussion-to-mindmap-workflow`。

它会一次只问一个问题，边聊边做结构化记录。事实、假设、你现在的倾向、团队已经做出的决定、还没回答的问题、待办和需要保留的原话，会分开记录。结构没有经过你确认之前，它不会直接开始画图。

```text
使用 $discussion-to-mindmap-workflow。

我想跟你讨论一个决定。请一次问我一个问题，边聊边做结构化记录，
最后帮我把结果做成交互式思维导图。不要替我决定结构。
```

如果你已经有确认过的大纲、Markdown 或 `mindmap.json`，用 `interactive-mindmap-builder`。

```text
使用 $interactive-mindmap-builder，把这份已经确认的大纲做成交互式思维导图。
保留红色和蓝色的重点，加入右侧详情，最后同时给我可编辑的项目文件和单文件 HTML。
```

如果输入是一张截图，Skill 会先把它理解成一份待确认的结构。你确认以后，它才开始生成网页。图片里看不清楚的关系不会被默认为事实。

## 最后会得到什么？

每次生成两套内容：

1. 可以继续修改的 `index.html`、`styles.css`、`app.js` 和 `mindmap.json`。
2. 可以本地打开或直接转发的 `mindmap-standalone.html`。

默认交互包括：

- 点击一个圈，只展开它的直接分支；
- 连线先出现，新节点随后出现；
- 节点可以拖动，连线实时跟随；
- 浏览器保存节点位置和已经展开的分支；
- 支持键盘、减少动态效果和窄屏显示。

默认视觉使用米纸色、黑色、红色和蓝色。字体、颜色和重点方向都可以在 `mindmap.json` 里调整。

右侧详情、三到七级闭环、会议 checklist、Markdown 导出和打印或 PDF 都是可选模块。地图不需要时，不会强行加入。

## 先看看虚构示例

在仓库里运行：

```bash
cd examples/community-workshop
python3 -m http.server 8000
```

然后打开 `http://127.0.0.1:8000/`。

这个例子讨论的是一个小型社区工作坊，不包含客户资料、私人逐字稿、真实预算或真实姓名。

## 安装

克隆仓库后，把 `skills/` 下的两个文件夹复制到 Agent 的用户 Skill 目录。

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

安装以后重启 Agent。如果你只需要其中一个，也可以只复制对应的 Skill 文件夹。

## 这两个 Skill 不会替你决定什么？

网页可以让结构变得可见，但不能证明这个结构就是对的。

讨论 Skill 会把不同类型的信息分开，最后的文字、关系和决定仍然由用户确认。网页里画出了一个闭环，也不等于现实中的流程真的闭环。是否通过，仍然要看真实工作里的验收结果。

## 隐私边界

这个仓库只使用虚构案例。私人逐字稿、客户名、未公开预算、凭证和本机路径，必须留在单独的私有项目里。

两个 Skill 都不会自行发布或部署网页。先做本地预览、测试和隐私检查，再由用户决定是否分享。

## 验证仓库

```bash
python3 -m unittest discover -s tests -v
bash scripts/verify-public-repo.sh
```

## License

MIT
