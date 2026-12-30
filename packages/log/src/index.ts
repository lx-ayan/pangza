import { NextFunction, Request, Response } from "express";
import { LOG_MIDDLEWARE_FLAG } from "./flag";

/**
 * @deprecated 操作日志入库已移出框架（属业务能力）。
 * 保留空中间件以免旧项目 `Application.registry(Log())` 启动失败。
 * 客户端 IP 请用 `@pangza/core` 的 `getClientIp`。
 */
export default function Log(_options: Record<string, unknown> = {}) {
  const middleware = (_req: Request, _res: Response, next: NextFunction) => {
    next();
  };

  Object.defineProperty(middleware, LOG_MIDDLEWARE_FLAG, {
    value: true,
    enumerable: false,
  });

  return middleware;
}

export { LOG_MIDDLEWARE_FLAG } from "./flag";
export {
  getClientIp,
  resolveIpAddress,
  normalizeIp,
  isInternalIp,
} from "./ip";

/** @deprecated 已无落库；恒为 false */
export function isLogRegistered(): boolean {
  return false;
}

/** @deprecated 已无落库 */
export function configureLog(_options?: Record<string, unknown>): void {}

/** @deprecated 已无落库，空操作 */
export async function recordOperationLog(_ctx?: unknown): Promise<void> {}

/** @deprecated */
export const BusinessType = {
  CREATE: 0,
  UPDATE: 1,
  DELETE: 2,
  READ: 3,
  LIST: 4,
  UPLOAD: 5,
  EXPORT: 6,
  IMPORT: 7,
  LOGIN: 8,
  OTHER: 9,
} as const;

/** @deprecated */
export const OperType = {
  MOBILE: 0,
  PC: 1,
  OTHER: 2,
} as const;
