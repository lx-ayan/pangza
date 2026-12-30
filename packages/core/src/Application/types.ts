import type { AuthCheckMode } from "@pangza/auth";
import type {
  RateLimitOption,
  RepeatSubmitOption,
} from "@pangza/redis";

/** 回调入参来源（RouteOption.paramType / 兼容旧写法） */
export enum ParamType {
  BODY = "body",
  QUERY = "query",
  PARAMS = "params",
  HEADER = "header",
  COOKIE = "cookie",
  PATH = "path",
  /** application/x-www-form-urlencoded 或 multipart 字段（需 urlencoded / multer 等） */
  FORM = "form",
}

/** 参数装饰器注入来源 */
export type ParamInjectSource =
  | "body"
  | "query"
  | "path"
  | "header"
  | "cookie"
  | "form";

/** 单个形参的注入元数据 */
export interface MethodParamMeta {
  /** 形参下标 */
  index: number;
  source: ParamInjectSource;
  /** @RequestPath(index) 时按路径参数顺序取值 */
  pathIndex?: number;
  /** @RequestForm("field") 时取单个表单字段 */
  name?: string;
}

/**
 * `Application.getApp().get|post|put|delete(path, handler)` 的返回值，
 * 再交给 `Application.registerRoute(def, option)` 挂入框架路由管道。
 */
export interface ExpressRouteDef {
  readonly __pangzaRoute: true;
  method: "get" | "post" | "put" | "delete";
  path: string;
  handler: (...args: any[]) => any;
}

/** getApp() 上用于定义框架路由的 HTTP 方法（返回 ExpressRouteDef） */
export type ExpressRouteMethod = (
  path: string,
  handler: (...args: any[]) => any
) => ExpressRouteDef;

/** 文档参数位置（写入 OpenAPI） */
export type RouteApiParamIn =
  | "path"
  | "query"
  | "header"
  | "cookie"
  | "body";

/** 文档参数类型（写入 OpenAPI schema.type） */
export type RouteApiParamType =
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "array"
  | "object"
  | "file";

/** 单个接口参数的文档描述 */
export interface RouteApiParam {
  /** 参数名 */
  name: string;
  /**
   * 参数位置；省略时：路径里有 `:name` → path，否则 query。
   * `body` 会写入 requestBody.properties。
   */
  in?: RouteApiParamIn;
  /** 参数说明 */
  description?: string;
  /** 参数类型，默认 string */
  type?: RouteApiParamType;
  /** 是否必填；path 参数默认 true，其余默认 false */
  required?: boolean;
  /** 示例值 */
  example?: unknown;
}

/**
 * 路由级接口文档（供 @pangza/api 生成 OpenAPI / 文档页）。
 *
 * @example
 * Application.registerRoute(
 *   Application.getApp().get('/api/order/get', handler),
 *   {
 *     api: {
 *       summary: '查询订单',
 *       description: '按订单号查询详情',
 *       params: [
 *         { name: 'orderId', in: 'query', type: 'string', required: true, description: '订单号' },
 *       ],
 *     },
 *   }
 * );
 */
export interface RouteApiOption {
  /** 接口摘要（列表标题） */
  summary?: string;
  /** 接口详细说明 */
  description?: string;
  /** 文档分组；不传则用 Controller 名或路径首段 */
  tags?: string[];
  /** 操作 ID；不传则自动生成 */
  operationId?: string;
  /** 参数列表：描述 / 类型 / 是否必填 */
  params?: RouteApiParam[];
  /** 标记为弃用 */
  deprecated?: boolean;
}

/** 路由级鉴权 / 入参 / 日志 / 限流 / 防重复提交 / 文档配置 */
export interface RouteOption {
  /**
   * 接口文档元数据（描述、参数类型、是否必填等）。
   * 仅影响 @pangza/api 文档，不影响运行时校验。
   */
  api?: RouteApiOption;
  auth?: {
    /** 需要的权限（需已注册 Auth） */
    permissions?: string[];
    /** 需要的角色（需已注册 Auth） */
    roles?: string[];
    /** 为 true 时跳过登录校验 */
    ignore?: boolean;
    /**
     * 角色数组校验模式，默认取 Auth.checkMode（OR）。
     * OR：命中任一角色；AND：必须具备全部角色。
     */
    roleMode?: AuthCheckMode;
    /**
     * 权限数组校验模式，默认取 Auth.checkMode（OR）。
     * OR：命中任一权限；AND：必须具备全部权限。
     */
    permissionMode?: AuthCheckMode;
  };
  /**
   * 接口限流（Redis Lua，对齐 Java @RateLimiter）。
   * 传 `{}` 使用默认 time=2/count=1。
   */
  rateLimit?: RateLimitOption;
  /**
   * 防重复提交（Redis，对齐 Java @RepeatSubmit）。
   * 传 `{}` 使用默认 interval=3000ms。
   */
  repeatSubmit?: RepeatSubmitOption;
  /**
   * 回调入参来源；无参数装饰器时生效。
   * 普通路由：单参为该来源；flux/raw：第一参为该来源，第二参仍为 res。
   */
  paramType?: ParamType;
  /** 参数装饰器元数据；有则按形参逐个注入 */
  params?: MethodParamMeta[];
  /**
   * 为 true 时不包装 ResponseData。无装饰器时默认 (req, res)；
   * 配 paramType 时为 (body|query|…, res)。用于文件下载 / 流式响应等。
   */
  raw?: boolean;
  /**
   * 为 true 时按 SSE 返回：自动写好 event-stream 头。
   * 无装饰器时默认 (req, res)；配 paramType 时第一参按来源注入、第二参 res。
   * 业务侧 `res.write('data: ...\\n\\n')` / `res.end()`。也可用 `@Flux()`。
   */
  flux?: boolean;
  /** @Validate 开启入参校验 */
  validate?: boolean;
  /** design:paramtypes，供 @Validate 使用 */
  paramTypes?: Function[];
}

/**
 * 应用启动成功后回调（listen 成功）。
 * 实现类需已由 `@Component` / `@Service` / `@Mapper` / `@Controller` 注册进容器。
 *
 * @example
 * @Component()
 * class Warmup implements ApplicationInit {
 *   async init() { await Redis.ping(); }
 * }
 */
export interface ApplicationInit {
  init: () => void | Promise<void>;
}

/**
 * 应用结束前回调（SIGINT / SIGTERM）。
 *
 * @example
 * @Component()
 * class Cleanup implements ApplicationDestroy {
 *   async destroy() { await Redis.disconnect(); }
 * }
 */
export interface ApplicationDestroy {
  destroy: () => void | Promise<void>;
}