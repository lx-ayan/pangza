import type { RouteApiParam, RouteApiParamType } from "@pangza/core";

/** 字段类型（写入 OpenAPI / 调试台） */
export type ApiFieldType = RouteApiParamType;

/** @Api — 模块（Controller）信息 */
export interface ApiModuleOptions {
  /** 模块名；默认用作文档 tags */
  name?: string;
  /** 模块说明 */
  description?: string;
  /** 文档分组；不传则用 name */
  tags?: string[];
}

/** @ApiItem — 单个接口 */
export interface ApiItemOptions {
  /** 接口摘要（侧栏标题） */
  summary?: string;
  /** 接口详细说明 */
  description?: string;
  /** 文档分组；不传则继承 @Api */
  tags?: string[];
  operationId?: string;
  deprecated?: boolean;
  /** 简易参数（path / query / header / cookie / body） */
  params?: RouteApiParam[];
  /**
   * 请求 DTO（类上需 @ApiRequest，字段上 @ApiRequestItem）。
   * 默认按 body 展开；也可 `{ type, in: 'query' }`。
   */
  request?: Function | { type: Function; in?: "body" | "query" | "form" };
  /** 成功响应 DTO（类上 @ApiResponse，字段上 @ApiResponseItem） */
  response?: Function | { type: Function; status?: number; description?: string };
  /** 多状态响应 */
  responses?: Array<{
    type: Function;
    status?: number;
    description?: string;
  }>;
}

/** @ApiRequest — 请求体/入参类 */
export interface ApiRequestOptions {
  /** 类型说明 */
  description?: string;
  /** schema 名；默认类名 */
  name?: string;
}

/** @ApiRequestItem — 请求字段 */
export interface ApiRequestItemOptions {
  /** 字段说明 */
  description?: string;
  /** 字段类型，默认 string */
  type?: ApiFieldType;
  /** 是否必填，默认 false */
  required?: boolean;
  /** 示例值 */
  example?: unknown;
  /**
   * 外链：嵌套对象 / 数组元素的 DTO 类（同样用 @ApiRequestItem 描述）。
   * `type: 'array'` 时表示数组元素类型。
   */
  ref?: Function;
  /** array 且无 ref 时的元素基础类型 */
  items?: ApiFieldType;
}

/** @ApiResponse — 响应类 */
export interface ApiResponseOptions {
  description?: string;
  name?: string;
  /** 默认状态码（被 @ApiItem.response 覆盖时可忽略） */
  status?: number;
}

/** @ApiResponseItem — 响应字段 */
export interface ApiResponseItemOptions {
  description?: string;
  type?: ApiFieldType;
  required?: boolean;
  example?: unknown;
  /** 外链嵌套对象 */
  ref?: Function;
  items?: ApiFieldType;
}

export interface ApiFieldMeta {
  name: string;
  description?: string;
  type?: ApiFieldType;
  required?: boolean;
  example?: unknown;
  ref?: Function;
  items?: ApiFieldType;
}
