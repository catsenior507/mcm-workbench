# 美赛工作台 · MCM/ICM Workbench

[![CI](https://github.com/catsenior507/mcm-workbench/actions/workflows/ci.yml/badge.svg)](https://github.com/catsenior507/mcm-workbench/actions/workflows/ci.yml)

一款面向上海交通大学数学建模协会备赛场景的 DSH Host-only 插件（非 COMAP 官方产品）。它把赛前准备、选题、方法选择、本地与外部学术文献、可运行 Python 模板、论文脚手架、AI 使用记录和最终 PDF 预检串成一条可回看的流程。

## 这个版本能做什么

- **`mcm_project`**：建立/查看项目；显示 2027 赛程的当前阶段；设置题号、队号、LaTeX 引擎、网络模式和身份词；追加 AI 使用日志；运行本地工具链诊断。
- **`mcm_knowledge`**：读取 6 个方向的题向手册、19 张方法卡和 8 个可运行 Python 模板；按方向、类型或关键词检索；`scaffold` 把模板复制到项目的 `src/<id>/`。
- **`mcm_literature`**：检索本地种子库（审核批次 01 的 20 条记录），也支持 OpenAlex、Crossref、arXiv 的主题词检索；可把选中的外部记录导入 `refs/external-library.jsonl`，读取详情、记录“论点—证据”，并写入 `paper/refs.bib`。
- **`mcm_paper`**：生成 2027 LaTeX 起点；用 pdflatex + biber 直接编译（不依赖 Perl/latexmk）；把主报告和单独的 AI 报告合并；检查 25 页上限、页眉、摘要页、占位符、引用、匿名线索、AI 报告、文件大小。
- **三个运行时技能**：`mcm-contest`、`mcm-research`、`mcm-paper`，告诉 Agent 何时应该调用哪个工具、哪些事情不能做。

## 快速开始

在 DSH 中使用：

```text
用 mcm-project 开始 2027 美赛，我们的题号是 C，队号待定
```

Agent 会优先调用 `mcm_project action=init`。之后可以：

1. `mcm_project action=set` 设置题号、队号、身份词；
2. `mcm_knowledge action=list type=playbook` 选题向手册；
3. `mcm_knowledge action=list type=method` 比较方法卡；
4. `mcm_knowledge action=scaffold id=<method-id>` 生成可运行的 Python 起点，再到 `src/<id>/` 里替换数据与假设；
5. `mcm_literature action=search` 检索本地种子库；不够时用 `action=external`（学术 API）和 `action=import`；
6. 在 `paper/` 写作，按需运行 `mcm_paper action=compile` 和 `action=audit`。

如果项目建在工作区的子目录，可以在 `mcm_project`、`mcm_literature` 和 `mcm_paper` 上传入 `project` 参数，值为工作区内的相对路径。

## 需要说明的边界

- **文献来源有明确边界**：本地种子库 20 条记录来自审核批次 01，目前全部标记为 `pending-review`；外部检索只调用 OpenAlex、Crossref、arXiv 的学术 API，结果标记 `unreviewed`，不调用通用网页搜索。外部结果必须导入并核对原文后才能当作证据。
- **网络开关**：项目默认 `networkMode=keywords`，外部检索只发送用户提供的一行主题关键词；设为 `local-only` 时插件会拒绝外部请求。可通过环境变量 `MCM_OPENALEX_API_KEY` 和 `MCM_CONTACT_EMAIL` 提供个人 OpenAlex key / 联系邮箱。
- **不做自动解题、自动提交或对外上传**；最终建模和引用选择由队伍负责。
- **没有独立 Web 面板**；第一版通过对话和项目文件工作。
- **LaTeX 模板**按 2027 规则重写了摘要页、页眉和 25 页约束。当前模板使用本机可用的核心宏包；不依赖 Perl/latexmk。若扩展宏包，先在目标机器上实际编译。
- 当前模板字体使用 Latin Modern（本机可用的可缩放字体）。官方模板用的 `newtx` 在本机未安装；若你在自己的 TeX 环境里安装了它，也应先实际编译再替换。
- 模板和种子库不包含 COMAP 标志、商标或受版权限制的论文 PDF；文献工具只附带元数据与链接。

## 环境要求

必需：DSH 0.3.0-rc.2 或兼容版本；`pdflatex`（或显式配置的 `xelatex`）、`biber`、`pdfinfo`、`pdftotext`、`pdfunite`。

不需要 `latexmk`。`doctor` 会报告每个工具的可用性和版本，并检查 8 个 Python 模板所需的 `numpy / scipy / pandas / matplotlib / scikit-learn / statsmodels / networkx`。
Python 模板的最小依赖版本见 `templates/python/requirements.txt`。

## 项目产物

执行 `mcm_project action=init` 后，工作区会出现：

```text
.mcm/project.json      项目设置
.mcm/private.json      身份词（已加入 .gitignore）
.mcm/ai-log.jsonl      AI 使用日志
paper/main.tex         主报告
paper/config.tex       由项目设置生成
paper/refs.bib         参考文献
paper/ai_use_report.tex  单独的 AI 报告
paper/ai_use_report_body.tex  报告正文
refs/evidence.jsonl    论点—证据记录
refs/external-library.jsonl  导入的外部学术记录（首次 import 时创建）
reports/preflight.json / .md  审计结果
```

编译产物位于 `paper/build/`：主报告、AI 报告、合并后的 `submission.pdf`，以及设置了队号时的 `<队号>.pdf`。

## 2027 规则数据

内置规则快照来源为 COMAP 官方说明页，核对日期 2026-12-22。关键点：

- 比赛：2027-01-28 17:00 EST 至 2027-02-01 20:00 EST；
- 北京时间：2027-01-29 06:00 开赛，2027-02-02 09:00 停止修改，10:00 前提交；
- 主报告不超过 25 页，范围包括摘要页、目录、参考文献、附录和代码；
- AI 使用报告附在主报告之后，不计入 25 页；
- 每页页眉需要有队号和页码；身份信息不得出现；
- 最终文件以队号命名，文件必须小于 25MB。

**官方规则始终优先。** 比赛前请再次核对 COMAP 的当年规则和 AI 政策。

## 已知限制（0.2）

- 外部检索结果来自学术索引，元数据、版本和许可仍需人工核对；本插件不保证与出版社版本一致。
- OpenAlex 无 API key 时使用共享日配额，可能被限流；Crossref 和 arXiv 不依赖该配额。可用 `MCM_OPENALEX_API_KEY` 提供自己的 key。
- 8 个 Python 模板是教学/起步实现，使用合成数据，不会自动变成赛题答案；替换数据后请重新验证。
- AI 使用日志目前由 Agent/队伍决定何时写入，未自动捕获所有 DSH 对话；
- AI 报告的 pdfLaTeX 模板不能排版中文；AI 使用条目需要用英文/ASCII 填写（主报告本来就是英文）；
- 文献库与外部导入记录的 DOI、版本和 license 仍可能在字段上与出版社页面不一致；本插件不做独立校对；
- 还没有 Web 工作台面板。

## 安装

先获取源码：

```bash
git clone https://github.com/catsenior507/mcm-workbench.git
```

然后在 DSH 的插件管理界面选择这个本地插件目录，或使用 `plugin_manager` 的 `install_bundle` 指向该目录。安装后可以在插件详情页看到本说明，并在新会话中看到三个 `mcm-*` 技能和四个 `mcm_*` 工具。

公开源码仓库：<https://github.com/catsenior507/mcm-workbench>

## 开发与测试

从仓库根目录运行：

```bash
npm test
python test/python-template-smoke.py
```

Node 测试不依赖网络或 TeX 工具；Python 冒烟测试使用一个临时工作目录运行 8 个模板并检查声明的输出文件。Python 模板依赖见 `templates/python/requirements.txt`。
