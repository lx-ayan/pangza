import "reflect-metadata";
import {
  addApiRequestProp,
  addApiResponseProp,
  setApiItem,
  setApiModule,
  setApiRequest,
  setApiResponse,
} from "./metadata";
import type {
  ApiItemOptions,
  ApiModuleOptions,
  ApiRequestItemOptions,
  ApiRequestOptions,
  ApiResponseItemOptions,
  ApiResponseOptions,
} from "./types";

/**
 * 类装饰器：描述 Controller 模块信息（分组 / 说明）。
 *
 * @example
 * @Api({ name: "用户", description: "用户模块" })
 * @Controller("/api/user")
 * class UserController {}
 */
export function Api(options: ApiModuleOptions = {}): ClassDecorator {
  return (ctor) => {
    setApiModule(ctor as unknown as Function, options);
  };
}

/**
 * 方法装饰器：描述单个接口（摘要、参数、请求/响应 DTO）。
 *
 * @example
 * @ApiItem({
 *   summary: "创建用户",
 *   request: CreateUserDto,
 *   response: UserVo,
 * })
 * @PostMapping("/create")
 * create(@RequestBody() body: CreateUserDto) {}
 */
export function ApiItem(options: ApiItemOptions = {}): MethodDecorator {
  return (target, propertyKey) => {
    const ctor = (target as object).constructor;
    setApiItem(ctor, String(propertyKey), options);
  };
}

/**
 * 类装饰器：标记请求 DTO，并描述该类用途。
 *
 * @example
 * @ApiRequest({ description: "创建用户入参" })
 * class CreateUserDto {}
 */
export function ApiRequest(options: ApiRequestOptions = {}): ClassDecorator {
  return (ctor) => {
    setApiRequest(ctor as unknown as Function, options);
  };
}

/**
 * 属性装饰器：描述请求字段（说明、类型、必填、示例、嵌套外链）。
 *
 * @example
 * @ApiRequestItem({ description: "用户名", type: "string", required: true })
 * name!: string;
 *
 * @ApiRequestItem({ description: "扩展", type: "object", ref: ExtraDto })
 * extra?: ExtraDto;
 */
export function ApiRequestItem(
  options: ApiRequestItemOptions = {}
): PropertyDecorator {
  return (target, propertyKey) => {
    const ctor = (target as object).constructor;
    addApiRequestProp(ctor, {
      name: String(propertyKey),
      description: options.description,
      type: options.type,
      required: options.required,
      example: options.example,
      ref: options.ref,
      items: options.items,
    });
  };
}

/**
 * 类装饰器：标记响应 DTO。
 *
 * @example
 * @ApiResponse({ description: "用户信息" })
 * class UserVo {}
 */
export function ApiResponse(options: ApiResponseOptions = {}): ClassDecorator {
  return (ctor) => {
    setApiResponse(ctor as unknown as Function, options);
  };
}

/**
 * 属性装饰器：描述响应字段。
 *
 * @example
 * @ApiResponseItem({ description: "用户 ID", type: "string", required: true })
 * id!: string;
 */
export function ApiResponseItem(
  options: ApiResponseItemOptions = {}
): PropertyDecorator {
  return (target, propertyKey) => {
    const ctor = (target as object).constructor;
    addApiResponseProp(ctor, {
      name: String(propertyKey),
      description: options.description,
      type: options.type,
      required: options.required,
      example: options.example,
      ref: options.ref,
      items: options.items,
    });
  };
}
