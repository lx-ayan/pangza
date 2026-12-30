/** 角色 / 权限数组内部的校验模式 */
export type AuthCheckMode = "OR" | "AND";

/** 登录账号 ID，兼容数字主键与字符串账号 */
export type LoginId = string | number;

/**
 * Token 风格（对齐 Sa-Token token-style）
 * - uuid / simple-uuid / random-* / tik：随机串
 * - jwt：使用 jsonwebtoken 签发
 */
export type TokenStyle =
  | "uuid"
  | "simple-uuid"
  | "random-32"
  | "random-64"
  | "random-128"
  | "tik"
  | "jwt";

/** 登录会话（对齐 Sa-Token 的 token-session） */
export interface AuthSession {
  /** 当前会话 token */
  token: string;
  /** 登录账号 */
  loginId: LoginId;
  /** 登录设备标识（多端：web / app / pc 等） */
  device?: string;
  /** 角色列表 */
  roles: string[];
  /** 权限列表 */
  permissions: string[];
  /** 展示用用户名（写操作日志等） */
  username?: string;
  /** 头像 */
  avatar?: string;
  /** 创建时间戳（ms） */
  createTime: number;
  /** 过期时间戳（ms）；timeout=-1 时可为 Number.MAX_SAFE_INTEGER */
  expireTime: number;
  /** 最近活跃时间（ms），用于 activity-timeout */
  lastActiveTime: number;
}

/**
 * Auth 会话存储所需的 Redis 能力（可自定义实现）。
 *
 * - 可直接传 `@pangza/redis` 的 `Redis` 类
 * - 也可用自有客户端实现本接口后传入 `Auth({ redis })`
 *
 * 键约定（由框架写入）：`auth:token:{token}`、`auth:uid:{loginId}`
 */
export interface AuthRedisClient {
  /** 写入 JSON；`ttlSeconds` 有值时设置过期（秒） */
  setJSON(key: string, value: unknown, ttlSeconds?: number): Promise<void>;
  /** 读取 JSON；不存在返回 `null` */
  getJSON<T = unknown>(key: string): Promise<T | null>;
  /** 删除一个或多个 key，返回删除个数 */
  del(...keys: string[]): Promise<number>;
  /** 集合添加 member */
  sAdd(key: string, ...members: string[]): Promise<number>;
  /** 集合全部 member */
  sMembers(key: string): Promise<string[]>;
  /** 集合移除 member */
  sRem(key: string, ...members: string[]): Promise<number>;
  /**
   * 设置 key 过期秒数（可选，但多端登录清理 uid set 时建议实现）。
   * 不实现则 uid 集合可能残留幽灵 member。
   */
  expire?(key: string, ttlSeconds: number): Promise<boolean>;
  /**
   * 剩余 TTL 秒数（可选）：`-1` 永不过期，`-2` 不存在。
   * 与 `expire` 配合，多端登录时只延长、不缩短 uid set 过期。
   */
  ttl?(key: string): Promise<number>;
}

/** 登录额外参数 */
export interface LoginOptions {
  roles?: string[];
  permissions?: string[];
  username?: string;
  avatar?: string;
  /** 设备标识，多端登录区分 */
  device?: string;
  /** 覆盖本次会话超时（毫秒）；不传用全局 timeout */
  timeout?: number;
}

/** Auth 中间件配置（对齐 Sa-Token） */
export interface AuthOptions {
  /**
   * Token 名称（请求头 / Cookie 名），对齐 sa-token.token-name。
   * 默认优先读此 header，其次 Authorization。
   */
  tokenName?: string;
  /** Token 所在请求头；默认 Authorization（兼容旧配置） */
  header?: string;
  /** Authorization 前缀，默认 Bearer；设为 "" 表示无前缀 */
  tokenPrefix?: string;
  /**
   * token 有效期（毫秒），对齐 timeout。
   * 默认 2 小时；传 -1 表示永不过期。
   */
  timeout?: number;
  /**
   * 临时有效期 / 闲置超时（毫秒），对齐 activity-timeout。
   * 指定时间内无操作则视为过期；-1 表示不启用（默认）。
   */
  activityTimeout?: number;
  /**
   * 是否允许同一账号并发登录，对齐 allow-concurrent-login / is-concurrent。
   * true：允许多端同时在线；false：新登录挤掉旧登录。
   * 默认 true。
   */
  allowConcurrentLogin?: boolean;
  /**
   * 多人登录同一账号是否共用一个 token，对齐 is-share。
   * true：复用已有有效 token；false：每次登录新建 token。
   * 默认 false。
   */
  isShare?: boolean;
  /** token 风格，对齐 token-style；默认 uuid */
  tokenStyle?: TokenStyle;
  /** 自定义生成 token（优先级高于 tokenStyle） */
  createToken?: (payload: {
    loginId: LoginId;
    device?: string;
  }) => string | Promise<string>;
  /** JWT 密钥（tokenStyle=jwt 时必填，或走默认） */
  jwtSecret?: string;
  /** JWT 算法，默认 HS256 */
  jwtAlgorithm?: string;
  /** 不注入鉴权上下文的路径（支持通配：`/api/pub/**`、`/api/pub/*`、尾部 `*`） */
  ignore?: string[];
  /**
   * 会话 Redis：传 `@pangza/redis` 的 `Redis`，或实现 {@link AuthRedisClient} 的自定义客户端。
   * 不传则使用内存存储。
   * @example Auth({ redis: Redis })
   * @example Auth({ redis: myAuthRedis })
   */
  redis?: AuthRedisClient;
  /** 是否从 Cookie 读取 token（tokenName），默认 true */
  readCookie?: boolean;
  /**
   * 角色 / 权限数组的默认校验模式。
   * OR：满足一个即可；AND：必须全部满足。默认 OR。
   * 可被 @AuthCheckRole / @AuthCheckPermission 的 mode 覆盖。
   */
  checkMode?: AuthCheckMode;
}

/** 单个请求内的鉴权上下文（AsyncLocalStorage） */
export interface AuthContextStore {
  req: import("express").Request;
  /** 本次请求解析出的 token */
  token: string | null;
  /** 对应的有效会话；token 无效时为 null */
  session: AuthSession | null;
}

/** 解析后的完整配置 */
export interface ResolvedAuthOptions {
  tokenName: string;
  header: string;
  tokenPrefix: string;
  timeout: number;
  activityTimeout: number;
  allowConcurrentLogin: boolean;
  isShare: boolean;
  tokenStyle: TokenStyle;
  createToken?: AuthOptions["createToken"];
  jwtSecret: string;
  jwtAlgorithm: string;
  ignore: string[];
  redis?: AuthRedisClient;
  readCookie: boolean;
  /** 角色 / 权限默认校验模式，默认 OR */
  checkMode: AuthCheckMode;
}
