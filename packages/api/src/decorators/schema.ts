import type { RouteApiParam, RouteApiParamType } from "@pangza/core";
import {
  getApiRequest,
  getApiRequestProps,
  getApiResponse,
  getApiResponseProps,
} from "./metadata";
import type { ApiFieldMeta, ApiFieldType } from "./types";

export function schemaType(type?: ApiFieldType): Record<string, unknown> {
  switch (type) {
    case "number":
      return { type: "number" };
    case "integer":
      return { type: "integer" };
    case "boolean":
      return { type: "boolean" };
    case "array":
      return { type: "array", items: { type: "string" } };
    case "object":
      return { type: "object" };
    case "file":
      return { type: "string", format: "binary" };
    case "string":
    default:
      return { type: "string" };
  }
}

function schemaName(ctor: Function, override?: string): string {
  return (override || ctor.name || "Anonymous").replace(/[^\w.-]/g, "_");
}

function fieldToSchema(
  field: ApiFieldMeta,
  components: Record<string, unknown>,
  kind: "request" | "response"
): Record<string, unknown> {
  let schema: Record<string, unknown>;

  if (field.ref) {
    const refSchema = buildDtoSchema(field.ref, components, kind);
    if (field.type === "array") {
      schema = { type: "array", items: refSchema };
    } else {
      schema = refSchema;
    }
  } else if (field.type === "array") {
    schema = {
      type: "array",
      items: schemaType(field.items || "string"),
    };
  } else {
    schema = schemaType(field.type);
  }

  if (field.description) schema.description = field.description;
  if (field.example !== undefined) schema.example = field.example;
  return schema;
}

/** 将 DTO 类展开为 OpenAPI schema，并写入 components.schemas */
export function buildDtoSchema(
  ctor: Function,
  components: Record<string, unknown>,
  kind: "request" | "response"
): Record<string, unknown> {
  const meta =
    kind === "request" ? getApiRequest(ctor) : getApiResponse(ctor);
  const name = schemaName(ctor, meta?.name);

  if (components[name]) {
    return { $ref: `#/components/schemas/${name}` };
  }

  // 占位，打断循环引用
  components[name] = { type: "object" };

  const props =
    kind === "request" ? getApiRequestProps(ctor) : getApiResponseProps(ctor);
  const properties: Record<string, unknown> = {};
  const required: string[] = [];

  for (const field of props) {
    properties[field.name] = fieldToSchema(field, components, kind);
    if (field.required) required.push(field.name);
  }

  components[name] = {
    type: "object",
    ...(meta?.description ? { description: meta.description } : {}),
    properties,
    ...(required.length ? { required } : {}),
  };

  return { $ref: `#/components/schemas/${name}` };
}

/** 请求 DTO → 调试台 / x-pangza-params */
export function dtoToRouteParams(
  ctor: Function,
  loc: "body" | "query" | "form"
): RouteApiParam[] {
  return getApiRequestProps(ctor).map((p) => ({
    name: p.name,
    in: loc === "form" ? "body" : loc,
    type: (p.type || "string") as RouteApiParamType,
    required: !!p.required,
    description: p.description,
    example: p.example,
  }));
}

export function resolveRequestOption(
  request: unknown
): { type: Function; in: "body" | "query" | "form" } | undefined {
  if (!request) return undefined;
  if (typeof request === "function") {
    return { type: request as Function, in: "body" };
  }
  if (
    typeof request === "object" &&
    request !== null &&
    typeof (request as any).type === "function"
  ) {
    const inLoc = (request as any).in as "body" | "query" | "form" | undefined;
    return { type: (request as any).type, in: inLoc || "body" };
  }
  return undefined;
}

export function resolveResponseEntries(
  item: {
    response?: unknown;
    responses?: Array<{ type: Function; status?: number; description?: string }>;
  }
): Array<{ type: Function; status: number; description?: string }> {
  const out: Array<{ type: Function; status: number; description?: string }> =
    [];

  if (item.responses?.length) {
    for (const r of item.responses) {
      if (typeof r?.type === "function") {
        out.push({
          type: r.type,
          status: r.status ?? getApiResponse(r.type)?.status ?? 200,
          description: r.description ?? getApiResponse(r.type)?.description,
        });
      }
    }
  } else if (item.response) {
    const r = item.response;
    if (typeof r === "function") {
      out.push({
        type: r,
        status: getApiResponse(r)?.status ?? 200,
        description: getApiResponse(r)?.description,
      });
    } else if (
      typeof r === "object" &&
      r !== null &&
      typeof (r as any).type === "function"
    ) {
      const type = (r as any).type as Function;
      out.push({
        type,
        status: (r as any).status ?? getApiResponse(type)?.status ?? 200,
        description:
          (r as any).description ?? getApiResponse(type)?.description,
      });
    }
  }

  return out;
}
