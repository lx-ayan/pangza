/** @deprecated 请从 `@pangza/core` 导入；此处仅兼容旧路径 */
export {
  getClientIp,
  normalizeIp,
  isInternalIp,
} from "@pangza/core";

/** @deprecated 归属地解析已随操作日志入库移出框架 */
export function resolveIpAddress(_ip: string): string {
  return "";
}
