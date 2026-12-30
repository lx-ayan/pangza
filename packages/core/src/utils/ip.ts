import type { Request } from "express";
import { trustProxy } from "../config";

/** 是否内网 / 本机 */
export function isInternalIp(ip: string): boolean {
  const v = normalizeIp(ip);
  if (!v) return true;
  if (v === "127.0.0.1" || v === "localhost" || v === "0.0.0.0") return true;
  if (v.startsWith("10.")) return true;
  if (v.startsWith("192.168.")) return true;
  if (v.startsWith("169.254.")) return true;
  const m = v.match(/^172\.(\d+)\./);
  if (m) {
    const n = Number(m[1]);
    if (n >= 16 && n <= 31) return true;
  }
  return false;
}

/** 规范化：去掉 IPv6 映射前缀、方括号 */
export function normalizeIp(ip: string): string {
  let v = String(ip || "").trim();
  if (!v) return "";
  if (v.startsWith("[") && v.endsWith("]")) {
    v = v.slice(1, -1);
  }
  if (v.startsWith("::ffff:")) {
    v = v.slice(7);
  }
  if (v === "::1") return "127.0.0.1";
  if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(v)) {
    v = v.split(":")[0]!;
  }
  return v;
}

function pickFromHeader(raw: unknown): string {
  if (typeof raw === "string" && raw.trim()) {
    const first = raw.split(",")[0]!.trim();
    return normalizeIp(first);
  }
  if (Array.isArray(raw) && raw.length > 0) {
    return normalizeIp(String(raw[0]));
  }
  return "";
}

function socketIp(req: Request): string {
  const candidates: unknown[] = [
    (req as { ip?: string }).ip,
    req.socket?.remoteAddress,
    (req.connection as { remoteAddress?: string } | undefined)?.remoteAddress,
  ];
  for (const raw of candidates) {
    if (typeof raw === "string" && raw.trim()) {
      const ip = normalizeIp(raw);
      if (ip) return ip;
    }
  }
  return "";
}

/**
 * 从请求解析客户端 IP。
 * - `server.trustProxy: false`（默认）：只用直连 socket / Express req.ip，忽略转发头。
 * - `server.trustProxy: true`：优先读 X-Forwarded-For / X-Real-IP 等（须前面有可信反代）。
 */
export function getClientIp(
  req: Request,
  options?: { trustProxy?: boolean }
): string {
  const useProxy = options?.trustProxy ?? trustProxy;
  if (useProxy) {
    const forwarded = [
      req.headers["x-forwarded-for"],
      req.headers["x-real-ip"],
      req.headers["cf-connecting-ip"],
      req.headers["x-client-ip"],
    ];
    for (const raw of forwarded) {
      const ip = pickFromHeader(raw);
      if (ip) return ip;
    }
  }
  return socketIp(req);
}
