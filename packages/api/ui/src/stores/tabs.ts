import { computed, ref, watch } from "vue";
import { defineStore } from "pinia";
import { getDocsConfig } from "../openapi";
import type { EndpointItem } from "../types";
import { HOME_TAB_ID } from "../types";
import { useDocsStore } from "./docs";

const STORAGE_PREFIX = "pangza.api-docs.tabs";

function storageKey() {
  const base = getDocsConfig().basePath || "/api-docs";
  return `${STORAGE_PREFIX}:${base}`;
}

function readPersisted(): string[] {
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === "string");
  } catch {
    return [];
  }
}

function writePersisted(ids: string[]) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(ids));
  } catch {
    /* ignore quota / private mode */
  }
}

export const useTabsStore = defineStore("tabs", () => {
  const docs = useDocsStore();
  const endpointIds = ref<string[]>(readPersisted());

  const openEndpoints = computed(() =>
    endpointIds.value
      .map((id) => docs.findEndpoint(id))
      .filter((ep): ep is EndpointItem => !!ep)
  );

  function syncFromDocs() {
    const next = endpointIds.value.filter((id) => !!docs.findEndpoint(id));
    if (
      next.length !== endpointIds.value.length ||
      next.some((id, i) => id !== endpointIds.value[i])
    ) {
      endpointIds.value = next;
    }
  }

  function openEndpoint(id: string) {
    if (!id || id === HOME_TAB_ID) return;
    if (!endpointIds.value.includes(id)) {
      endpointIds.value = [...endpointIds.value, id];
    }
  }

  function closeTab(id: string) {
    if (id === HOME_TAB_ID) return;
    endpointIds.value = endpointIds.value.filter((x) => x !== id);
  }

  function closeOthers(id: string) {
    if (id === HOME_TAB_ID) {
      endpointIds.value = [];
      return;
    }
    endpointIds.value = endpointIds.value.filter((x) => x === id);
  }

  function closeAll() {
    endpointIds.value = [];
  }

  watch(
    endpointIds,
    (ids) => {
      writePersisted(ids);
    },
    { deep: true }
  );

  watch(
    () => docs.endpoints.map((e) => e.id).join("\0"),
    () => syncFromDocs()
  );

  return {
    endpointIds,
    openEndpoints,
    openEndpoint,
    closeTab,
    closeOthers,
    closeAll,
    syncFromDocs,
  };
});
