# @pangza/log

**已弃用（兼容桩）。**

操作审计落库属于业务能力，已从框架移除。请勿再依赖本包做入库。

- 客户端 IP：`import { getClientIp } from "@pangza/core"`
- 应用日志（pino）：`import { Logger, getLogger } from "@pangza/core"`

旧项目中的 `Application.registry(Log())` / `@Log` 可删除；`Log()` 现为空中间件，仅避免启动报错。
