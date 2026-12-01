# 数据导入

完整、可移植的格式说明见 [Skill 的工作台格式](../skills/kaoyan-school-check/references/workspace-format.md)。

工作台“备份”导出 JSON，“导出报告”生成当前项目 Markdown。导入 JSON 会合并为新副本，不覆盖本机现有项目。AI 生成 JSON 也必须通过格式检查并人工核对来源；导入成功不意味着内容真实。

本项目不收集个人成绩、姓名或考生编号。请在导入之前删除不必要的个人信息，勿将个人工作台备份提交到公开仓库。

网站使用 localStorage，不提供云同步。浏览器清理缓存、隐私模式或更换设备可能导致本机记录不可用，请自行保存 JSON 备份。
