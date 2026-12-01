# 择校有据 · Kaoyan School Check

**把学长查学校的过程，做成可以复用的工具。** 免费开源的考研择校核查工作台与 AI Skill。

**[打开在线工作台](https://liuye-collab.github.io/kaoyan-school-check/)** · [查看 Skill](skills/kaoyan-school-check)

![择校有据桌面预览](docs/preview.jpg)

输入具体招生项目，按专业课与成绩、一志愿与调剂、复试规则、报考条件、时间安排整理材料；保留来源、适用年份、范围与不确定性。

## 能做什么

- 手机及桌面浏览器使用；无账号、无 API 密钥、无第三方依赖。
- 目标项目管理，官方文件、名单统计与个人反馈分类记录。
- 识别旧年份、宽范围与未核对材料，支持双项目对比。
- 为目标生成联网 AI 核查指令；配套 Skill 引导实际检索。
- 工作台 JSON 导入/备份、项目 Markdown 报告导出。
- 本机 localStorage 保存，不上传用户记录，不加载统计脚本。

**v0.1 是核查工作台＋Skill。网页不自动联网检索或调用模型，也没有全国真实院校报告数据库。两份内置演示为虚构项目，所有导出保留标记。** 原文核对标记由记录者填写，导入不等于平台认证；记录条数不代表风险或录取概率。

## 网站使用

1. 添加学校、学院、专业、学习方式及入学年份。
2. 添加官方材料，或生成指令交给支持联网的 AI，再按 [格式](docs/data-format.md) 导入 JSON。
3. 核对来源、年份与范围；缺失和冲突明确保留。
4. 对比项目，导出报告；定期备份 JSON。

## 使用 Skill

Skill 路径：[`skills/kaoyan-school-check`](skills/kaoyan-school-check)。它依赖宿主 AI 的联网或文件阅读能力；本仓库不提供模型服务。

在 Codex 中安装：将该文件夹完整复制到 `~/.codex/skills/kaoyan-school-check`，保留 `SKILL.md` 与 `references/`，然后重新打开会话。若同名目录已存在，先比较内容，不覆盖已有版本。

也可以在支持 GitHub Skill 安装的工具中提供仓库地址和上述子目录。具体支持范围以该工具为准。

调用示例：

> 使用 $kaoyan-school-check 核查我准备报考的【入学年份】【学校】【学院】【专业代码与名称】【学习方式】，重点看一志愿与调剂排名、复试成绩公式及匿名措施。每项附原文依据，明确历史材料与待核实信息，并输出可导入工作台的 JSON。

## 本地运行与验证

Node.js 22 或更高版本，无需 npm install：

```bash
git clone https://github.com/liuye-collab/kaoyan-school-check.git
cd kaoyan-school-check
node scripts/serve.mjs
```

打开终端输出的 `http://127.0.0.1:4173`。不要直接双击 HTML，浏览器对本地文件的模块与 JSON 读取有限制。

```bash
node --test
node scripts/build.mjs
```

静态构建位于 `dist/`；所有资源使用相对路径，支持 GitHub Pages 项目子路径。Pages 可选择从 `main` 分支的根目录部署，根目录 `.nojekyll` 用于禁用 Jekyll。

## 数据与贡献

详见 [证据规则](skills/kaoyan-school-check/references/evidence-rules.md) 与 [数据格式](docs/data-format.md)。提报资料请给出官方直接链接、适用年份和具体招生项目，不提交个人信息或未经证实的院校指控。

当前内置资料入口在 `data/sources.json`，标注了开发时访问日期，使用时仍应重新确认。来源内容的权利归原发布者；仓库只提供必要说明与链接。

宣传和录屏可参考 [上线演示稿](docs/launch.md)，按实际已完成能力调整。

## 许可

原创代码、Skill 和文档采用 [MIT](LICENSE) 许可。外链招生材料不因本项目采用 MIT 而改变其原有权利。

## 体育考研院校库（2027入学）

截至2026-12-02，57所院校、188条学院/专业/学习方式记录，155条已读具体条目、32条部分字段待核实、1条招生线索。支持搜索、地区/学位/学习方式筛选、官方出处、加入核查目标，以及JSON和CSV下载。不是全国全量库：研招网分页登录限制、目录附件和未读资料均保留缺口，尚未汇总历年分数及录取。

- [数据口径与更新说明](docs/sports-data.md)
- [正式目录](data/sports-2027.json)
- [检索覆盖台账](data/sports-coverage.json)

目录来源加入工作台后保留为未核对材料，用户需要自行检查原文。未知学习方式不会默认为全日制；0403Z1等自主设置代码可以保存。
