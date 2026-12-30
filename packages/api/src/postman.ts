import type { OpenAPIDocument } from "./types";

/** 将 OpenAPI 转为 Postman Collection v2.1（基础导出） */
export function openApiToPostmanCollection(doc: OpenAPIDocument): Record<string, unknown> {
  const items: Array<Record<string, unknown>> = [];

  for (const [path, methods] of Object.entries(doc.paths || {})) {
    for (const [method, op] of Object.entries(methods || {})) {
      const urlPath = path.replace(/\{([^}]+)\}/g, ":$1");
      items.push({
        name: op.summary || `${method.toUpperCase()} ${path}`,
        request: {
          method: method.toUpperCase(),
          header: [{ key: "Content-Type", value: "application/json" }],
          url: {
            raw: `{{baseUrl}}${urlPath}`,
            host: ["{{baseUrl}}"],
            path: urlPath.split("/").filter(Boolean),
          },
          body:
            method === "post" || method === "put"
              ? {
                  mode: "raw",
                  raw: "{}",
                  options: { raw: { language: "json" } },
                }
              : undefined,
        },
      });
    }
  }

  return {
    info: {
      name: doc.info.title,
      description: doc.info.description ?? "",
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    variable: [
      {
        key: "baseUrl",
        value: doc.servers?.[0]?.url ?? "http://127.0.0.1",
      },
    ],
    item: items,
  };
}

/**
 * 导入占位：后续支持 Postman / Apifox JSON → 内部路由/OpenAPI。
 * 当前仅校验为对象并原样返回，供后续扩展。
 */
export function importCollection(raw: unknown): {
  format: "postman" | "apifox" | "openapi" | "unknown";
  document: unknown;
} {
  if (!raw || typeof raw !== "object") {
    throw new Error("[@pangza/api] importCollection: invalid JSON object");
  }
  const obj = raw as Record<string, unknown>;
  if (obj.openapi || obj.swagger) {
    return { format: "openapi", document: raw };
  }
  if ((obj.info as any)?.schema?.includes?.("postman")) {
    return { format: "postman", document: raw };
  }
  if (obj.apiCollectionId || obj.projectName) {
    return { format: "apifox", document: raw };
  }
  return { format: "unknown", document: raw };
}
