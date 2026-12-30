import { computed, ref } from "vue";
import { defineStore } from "pinia";
import {
  getDocsConfig,
  groupByTag,
  loadOpenApi,
  parseEndpoints,
} from "../openapi";
import type { EndpointItem, OpenAPIDocument } from "../types";

export const useDocsStore = defineStore("docs", () => {
  const cfg = getDocsConfig();
  const loading = ref(false);
  const error = ref("");
  const doc = ref<OpenAPIDocument | null>(null);
  const keyword = ref("");

  const endpoints = computed(() =>
    doc.value ? parseEndpoints(doc.value) : []
  );

  const filtered = computed(() => {
    const q = keyword.value.trim().toLowerCase();
    if (!q) return endpoints.value;
    return endpoints.value.filter(
      (e) =>
        e.path.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.method.includes(q) ||
        e.tag.toLowerCase().includes(q)
    );
  });

  const groups = computed(() => groupByTag(filtered.value));

  const pageTitle = computed(
    () => doc.value?.info?.title || cfg.title || "接口文档"
  );

  const methodStats = computed(() => {
    const stats = { get: 0, post: 0, put: 0, delete: 0, other: 0 };
    for (const ep of endpoints.value) {
      if (ep.method === "get") stats.get += 1;
      else if (ep.method === "post") stats.post += 1;
      else if (ep.method === "put") stats.put += 1;
      else if (ep.method === "delete") stats.delete += 1;
      else stats.other += 1;
    }
    return stats;
  });

  function findEndpoint(id: string): EndpointItem | undefined {
    return endpoints.value.find((e) => e.id === id);
  }

  function findByMethodPath(
    method: string,
    pathParam: string
  ): EndpointItem | undefined {
    const path = pathParam.startsWith("/") ? pathParam : `/${pathParam}`;
    const id = `${String(method).toLowerCase()}:${path}`;
    return findEndpoint(id);
  }

  async function load() {
    loading.value = true;
    error.value = "";
    try {
      doc.value = await loadOpenApi(cfg.openapiUrl);
    } catch (e) {
      error.value = e instanceof Error ? e.message : String(e);
      throw e;
    } finally {
      loading.value = false;
    }
  }

  async function refresh() {
    await load();
  }

  return {
    cfg,
    loading,
    error,
    doc,
    keyword,
    endpoints,
    filtered,
    groups,
    pageTitle,
    methodStats,
    findEndpoint,
    findByMethodPath,
    load,
    refresh,
  };
});
