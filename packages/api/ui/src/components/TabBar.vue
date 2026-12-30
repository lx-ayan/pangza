<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { CloseIcon } from "tdesign-icons-vue-next";
import MethodBadge from "./MethodBadge.vue";
import { endpointIdFromRoute, endpointRoute } from "../router";
import { useTabsStore } from "../stores/tabs";
import type { EndpointItem } from "../types";
import { HOME_TAB_ID } from "../types";

const tabs = useTabsStore();
const route = useRoute();
const router = useRouter();

const menu = ref<{
  visible: boolean;
  x: number;
  y: number;
  tabId: string;
}>({
  visible: false,
  x: 0,
  y: 0,
  tabId: "",
});

const activeId = computed(() => {
  if (route.name === "home") return HOME_TAB_ID;
  if (route.name === "endpoint") {
    return endpointIdFromRoute(
      String(route.params.method || ""),
      String(route.params.path || "")
    );
  }
  return HOME_TAB_ID;
});

function tabLabel(ep: EndpointItem) {
  return ep.summary.trim() || ep.path;
}

function goHome() {
  hideMenu();
  router.push({ name: "home" });
}

function activateEndpoint(ep: EndpointItem) {
  hideMenu();
  tabs.openEndpoint(ep.id);
  router.push(endpointRoute(ep.method, ep.path));
}

async function closeAndNavigate(closedId: string) {
  const wasActive = activeId.value === closedId;
  const before = [...tabs.openEndpoints];
  const idx = before.findIndex((t) => t.id === closedId);
  tabs.closeTab(closedId);
  if (!wasActive) return;

  const remaining = before.filter((t) => t.id !== closedId);
  const next = remaining[Math.min(Math.max(idx, 0), remaining.length - 1)];
  if (next) {
    await router.push(endpointRoute(next.method, next.path));
  } else {
    await router.push({ name: "home" });
  }
}

function onCloseClick(id: string, e: MouseEvent) {
  e.stopPropagation();
  void closeAndNavigate(id);
}

function onContextMenu(tabId: string, e: MouseEvent) {
  e.preventDefault();
  menu.value = {
    visible: true,
    x: e.clientX,
    y: e.clientY,
    tabId,
  };
}

function hideMenu() {
  menu.value.visible = false;
}

async function menuCloseCurrent() {
  const id = menu.value.tabId;
  hideMenu();
  if (id === HOME_TAB_ID) return;
  await closeAndNavigate(id);
}

async function menuCloseOthers() {
  const id = menu.value.tabId;
  hideMenu();
  tabs.closeOthers(id);
  if (id === HOME_TAB_ID) {
    await router.push({ name: "home" });
    return;
  }
  const ep = tabs.openEndpoints.find((t) => t.id === id);
  if (ep) await router.push(endpointRoute(ep.method, ep.path));
  else await router.push({ name: "home" });
}

async function menuCloseAll() {
  hideMenu();
  tabs.closeAll();
  await router.push({ name: "home" });
}

function onDocClick() {
  if (menu.value.visible) hideMenu();
}

onMounted(() => {
  document.addEventListener("click", onDocClick);
  document.addEventListener("scroll", hideMenu, true);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", onDocClick);
  document.removeEventListener("scroll", hideMenu, true);
});
</script>

<template>
  <div class="docs-open-tabs">
    <button
      type="button"
      class="docs-open-tab"
      :class="{ 'is-active': activeId === HOME_TAB_ID }"
      title="首页"
      @click="goHome"
      @contextmenu="onContextMenu(HOME_TAB_ID, $event)"
    >
      <span class="docs-open-tab-label">首页</span>
    </button>

    <button
      v-for="tab in tabs.openEndpoints"
      :key="tab.id"
      type="button"
      class="docs-open-tab"
      :class="{ 'is-active': tab.id === activeId }"
      :title="`${tab.method.toUpperCase()} ${tab.path}`"
      @click="activateEndpoint(tab)"
      @contextmenu="onContextMenu(tab.id, $event)"
    >
      <MethodBadge :method="tab.method" />
      <span class="docs-open-tab-label">{{ tabLabel(tab) }}</span>
      <span
        class="docs-open-tab-close"
        role="button"
        aria-label="关闭"
        @click="onCloseClick(tab.id, $event)"
      >
        <CloseIcon size="14px" />
      </span>
    </button>

    <div
      v-if="menu.visible"
      class="docs-tab-menu"
      :style="{ left: `${menu.x}px`, top: `${menu.y}px` }"
      @click.stop
    >
      <button
        type="button"
        class="docs-tab-menu-item"
        :disabled="menu.tabId === HOME_TAB_ID"
        @click="menuCloseCurrent"
      >
        关闭当前
      </button>
      <button
        type="button"
        class="docs-tab-menu-item"
        @click="menuCloseOthers"
      >
        关闭其他
      </button>
      <button
        type="button"
        class="docs-tab-menu-item"
        @click="menuCloseAll"
      >
        关闭全部
      </button>
    </div>
  </div>
</template>

<style scoped>
.docs-tab-menu {
  position: fixed;
  z-index: 2000;
  min-width: 140px;
  padding: 4px;
  border-radius: 8px;
  background: var(--pz-surface, #fff);
  border: 1px solid var(--pz-border, rgba(15, 23, 42, 0.08));
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.12);
}

.docs-tab-menu-item {
  display: block;
  width: 100%;
  border: 0;
  background: transparent;
  text-align: left;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
  cursor: pointer;
}

.docs-tab-menu-item:hover:not(:disabled) {
  background: rgba(15, 23, 42, 0.04);
}

.docs-tab-menu-item:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
