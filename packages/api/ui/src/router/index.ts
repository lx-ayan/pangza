import { createRouter, createWebHistory } from "vue-router";
import { getDocsConfig } from "../openapi";
import HomeView from "../views/HomeView.vue";
import EndpointView from "../views/EndpointView.vue";

function historyBase() {
  const base = getDocsConfig().basePath || "/api-docs";
  return base.endsWith("/") ? base : `${base}/`;
}

export const router = createRouter({
  history: createWebHistory(historyBase()),
  routes: [
    {
      path: "/",
      name: "home",
      component: HomeView,
    },
    {
      path: "/endpoint/:method/:path(.*)",
      name: "endpoint",
      component: EndpointView,
      props: true,
    },
    {
      path: "/:pathMatch(.*)*",
      redirect: { name: "home" },
    },
  ],
});

/** 用 path 字符串跳转，避免 params 把 `/` 编成 `%2F` */
export function endpointRoute(method: string, path: string) {
  const normalized = (path.startsWith("/") ? path.slice(1) : path)
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `/endpoint/${encodeURIComponent(method.toLowerCase())}/${normalized}`;
}

export function endpointIdFromRoute(method: string, path: string) {
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    decoded = path;
  }
  const p = decoded.startsWith("/") ? decoded : `/${decoded}`;
  return `${String(method).toLowerCase()}:${p}`;
}
