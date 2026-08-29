# 安全策略

[English](./SECURITY.md)

CloseLoop 可能保存带有个人敏感性的判断与思考记录。处理安全报告和部署配置时，应始终把 Loop 内容视为私密数据。

## 报告安全问题

请使用 GitHub 的 Private vulnerability reporting 提交安全问题。不要在公开 Issue 中包含凭据、部署标识、数据库导出、真实记录截图，或可能暴露他人数据的复现步骤。

普通问题可以公开提交，但复现内容必须使用完全虚构的数据。

## 部署边界

CloseLoop 面向单用户设计，不包含应用级账号系统。任何公网部署都必须在托管层提供身份验证与访问控制。

部署前请确认：

- 站点只对预期用户开放；
- 使用独立的 D1 数据库，并遵循最小权限原则；
- `.env`、`.dev.vars`、本地数据库和 `.openai/hosting.json` 不进入 Git；
- 备份、恢复和删除流程已经验证；
- 生产数据不会复制到开发环境或公开问题中；
- 应用只通过 HTTPS 提供服务。

## 数据处理说明

- 产品记录存储在 D1。
- 浏览器 `localStorage` 只用于保存当前设备的外观与语言偏好。
- `/api` 响应使用 `Cache-Control: private, no-store`。
- Service Worker 不缓存 `/api` 请求。
- 当前项目不包含 AI 提供方、分析 SDK 或外部数据集成。
