export type HttpMethod = "get" | "post" | "put" | "delete" | "patch" | "head" | "options";

export type DocsParamType =
  | "body"
  | "query"
  | "params"
  | "header"
  | "cookie"
  | "path"
  | "form";

export type DocsParamIn = "path" | "query" | "header" | "cookie" | "body";

export interface DocsApiParam {
  name: string;
  in?: DocsParamIn;
  description?: string;
  type?: string;
  required?: boolean;
  example?: unknown;
}

export interface OpenAPIContact {
  name?: string;
  email?: string;
  url?: string;
}

export interface OpenAPIDocument {
  openapi?: string;
  info?: {
    title?: string;
    version?: string;
    description?: string;
    contact?: OpenAPIContact;
    "x-author"?: string;
  };
  servers?: Array<{ url?: string; description?: string }>;
  paths?: Record<string, Record<string, OpenAPIOperation>>;
  tags?: Array<{ name: string; description?: string }>;
  components?: Record<string, unknown>;
}

/** 固定首页页签 id */
export const HOME_TAB_ID = "__home__";

export interface OpenAPIOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  parameters?: OpenAPIParameter[];
  requestBody?: {
    required?: boolean;
    content?: Record<string, { schema?: unknown; example?: unknown }>;
  };
  responses?: Record<string, unknown>;
  security?: Array<Record<string, string[]>>;
  "x-pangza-paramType"?: DocsParamType;
  "x-pangza-params"?: DocsApiParam[];
}

export interface OpenAPIParameter {
  name: string;
  in: "path" | "query" | "header" | "cookie";
  required?: boolean;
  description?: string;
  example?: unknown;
  schema?: { type?: string; default?: unknown; example?: unknown };
}

export interface EndpointItem {
  id: string;
  method: HttpMethod;
  path: string;
  tag: string;
  summary: string;
  operation: OpenAPIOperation;
}

export interface TagGroup {
  name: string;
  endpoints: EndpointItem[];
}

export type TryTab = "params" | "body" | "headers" | "cookies";

export interface TryParamRow {
  id: string;
  name: string;
  value: string;
  type: string;
  required: boolean;
  description: string;
}

