import {
  listRegisteredRoutes,
  type RegisteredRoute,
  type RouteApiParam,
  type RouteApiParamType,
  type RouteApiOption,
} from "@pangza/core";
import {
  buildDtoSchema,
  dtoToRouteParams,
  getApiItem,
  getApiModule,
  resolveApiController,
  resolveRequestOption,
  resolveResponseEntries,
  schemaType,
} from "./decorators";
import type { ApiDocsOptions, OpenAPIDocument, OpenAPIOperation } from "./types";

type MergedApi = RouteApiOption & {
  requestParams?: RouteApiParam[];
  requestBodySchema?: Record<string, unknown>;
  responseSchemas?: Array<{
    status: number;
    description?: string;
    schema: Record<string, unknown>;
  }>;
};

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  const re = /:([A-Za-z_][\w]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(path))) names.push(m[1]!);
  return names;
}

function toOpenApiPath(path: string): string {
  return path.replace(/:([A-Za-z_][\w]*)/g, "{$1}");
}

function resolveParamIn(
  route: RegisteredRoute,
  p: RouteApiParam
): Exclude<RouteApiParam["in"], undefined> {
  if (p.in) return p.in;
  if (pathParamNames(route.path).includes(p.name)) return "path";
  return "query";
}

/** 合并 RouteOption.api 与 @Api / @ApiItem */
function resolveMergedApi(
  route: RegisteredRoute,
  components: Record<string, unknown>
): MergedApi {
  const base = { ...(route.option?.api || {}) } as MergedApi;
  const ctor = resolveApiController(route.controllerName);
  const moduleMeta = ctor ? getApiModule(ctor) : undefined;
  const item =
    ctor && route.handlerName ? getApiItem(ctor, route.handlerName) : undefined;

  if (moduleMeta?.tags?.length && !base.tags?.length) {
    base.tags = moduleMeta.tags;
  } else if (moduleMeta?.name && !base.tags?.length) {
    base.tags = [moduleMeta.name];
  }

  if (!item) return base;

  if (item.summary !== undefined) base.summary = item.summary;
  if (item.description !== undefined) base.description = item.description;
  if (item.tags?.length) base.tags = item.tags;
  if (item.operationId) base.operationId = item.operationId;
  if (item.deprecated !== undefined) base.deprecated = item.deprecated;
  if (item.params?.length) {
    base.params = [...(base.params || []), ...item.params];
  }

  const req = resolveRequestOption(item.request);
  if (req) {
    if (req.in === "body" || req.in === "form") {
      base.requestBodySchema = buildDtoSchema(req.type, components, "request");
      base.requestParams = dtoToRouteParams(req.type, req.in);
      base.params = [...(base.params || []), ...(base.requestParams || [])];
    } else {
      const q = dtoToRouteParams(req.type, "query");
      base.params = [...(base.params || []), ...q];
    }
  }

  const responses = resolveResponseEntries(item);
  if (responses.length) {
    base.responseSchemas = responses.map((r) => ({
      status: r.status,
      description: r.description,
      schema: buildDtoSchema(r.type, components, "response"),
    }));
  }

  return base;
}

function tagOf(route: RegisteredRoute, api?: MergedApi): string {
  if (api?.tags?.length) return api.tags[0]!;
  const ctor = resolveApiController(route.controllerName);
  const mod = ctor ? getApiModule(ctor) : undefined;
  if (mod?.name) return mod.name;
  if (route.controllerName) return route.controllerName;
  const seg = route.path.split("/").filter(Boolean)[0];
  return seg ? `/${seg}` : "default";
}

function operationId(route: RegisteredRoute, api?: MergedApi): string {
  if (api?.operationId) return api.operationId;
  if (route.handlerName && route.controllerName) {
    return `${route.controllerName}_${route.handlerName}`;
  }
  return `${route.method}_${route.path.replace(/[^\w]+/g, "_")}`.replace(
    /^_|_$/g,
    ""
  );
}

function buildParameters(
  route: RegisteredRoute,
  api: MergedApi
): Array<Record<string, unknown>> {
  const apiParams = api.params ?? [];
  const pathNames = pathParamNames(route.path);
  const used = new Set<string>();
  const out: Array<Record<string, unknown>> = [];

  for (const p of apiParams) {
    const loc = resolveParamIn(route, p);
    if (loc === "body") continue;
    used.add(`${loc}:${p.name}`);
    const required = p.required ?? (loc === "path" ? true : false);
    const param: Record<string, unknown> = {
      name: p.name,
      in: loc,
      required,
      description: p.description ?? "",
      schema: schemaType(p.type as RouteApiParamType | undefined),
    };
    if (p.example !== undefined) param.example = p.example;
    out.push(param);
  }

  for (const name of pathNames) {
    const key = `path:${name}`;
    if (used.has(key)) continue;
    out.push({
      name,
      in: "path",
      required: true,
      description: "",
      schema: { type: "string" },
    });
  }

  return out;
}

