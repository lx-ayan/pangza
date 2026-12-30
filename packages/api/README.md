# @pangza/api

从框架已注册路由生成 OpenAPI，并提供 Vue3 文档调试页（对齐 Swagger UI 体验流程）。

## 能力

- 自动收集 `Application.GET` / `@GetMapping` / `registerRoute` 等挂入框架的路由
- 文档站：Vue3 + TDesign + vue-router + pinia
  - 首页：接口数量统计（GET / POST / PUT / DELETE）、API 主体信息
  - 多页签：本地持久化；右键可关闭当前 / 其他 / 全部；刷新保持当前路由
  - 接口详情路由：`/api-docs/endpoint/:method/...`
  - 调试台：Params / Body / Headers / Cookies；发送后响应 JSON 按 schema 追加 `// 描述`
- 机器可读导出（无 UI 入口，可直接请求）：
  - OpenAPI：`GET {path}/openapi.json`
  - Postman Collection：`GET {path}/postman.json`

## 快速使用

```ts
import { EnableApi } from "@pangza/api";

Application.registry(
  EnableApi({
    title: "My API",
    path: "/api-docs",
    version: "1.0.0",
    description: "业务接口文档",
    author: "Team",
    contact: { name: "Team", email: "dev@example.com", url: "https://example.com" },
  })
).start();
```

| 地址 | 说明 |
| --- | --- |
| `GET /api-docs/` | 文档站首页 |
| `GET /api-docs/endpoint/get/api/user/list` | 某接口详情（示例） |
| `GET /api-docs/openapi.json` | 全量 OpenAPI 3 |
| `GET /api-docs/postman.json` | 全量 Postman Collection v2.1 |

### EnableApi 选项

| 字段 | 说明 |
| --- | --- |
| `title` | 文档标题 / OpenAPI `info.title` |
| `path` | 挂载前缀，默认 `/api-docs` |
| `version` | OpenAPI `info.version` |
| `description` | OpenAPI `info.description` |
| `author` | 写入 `info.x-author`，并回填 `contact.name` |
| `contact` | `{ name?, email?, url? }` → OpenAPI `info.contact` |
| `serverUrl` | OpenAPI `servers[0].url`；默认取当前请求 origin |

## 装饰器

| 装饰器 | 作用位置 | 说明 |
| --- | --- | --- |
| `@Api` | 类 | 模块信息（名称 / 说明 / tags） |
| `@ApiItem` | 方法 | 接口摘要、参数、请求/响应 DTO |
| `@ApiRequest` | 类 | 请求 DTO 说明 |
| `@ApiRequestItem` | 字段 | 字段说明、类型、必填、示例、`ref` 嵌套 |
| `@ApiResponse` | 类 | 响应 DTO 说明 |
| `@ApiResponseItem` | 字段 | 响应字段说明；嵌套用 `ref` |

```ts
import {
  Api,
  ApiItem,
  ApiRequest,
  ApiRequestItem,
  ApiResponse,
  ApiResponseItem,
} from "@pangza/api";
import {
  AuthIgnore,
  Controller,
  GetMapping,
  PostMapping,
  RequestBody,
  RequestQuery,
} from "@pangza/core";

@ApiRequest({ description: "创建用户入参" })
class CreateUserDto {
  @ApiRequestItem({
    description: "用户名",
    type: "string",
    required: true,
    example: "admin",
  })
  name!: string;

  @ApiRequestItem({ description: "邮箱", type: "string", required: false })
  email?: string;
}

/** 嵌套元素：先定义订单 DTO */
@ApiResponse({ description: "订单摘要" })
class OrderVo {
  @ApiResponseItem({
    description: "订单号",
    type: "string",
    required: true,
    example: "ORD-1001",
  })
  orderId!: string;

  @ApiResponseItem({ description: "金额（分）", type: "integer", required: true })
  amount!: number;
}

@ApiResponse({ description: "用户信息（含订单列表）" })
class UserVo {
  @ApiResponseItem({ description: "用户 ID", type: "string", required: true })
  id!: string;

  @ApiResponseItem({ description: "用户名", type: "string", required: true })
  name!: string;

  /**
   * 嵌套数组：
   * - `type: "array"` 表示字段是数组
   * - `ref: OrderVo` 表示元素结构
   * 调试响应里会在对应字段后追加 `// 描述`
   */
  @ApiResponseItem({
    description: "用户订单列表",
    type: "array",
    ref: OrderVo,
  })
  orders?: OrderVo[];
}

/** 对象嵌套（非数组）用 `type: "object"` + `ref` */
// @ApiResponseItem({ description: "扩展信息", type: "object", ref: ExtraVo })
// extra?: ExtraVo;

@Api({ name: "用户", description: "用户模块" })
@Controller("/api/user")
export class UserController {
  @ApiItem({
    summary: "用户列表",
    description: "分页查询用户",
    params: [
      {
        name: "page",
        in: "query",
        type: "integer",
        required: false,
        description: "页码",
        example: 1,
      },
    ],
    response: UserVo,
  })
  @GetMapping("/list")
  @AuthIgnore()
  list(@RequestQuery() query: { page?: string }) {
    return { list: [], page: Number(query?.page ?? 1) };
  }

  @ApiItem({
    summary: "创建用户",
    description: "提交用户基础信息",
    request: CreateUserDto,
    response: UserVo,
  })
  @PostMapping("/create")
  @AuthIgnore()
  create(@RequestBody() body: CreateUserDto) {
    return { id: "1", name: body.name };
  }
}
```

也可在 `@GetMapping(path, { api: {...} })` / `registerRoute` 上写 `api` 元数据；与装饰器同时存在时，装饰器字段优先合并。

## 本地示例

仓库内 `test` 工程已接入文档站：

```bash
cd test
npm run dev
```

浏览器打开：http://localhost:5279/api-docs/
