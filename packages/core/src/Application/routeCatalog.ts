import type { RouteOption } from "./types";

/** 已挂入框架管道的路由（供 @pangza/api 等生成文档） */
export interface RegisteredRoute {
  method: "get" | "post" | "put" | "delete";
  path: string;
  option?: RouteOption;
  controllerName?: string;
  handlerName?: string;
}

const routes: RegisteredRoute[] = [];

export function recordRegisteredRoute(route: RegisteredRoute): void {
  const method = route.method;
  const path = route.path;
  const idx = routes.findIndex((r) => r.method === method && r.path === path);
  if (idx >= 0) {
    routes[idx] = route;
    return;
  }
  routes.push(route);
}

/** 返回当前已注册路由快照（按注册顺序） */
export function listRegisteredRoutes(): RegisteredRoute[] {
  return routes.slice();
}

/** 测试 / 热重载用 */
export function clearRegisteredRoutes(): void {
  routes.length = 0;
}
