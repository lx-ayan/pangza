import fs from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import { API_MODULE_FLAG } from "./flag";
import { buildOpenApiDocument } from "./openapi";
import { openApiToPostmanCollection } from "./postman";
import type { ApiDocsOptions } from "./types";
import { renderDocsHtml } from "./ui";

function normalizeBasePath(pathInput?: string): string {
  let p = (pathInput ?? "/api-docs").trim() || "/api-docs";
  if (!p.startsWith("/")) p = `/${p}`;
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p;
}

function resolveUiRoot(): string {
  // dist/enable.js → dist/ui
  return path.join(__dirname, "ui");
}

function contentTypeFor(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "application/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".woff":
      return "font/woff";
    case ".woff2":
      return "font/woff2";
    default:
      return "application/octet-stream";
  }
}

function injectDocsConfig(
  html: string,
  cfg: {
    title: string;
    basePath: string;
    openapiUrl: string;
    postmanUrl: string;
  }
): string {
  const baseHref = cfg.basePath.endsWith("/")
    ? cfg.basePath
    : `${cfg.basePath}/`;
  // 嵌套路由（/endpoint/...）下保证 ./assets 仍解析到文档根
  // 必须插在 <head> 最前：否则深链刷新时 ./assets 会相对当前路径解析失败
  const baseTag = `<base href="${baseHref}">`;
  const script = `<script>window.__PANGZA_API_DOCS__=${JSON.stringify(
    cfg
  )};</script>`;
  const headInject = `${baseTag}${script}`;
  if (html.includes("<head>")) {
    return html.replace("<head>", `<head>${headInject}`);
  }
  if (html.includes("</head>")) {
    return html.replace("</head>", `${headInject}</head>`);
  }
  return headInject + html;
}

/**
 * 启用接口文档：挂载 Vue UI / OpenAPI / Postman 导出。
 *
 * @example
 * Application.registry(EnableApi({ title: "Order API" })).start();
 */
export function EnableApi(options: ApiDocsOptions = {}) {
  const base = normalizeBasePath(options.path);
  const title = options.title ?? "Pangza API";
  const uiRoot = resolveUiRoot();
  const indexHtmlPath = path.join(uiRoot, "index.html");
  const hasUi = fs.existsSync(indexHtmlPath);

  const middleware = (req: Request, res: Response, next: NextFunction) => {
    const urlPath = req.path || "/";

    // 统一到尾斜杠，保证 ./assets 相对路径正确
    if (urlPath === base) {
      const q = req.url.includes("?") ? req.url.slice(req.url.indexOf("?")) : "";
      res.redirect(302, `${base}/${q}`);
      return;
    }

    if (urlPath === `${base}/openapi.json`) {
      const origin =
        options.serverUrl ||
        `${req.protocol}://${req.get("host") || "127.0.0.1"}`;
      res.json(buildOpenApiDocument(options, origin));
      return;
    }

    if (urlPath === `${base}/postman.json`) {
      const origin =
        options.serverUrl ||
        `${req.protocol}://${req.get("host") || "127.0.0.1"}`;
      const doc = buildOpenApiDocument(options, origin);
      res.json(openApiToPostmanCollection(doc));
      return;
    }

    if (!urlPath.startsWith(`${base}/`) && urlPath !== `${base}/`) {
      next();
      return;
    }

    const openapiUrl = `${base}/openapi.json`;
    const postmanUrl = `${base}/postman.json`;
    const cfg = { title, basePath: base, openapiUrl, postmanUrl };

    // UI index
    if (urlPath === `${base}/` || urlPath === `${base}/index.html`) {
      if (!hasUi) {
        res
          .type("html")
          .send(renderDocsHtml({ title, openapiUrl, postmanUrl }));
        return;
      }
      const html = fs.readFileSync(indexHtmlPath, "utf8");
      res.type("html").send(injectDocsConfig(html, cfg));
      return;
    }

    // static assets under dist/ui
    const rel = urlPath.slice(base.length + 1); // after "/api-docs/"
    const safeRel = path.normalize(rel).replace(/^(\.\.[/\\])+/, "");
    const filePath = path.join(uiRoot, safeRel);
    if (
      hasUi &&
      filePath.startsWith(uiRoot) &&
      fs.existsSync(filePath) &&
      fs.statSync(filePath).isFile()
    ) {
      res.setHeader("Content-Type", contentTypeFor(filePath));
      fs.createReadStream(filePath).pipe(res);
      return;
    }

    // 缺失的静态资源不要回退成 HTML（否则深链刷新会把 JS 当成 HTML 执行）
    const ext = path.extname(safeRel).toLowerCase();
    if (
      [
        ".js",
        ".css",
        ".map",
        ".json",
        ".svg",
        ".png",
        ".jpg",
        ".jpeg",
        ".gif",
        ".webp",
        ".woff",
        ".woff2",
        ".ttf",
        ".ico",
      ].includes(ext)
    ) {
      res.status(404).type("text").send("Not Found");
      return;
    }

    // SPA fallback（仅页面路由）
    if (hasUi) {
      const html = fs.readFileSync(indexHtmlPath, "utf8");
      res.type("html").send(injectDocsConfig(html, cfg));
      return;
    }

    next();
  };

  Object.defineProperty(middleware, API_MODULE_FLAG, {
    value: true,
    enumerable: false,
  });

  return middleware;
}
