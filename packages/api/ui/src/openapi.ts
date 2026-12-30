import type {
  EndpointItem,
  HttpMethod,
  OpenAPIDocument,
  TagGroup,
} from "./types";

const METHODS: HttpMethod[] = [
  "get",
  "post",
  "put",
  "delete",
  "patch",
  "head",
  "options",
];

export function getDocsConfig() {
  const cfg = window.__PANGZA_API_DOCS__ ?? {};
  const basePath = (cfg.basePath || "/api-docs").replace(/\/$/, "") || "/api-docs";
  return {
    title: cfg.title || "Pangza API",
    basePath,
    openapiUrl: cfg.openapiUrl || `${basePath}/openapi.json`,
    postmanUrl: cfg.postmanUrl || `${basePath}/postman.json`,
  };
}

export async function loadOpenApi(url: string): Promise<OpenAPIDocument> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load OpenAPI (${res.status})`);
  return (await res.json()) as OpenAPIDocument;
}

export function parseEndpoints(doc: OpenAPIDocument): EndpointItem[] {
  const list: EndpointItem[] = [];
  const paths = doc.paths || {};
  for (const [path, ops] of Object.entries(paths)) {
    for (const method of METHODS) {
      const operation = ops?.[method];
      if (!operation) continue;
      const tag = operation.tags?.[0] || "default";
      list.push({
        id: `${method}:${path}`,
        method,
        path,
        tag,
        summary: (operation.summary || "").trim(),
        operation,
      });
    }
  }
  return list;
}

export function groupByTag(endpoints: EndpointItem[]): TagGroup[] {
  const map = new Map<string, EndpointItem[]>();
  for (const ep of endpoints) {
    const arr = map.get(ep.tag) || [];
    arr.push(ep);
    map.set(ep.tag, arr);
  }
  return [...map.entries()].map(([name, items]) => ({
    name,
    endpoints: items,
  }));
}

export function resolveServerUrl(doc: OpenAPIDocument): string {
  const fromDoc = doc.servers?.[0]?.url?.trim();
  if (fromDoc) return fromDoc.replace(/\/$/, "");
  return `${window.location.protocol}//${window.location.host}`;
}

/** OpenAPI `/users/{id}` + path params → `/users/1` */
export function fillPath(
  pathTemplate: string,
  pathParams: Record<string, string>
): string {
  return pathTemplate.replace(/\{([^}]+)\}/g, (_, key: string) => {
    const v = pathParams[key];
    return encodeURIComponent(v ?? `{${key}}`);
  });
}

