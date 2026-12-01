# 工作台 JSON 格式 v1

网站通过“导入 JSON”合并为新项目，不覆盖已有记录。最多30个项目、每个项目100条材料、文件2MB。具体年份按实际任务填写，日期为实际访问/记录日，不得填未来日期。

```json
{
  "version": 1,
  "projects": [{
    "id": "unique-project-id",
    "school": "目标大学",
    "department": "目标学院",
    "program": "目标专业",
    "code": "",
    "study": "full",
    "year": 2027,
    "question": "核查一志愿与调剂规则",
    "demo": false,
    "evidence": []
  }]
}
```

证据对象字段：

| 字段 | 取值 |
| --- | --- |
| id | 项目内唯一字符串 |
| category | scoring / first / interview / eligibility / timeline |
| type | official / roster / feedback |
| scope | program / school / national |
| year | 该材料实际适用的入学年份，不能把历史材料年份改成目标年份 |
| title | 文件原文标题或统计主题 |
| summary | 必要摘录或忠实转述；统计需写口径、分母、排除项及缺失范围，最多4000字 |
| url | 具体原文 HTTP/HTTPS 链接，不含登录凭据 |
| checked | 布尔值；实际打开并核对原文才为 true，搜索摘要不足以标记 |
| checkedAt | 实际访问/记录日期 YYYY-MM-DD（北京时间） |

项目 code 可为空，非空须6位，前4位数字、后2位为数字或大写字母（例如0403Z1）；study 取 full / part。demo=true 专门标记虚构项目，导出不能去掉。不要将真实项目与虚构材料混合。

网站的“目标范围原文”计数仅纳入：非演示、同年度、program 范围、非反馈、checked=true 的材料。该计数不代表事实认证、风险评级或录取概率。来源范围不能仅为获得计数而填 program。