function buildRequestBody(
  route: RegisteredRoute,
  api: MergedApi
): Record<string, unknown> | undefined {
  if (api.requestBodySchema) {
    return {
      required: true,
      description: api.description ?? "",
      content: {
        "application/json": {
          schema: api.requestBodySchema,
        },
      },
    };
  }

  const bodyParams =
    api.params?.filter((p) => resolveParamIn(route, p) === "body") ?? [];

  if (bodyParams.length) {
    const properties: Record<string, unknown> = {};
    const required: string[] = [];
    for (const p of bodyParams) {
      const schema = schemaType(p.type);
      if (p.description) (schema as any).description = p.description;
      if (p.example !== undefined) (schema as any).example = p.example;
      properties[p.name] = schema;
      if (p.required) required.push(p.name);
    }
    return {
      required: required.length > 0,
      description: api.description ?? "",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties,
            ...(required.length ? { required } : {}),
          },
        },
      },
    };
  }

  if (route.method === "post" || route.method === "put") {
    return {
      required: false,
      content: {
        "application/json": {
          schema: { type: "object" },
        },
      },
    };
  }

  return undefined;
}

function buildResponses(api: MergedApi): Record<string, unknown> {
  if (api.responseSchemas?.length) {
    const out: Record<string, unknown> = {};
    for (const r of api.responseSchemas) {
      out[String(r.status)] = {
        description: r.description || "Success",
        content: {
          "application/json": {
            schema: r.schema,
          },
        },
      };
    }
    return out;
  }

  return {
    "200": {
      description: "Success",
      content: {
        "application/json": {
          schema: {
            type: "object",
            properties: {
              code: { type: "integer" },
              message: { type: "string" },
              data: {},
            },
          },
        },
      },
    },
  };
}

function buildOperation(
  route: RegisteredRoute,
  components: Record<string, unknown>
): OpenAPIOperation {
  const api = resolveMergedApi(route, components);
  const ignoreAuth = route.option?.auth?.ignore === true;
  const tags = api.tags?.length ? api.tags : [tagOf(route, api)];

  const op: OpenAPIOperation = {
    summary: api.summary,
    description: api.description,
    operationId: operationId(route, api),
    tags,
    parameters: buildParameters(route, api),
    responses: buildResponses(api) as OpenAPIOperation["responses"],
  };

  if (api.deprecated) {
    (op as any).deprecated = true;
  }

  const requestBody = buildRequestBody(route, api);
  if (requestBody) op.requestBody = requestBody;

  if (!ignoreAuth) {
    op.security = [{ bearerAuth: [] }];
  }

  const paramType = route.option?.paramType;
  if (paramType) {
    (op as any)["x-pangza-paramType"] = paramType;
  }
  if (api.params?.length) {
    (op as any)["x-pangza-params"] = api.params;
  }

  return op;
}

/** 从框架路由目录生成 OpenAPI 3 文档 */
export function buildOpenApiDocument(
  options: ApiDocsOptions = {},
  serverUrl?: string
): OpenAPIDocument {
  const routes = listRegisteredRoutes();
  const paths: OpenAPIDocument["paths"] = {};
  const tagSet = new Set<string>();
  const schemas: Record<string, unknown> = {};

  for (const route of routes) {
    const p = toOpenApiPath(route.path);
    if (!paths[p]) paths[p] = {};
    const op = buildOperation(route, schemas);
    paths[p][route.method] = op;
    for (const t of op.tags || []) tagSet.add(t);
  }

  const contact = options.contact
    ? { ...options.contact }
    : options.author
      ? { name: options.author }
      : undefined;
  if (contact && options.author && !contact.name) {
    contact.name = options.author;
  }

  const doc: OpenAPIDocument = {
    openapi: "3.0.3",
    info: {
      title: options.title ?? "Pangza API",
      version: options.version ?? "1.0.0",
      description:
        options.description ??
        "Auto-generated from Application registered routes",
      ...(contact ? { contact } : {}),
      ...(options.author ? { "x-author": options.author } : {}),
    },
    paths,
    tags: [...tagSet].map((name) => ({ name })),
  };

  const url = options.serverUrl || serverUrl;
  if (url) {
    doc.servers = [{ url }];
  }

  (doc as any).components = {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
    ...(Object.keys(schemas).length ? { schemas } : {}),
  };

  return doc;
}
