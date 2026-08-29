<div align="center">

# CloseLoop

Documentation / 文档：[English](./README.md) · **简体中文**

### 记录，判断，关闭，然后放心忘记。

一款克制的单用户认知管理 PWA。它不催促你完成更多，
而是帮助悬而未决的问题获得明确状态，让它们不再持续占用注意力。

![Node.js 22+](https://img.shields.io/badge/Node.js-22%2B-315c49?style=flat-square&logo=nodedotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-315c49?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-315c49?style=flat-square&logo=typescript&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-315c49?style=flat-square&logo=pwa&logoColor=white)
[![CI](https://github.com/BrownieCoder/closeloop/actions/workflows/ci.yml/badge.svg)](https://github.com/BrownieCoder/closeloop/actions/workflows/ci.yml)

![CloseLoop 社交预览图](public/og.zh-CN.png)

</div>

## 为什么做 CloseLoop

很多事情并不紧急，却会因为没有明确结论而不断回到脑中：要不要做、现在要不要决定、是否还值得继续比较。

普通待办工具擅长追踪“要完成什么”，却不一定适合处理这些还没有成为任务的问题。CloseLoop 为它们提供一条更短的路径：

```text
记录 → 判断 → 关闭 → 忘记
```

这里的“忘记”不是删除，也不是假装问题不存在。它是在留下当时的结论和上下文之后，允许注意力暂时离开；如果以后真的出现重要新信息，仍然可以带着完整历史重新打开。

## 一条完整的闭环

```mermaid
flowchart LR
  A[快速记录] --> B{现在需要处理吗}
  B -->|是| C[现在]
  B -->|稍后| D[以后]
  B -->|依赖外部条件| E[等待]
  C --> F[写下当前结论]
  D --> F
  E --> F
  F --> G[关闭并保留快照]
  G --> H{出现实质性变化吗}
  H -->|没有| I[继续关闭]
  H -->|有| J[重新打开]
```

## 怎么理解“适时停下”

CloseLoop 不是靠更强的意志力压住念头，而是给反复思考设置一个可检查的边界：

- **先记录，不强记。** 把问题放进可靠的地方，不要求自己一直在脑中保留它。
- **一次只判断当前状态。** 现在处理、以后再看，或等待外部条件，不必一次解决全部。
- **允许“够用”的答案。** 当继续分析没有带来新信息时，可以写下当前结论并停止追加投入。
- **重新打开需要理由。** 新事实、显著损失或难以逆转的影响值得重新评估；只是再次想起，不一定需要从头来过。
- **高影响问题保留谨慎。** 对健康、法律、财务等需要专业知识的重要决定，CloseLoop 只能保存思考过程，不能替代相应领域的专业意见。

“关闭”不是永久承诺，而是一项有记录、可复盘的阶段性决定。

CloseLoop 不是医疗或心理健康产品，不提供诊断、治疗或效果承诺，也不能替代专业支持。

## 功能

- 快速记录尚未理清的问题，无需先分类
- 用「收件箱 / 现在 / 以后 / 等待 / 已关闭」建立明确状态
- 记录影响程度、补充说明、等待对象、当前决定和复查日期
- 关闭时保存决定快照，重新打开时保留反思记录
- 用规则式问题检查是否真的出现了新情况
- 搜索标题、记录与结论，并按状态或影响筛选
- 首页每天展示一句低压力鼓励，100 天内不重复
- 支持浅色、深色和跟随系统
- 默认使用英文，也可切换至简体中文；语言偏好只保存在当前设备
- 可安装为 PWA，适配移动端安全区域

当前版本刻意不包含 AI、分析统计、广告、连续打卡、游戏化、协作、通知、附件或外部数据集成。

## 隐私边界

CloseLoop 可能保存个人判断和思考记录，因此部署边界比功能数量更重要：

- 产品数据以 D1 为权威存储，不写入浏览器本地存储。
- `localStorage` 只保存当前设备的外观和语言偏好。
- Service Worker 只缓存应用外壳与静态资源，不缓存 `/api` 数据请求。
- API 响应使用 `private, no-store`，降低中间缓存保留个人内容的风险。
- 当前版本不会向 AI、分析统计、广告或其他第三方数据服务发送数据。
- 仓库不提交 `.env`、本地数据库或具体部署实例的托管标识。

> [!IMPORTANT]
> CloseLoop 按单用户场景设计，代码本身不包含账号或身份验证系统。公开部署前，必须在托管层增加可靠的身份验证与访问控制。D1 数据也不是端到端加密，部署者仍需负责权限、备份与删除策略。

## 本地运行

要求：Node.js 22.13 或更高版本。

```bash
git clone https://github.com/BrownieCoder/closeloop.git
cd closeloop
cp .env.example .env.local
npm ci
npm run dev
```

开发运行时会创建项目本地的 D1 数据库，并在首次运行时加入四条完全虚构的演示记录。删除演示记录后，它们不会再次自动生成。生产数据库默认从空库开始。

常用检查命令：

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## 自托管

CloseLoop 的目标运行环境是 Cloudflare Workers 与 D1。自托管时需要：

1. 创建自己的 D1 数据库，并以 `DB` 作为 Worker binding。
2. 设置 `NEXT_PUBLIC_SITE_URL`，用于生成正确的规范网址与社交分享地址。
3. 使用自己的构建与 Worker 部署流程。
4. 在公网入口配置 HTTPS、身份验证和访问限制。
5. 根据记录的敏感程度安排备份、恢复和删除策略。

如果使用 OpenAI Sites，请从 `.openai/hosting.example.json` 创建自己的本地托管配置。真实的 `.openai/hosting.json` 会包含部署实例标识，因此已被 Git 忽略。

## 技术栈

| 层级   | 选择                                                      |
| ------ | --------------------------------------------------------- |
| 界面   | React 19、TypeScript 5.9、Tailwind CSS 4、Base UI、Lucide |
| 运行时 | vinext、Vite 8、Cloudflare Workers                        |
| 数据   | Cloudflare D1、Drizzle ORM                                |
| PWA    | Web App Manifest、Service Worker                          |
| 质量   | Node.js Test Runner、Oxlint、Oxfmt、GitHub Actions        |

## 项目状态

CloseLoop 目前是一个聚焦单用户闭环的早期版本。欢迎通过 GitHub Issues 提交可复现的问题或边界清晰的建议，但请勿在公开 Issue、截图或日志中粘贴真实个人记录。

## License

当前尚未声明开源许可证。在许可证补充之前，仓库内容可公开查看，但不自动授予复制、修改或分发许可。