export function buildQuery(query: Record<string, string>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v != null && String(v) !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

type JsonSchema = Record<string, unknown>;

function getComponentsSchemas(
  doc: OpenAPIDocument
): Record<string, JsonSchema> {
  const comps = doc.components as
    | { schemas?: Record<string, JsonSchema> }
    | undefined;
  return comps?.schemas || {};
}

function resolveSchema(
  schema: unknown,
  schemas: Record<string, JsonSchema>,
  seen = new Set<string>()
): JsonSchema | null {
  if (!schema || typeof schema !== "object") return null;
  const s = schema as JsonSchema;
  const ref = s.$ref;
  if (typeof ref === "string") {
    const name = ref.replace("#/components/schemas/", "");
    if (seen.has(name)) return { type: "object", description: s.description };
    seen.add(name);
    const target = schemas[name];
    if (!target) return { type: "object" };
    const resolved = resolveSchema(target, schemas, seen) || {};
    return {
      ...resolved,
      ...(typeof s.description === "string"
        ? { description: s.description }
        : {}),
    };
  }
  return s;
}

function getResponseSchema(
  doc: OpenAPIDocument,
  operation: { responses?: Record<string, unknown> },
  status?: number | string | null
): JsonSchema | null {
  const responses = operation.responses || {};
  const preferred = status != null && status !== 0 ? String(status) : "200";
  const entry =
    (responses[preferred] as JsonSchema | undefined) ||
    (responses["200"] as JsonSchema | undefined) ||
    (responses["default"] as JsonSchema | undefined) ||
    (Object.values(responses)[0] as JsonSchema | undefined);
  if (!entry || typeof entry !== "object") return null;

  const content = entry.content as
    | Record<string, { schema?: unknown }>
    | undefined;
  if (!content) return null;
  const schema =
    content["application/json"]?.schema ||
    content[Object.keys(content)[0] || ""]?.schema;
  if (!schema) return null;
  return resolveSchema(schema, getComponentsSchemas(doc));
}

function fieldDescription(
  prop: unknown,
  schemas: Record<string, JsonSchema>
): string {
  if (!prop || typeof prop !== "object") return "";
  const raw = prop as JsonSchema;
  const resolved = resolveSchema(raw, schemas) || raw;
  return String(raw.description || resolved.description || "").trim();
}

function stringifyAnnotated(
  value: unknown,
  schema: JsonSchema | null,
  schemas: Record<string, JsonSchema>,
  indent: number
): string {
  const pad = "  ".repeat(indent);
  const padInner = "  ".repeat(indent + 1);

  if (Array.isArray(value)) {
    const itemsSchema = resolveSchema(schema?.items, schemas);
    if (!value.length) return "[]";
    const lines = ["["];
    value.forEach((item, i) => {
      const comma = i < value.length - 1 ? "," : "";
      const inner = stringifyAnnotated(item, itemsSchema, schemas, indent + 1);
      if (inner.includes("\n")) {
        const parts = inner.split("\n");
        lines.push(`${padInner}${parts[0]}`);
        for (let p = 1; p < parts.length - 1; p++) lines.push(parts[p]!);
        lines.push(`${parts[parts.length - 1]}${comma}`);
      } else {
        lines.push(`${padInner}${inner}${comma}`);
      }
    });
    lines.push(`${pad}]`);
    return lines.join("\n");
  }

  if (value !== null && typeof value === "object") {
    const props = (schema?.properties || {}) as Record<string, unknown>;
    const keys = Object.keys(value as Record<string, unknown>);
    if (!keys.length) return "{}";
    const lines = ["{"];
    keys.forEach((key, i) => {
      const comma = i < keys.length - 1 ? "," : "";
      const propRaw = props[key];
      const propSchema = resolveSchema(propRaw, schemas);
      const desc = fieldDescription(propRaw, schemas);
      const comment = desc ? `  // ${desc}` : "";
      const child = (value as Record<string, unknown>)[key];

      if (child !== null && typeof child === "object") {
        const nested = stringifyAnnotated(
          child,
          propSchema,
          schemas,
          indent + 1
        );
        const parts = nested.split("\n");
        // 注释写在开括号/开方括号同一行
        lines.push(
          `${padInner}${JSON.stringify(key)}: ${parts[0]}${comment}`
        );
        for (let p = 1; p < parts.length - 1; p++) lines.push(parts[p]!);
        lines.push(`${parts[parts.length - 1]}${comma}`);
      } else {
        const lit =
          typeof child === "string" ||
          typeof child === "number" ||
          typeof child === "boolean" ||
          child === null
            ? JSON.stringify(child)
            : JSON.stringify(child);
        lines.push(
          `${padInner}${JSON.stringify(key)}: ${lit}${comma}${comment}`
        );
      }
    });
    lines.push(`${pad}}`);
    return lines.join("\n");
  }

  return JSON.stringify(value);
}

/**
 * 将响应 JSON 按 OpenAPI schema 在字段后追加 // 描述。
 * 若实际为 { code, message, data } 包装而 schema 是业务体，则注释挂到 data 内层。
 */
export function annotateResponseJson(
  data: unknown,
  doc: OpenAPIDocument,
  operation: { responses?: Record<string, unknown> },
  status?: number | string | null
): string {
  const schemas = getComponentsSchemas(doc);
  const schema = getResponseSchema(doc, operation, status);

  if (
    data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    schema &&
    "data" in (data as Record<string, unknown>)
  ) {
    const root = data as Record<string, unknown>;
    const props = (schema.properties || {}) as Record<string, unknown>;
    const schemaHasEnvelope =
      "code" in props || "message" in props || "data" in props;
    if (!schemaHasEnvelope) {
      const envelope: JsonSchema = {
        type: "object",
        properties: {
          code: { type: "integer", description: "状态码" },
          message: { type: "string", description: "提示信息" },
          data: {
            ...schema,
            description:
              String(schema.description || "").trim() || "业务数据",
          },
        },
      };
      return stringifyAnnotated(root, envelope, schemas, 0);
    }
  }

  return stringifyAnnotated(data, schema, schemas, 0);
}