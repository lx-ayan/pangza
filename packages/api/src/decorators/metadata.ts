import "reflect-metadata";
import type {
  ApiFieldMeta,
  ApiItemOptions,
  ApiModuleOptions,
  ApiRequestOptions,
  ApiResponseOptions,
} from "./types";

export const API_MODULE_KEY = Symbol.for("pangza.api.module");
export const API_ITEM_KEY = Symbol.for("pangza.api.item");
export const API_REQUEST_KEY = Symbol.for("pangza.api.request");
export const API_REQUEST_PROPS_KEY = Symbol.for("pangza.api.request.props");
export const API_RESPONSE_KEY = Symbol.for("pangza.api.response");
export const API_RESPONSE_PROPS_KEY = Symbol.for("pangza.api.response.props");

/** controllerName → ctor，供 OpenAPI 回查装饰器元数据 */
const controllerRegistry = new Map<string, Function>();

export function trackApiController(ctor: Function): void {
  if (ctor?.name) controllerRegistry.set(ctor.name, ctor);
}

export function resolveApiController(name?: string): Function | undefined {
  if (!name) return undefined;
  return controllerRegistry.get(name);
}

export function setApiModule(ctor: Function, options: ApiModuleOptions): void {
  Reflect.defineMetadata(API_MODULE_KEY, options, ctor);
  trackApiController(ctor);
}

export function getApiModule(ctor: Function): ApiModuleOptions | undefined {
  return Reflect.getOwnMetadata(API_MODULE_KEY, ctor) as
    | ApiModuleOptions
    | undefined;
}

export function setApiItem(
  ctor: Function,
  handlerName: string,
  options: ApiItemOptions
): void {
  const map =
    (Reflect.getOwnMetadata(API_ITEM_KEY, ctor) as
      | Record<string, ApiItemOptions>
      | undefined) ?? {};
  map[handlerName] = { ...map[handlerName], ...options };
  Reflect.defineMetadata(API_ITEM_KEY, map, ctor);
  trackApiController(ctor);
}

export function getApiItem(
  ctor: Function,
  handlerName: string
): ApiItemOptions | undefined {
  const map = Reflect.getOwnMetadata(API_ITEM_KEY, ctor) as
    | Record<string, ApiItemOptions>
    | undefined;
  return map?.[handlerName];
}

export function setApiRequest(ctor: Function, options: ApiRequestOptions): void {
  Reflect.defineMetadata(API_REQUEST_KEY, options, ctor);
}

export function getApiRequest(ctor: Function): ApiRequestOptions | undefined {
  return Reflect.getOwnMetadata(API_REQUEST_KEY, ctor) as
    | ApiRequestOptions
    | undefined;
}

export function addApiRequestProp(ctor: Function, field: ApiFieldMeta): void {
  const list =
    (Reflect.getOwnMetadata(API_REQUEST_PROPS_KEY, ctor) as
      | ApiFieldMeta[]
      | undefined) ?? [];
  const idx = list.findIndex((x) => x.name === field.name);
  if (idx >= 0) list[idx] = field;
  else list.push(field);
  Reflect.defineMetadata(API_REQUEST_PROPS_KEY, list, ctor);
}

export function getApiRequestProps(ctor: Function): ApiFieldMeta[] {
  const own =
    (Reflect.getOwnMetadata(API_REQUEST_PROPS_KEY, ctor) as
      | ApiFieldMeta[]
      | undefined) ?? [];
  const proto = Object.getPrototypeOf(ctor);
  if (proto && proto !== Function.prototype) {
    return [...getApiRequestProps(proto), ...own];
  }
  return own.slice();
}

export function setApiResponse(
  ctor: Function,
  options: ApiResponseOptions
): void {
  Reflect.defineMetadata(API_RESPONSE_KEY, options, ctor);
}

export function getApiResponse(ctor: Function): ApiResponseOptions | undefined {
  return Reflect.getOwnMetadata(API_RESPONSE_KEY, ctor) as
    | ApiResponseOptions
    | undefined;
}

export function addApiResponseProp(ctor: Function, field: ApiFieldMeta): void {
  const list =
    (Reflect.getOwnMetadata(API_RESPONSE_PROPS_KEY, ctor) as
      | ApiFieldMeta[]
      | undefined) ?? [];
  const idx = list.findIndex((x) => x.name === field.name);
  if (idx >= 0) list[idx] = field;
  else list.push(field);
  Reflect.defineMetadata(API_RESPONSE_PROPS_KEY, list, ctor);
}

export function getApiResponseProps(ctor: Function): ApiFieldMeta[] {
  const own =
    (Reflect.getOwnMetadata(API_RESPONSE_PROPS_KEY, ctor) as
      | ApiFieldMeta[]
      | undefined) ?? [];
  const proto = Object.getPrototypeOf(ctor);
  if (proto && proto !== Function.prototype) {
    return [...getApiResponseProps(proto), ...own];
  }
  return own.slice();
}
