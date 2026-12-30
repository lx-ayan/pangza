/** EnableApi / 文档站配置 */
export interface ApiDocsOptions {
  /** 文档站点标题 */
  title?: string;
  /** 文档版本号（写入 OpenAPI info.version） */
  version?: string;
  /** 文档描述 */
  description?: string;
  /** 作者（写入 OpenAPI info.x-author，并回填 contact.name） */
  author?: string;
  /** 联系方式（写入 OpenAPI info.contact） */
  contact?: {
    name?: string;
    email?: string;
    url?: string;
  };
  /**
   * 文档挂载前缀，默认 `/api-docs`
   * - UI：`{path}`
   * - OpenAPI：`{path}/openapi.json`
   * - Postman：`{path}/postman.json`
   */
  path?: string;
  /** OpenAPI servers.url，默认取当前请求的 origin */
  serverUrl?: string;
}

export type HttpMethod = "get" | "post" | "put" | "delete" | "patch" | "head" | "options";

/** 精简 OpenAPI 3 Document（够文档页与导出使用） */
export interface OpenAPIDocument {
  openapi: "3.0.3";
  info: {
    title: string;
    version: string;
    description?: string;
    contact?: {
      name?: string;
      email?: string;
      url?: string;
    };
    "x-author"?: string;
  };
  servers?: Array<{ url: string; description?: string }>;
  paths: Record<string, Record<string, OpenAPIOperation>>;
  tags?: Array<{ name: string; description?: string }>;
}

export interface OpenAPIOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  parameters?: Array<Record<string, unknown>>;
  requestBody?: Record<string, unknown>;
  responses: Record<string, Record<string, unknown>>;
  security?: Array<Record<string, string[]>>;
  deprecated?: boolean;
}
