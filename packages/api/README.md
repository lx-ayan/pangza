# @pangza/api

为 Pangza 已注册路由生成 OpenAPI 3，并挂载 Vue3 + TDesign 接口文档站（调试台、多页签、响应字段 `// 描述`）。

## 文档

https://pangza-express-admin.pages.dev/

模块说明：https://pangza-express-admin.pages.dev/docs/modules/Api

## 安装

```bash
npm i @pangza/api
```

```ts
import { EnableApi } from "@pangza/api";
import { Application } from "@pangza/core";

Application.registry(
  EnableApi({
    title: "My API",
    path: "/api-docs",
    author: "Team",
    contact: { email: "dev@example.com" },
  })
)
  .scan(__dirname)
  .start();
```

- 文档站：`GET /api-docs/`
- OpenAPI：`GET /api-docs/openapi.json`
- Postman：`GET /api-docs/postman.json`
