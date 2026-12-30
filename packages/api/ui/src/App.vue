<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { MenuFoldIcon, MenuUnfoldIcon } from "tdesign-icons-vue-next";
import Sidebar from "./components/Sidebar.vue";
import TabBar from "./components/TabBar.vue";
import EndpointDetail from "./components/EndpointDetail.vue";
import HomeView from "./views/HomeView.vue";
import {
  endpointIdFromRoute,
  endpointRoute,
} from "./router";
import { useDocsStore } from "./stores/docs";
import { useTabsStore } from "./stores/tabs";
import type { EndpointItem } from "./types";

const ASIDE_EXPANDED = 260;
const ASIDE_COLLAPSED = 64;

const docs = useDocsStore();
const tabs = useTabsStore();
const route = useRoute();
const router = useRouter();

const asideCollapsed = ref(false);

const asideWidth = computed(() =>
  asideCollapsed.value ? `${ASIDE_COLLAPSED}px` : `${ASIDE_EXPANDED}px`
);

const isHome = computed(() => route.name === "home");

const activeEndpointId = computed(() => {
  if (route.name !== "endpoint") return "";
  return endpointIdFromRoute(
    String(route.params.method || ""),
    String(route.params.path || "")
  );
});

const sidebarActiveId = computed(() =>
  isHome.value ? undefined : activeEndpointId.value || undefined
);

function toggleAside() {
  asideCollapsed.value = !asideCollapsed.value;
}

function select(ep: EndpointItem) {
  tabs.openEndpoint(ep.id);
  void router.push(endpointRoute(ep.method, ep.path));
}

function goHome() {
  void router.push({ name: "home" });
}

watch(
  () => [route.name, route.params.method, route.params.path] as const,
  () => {
    if (route.name !== "endpoint") return;
    const id = activeEndpointId.value;
    if (id) tabs.openEndpoint(id);
  },
  { immediate: true }
);

onMounted(async () => {
  try {
    await docs.load();
    tabs.syncFromDocs();
    if (route.name === "endpoint") {
      const id = activeEndpointId.value;
      const ep = id ? docs.findEndpoint(id) : undefined;
      if (ep) tabs.openEndpoint(ep.id);
      else await router.replace({ name: "home" });
    }
  } catch {
    /* error 已写入 store */
  }
});
</script>

<template>
  <t-layout class="docs-layout">
    <t-aside
      :width="asideWidth"
      class="docs-aside"
      :class="{ 'is-collapsed': asideCollapsed }"
    >
      <Sidebar
        :title="docs.pageTitle"
        :version="docs.doc?.info?.version"
        :groups="docs.groups"
        :active-id="sidebarActiveId"
        :keyword="docs.keyword"
        :collapsed="asideCollapsed"
        @update:keyword="(v) => (docs.keyword = v)"
        @select="select"
        @toggle="toggleAside"
        @home="goHome"
      />
    </t-aside>

    <t-layout class="docs-main">
      <t-header height="56px" class="docs-header">
        <t-space align="center" :size="12">
          <t-button
            shape="square"
            variant="text"
            theme="default"
            :aria-label="asideCollapsed ? '展开导航' : '收起导航'"
            @click="toggleAside"
          >
            <template #icon>
              <MenuUnfoldIcon v-if="asideCollapsed" />
              <MenuFoldIcon v-else />
            </template>
          </t-button>
          <t-typography-text theme="secondary">
            {{ docs.doc?.info?.description || "路由与调试" }}
          </t-typography-text>
        </t-space>
      </t-header>

      <TabBar />

      <t-content class="docs-content">
        <t-loading :loading="docs.loading && !docs.doc" text="加载中">
          <t-alert
            v-if="docs.error"
            theme="error"
            :message="docs.error"
            style="margin-bottom: 16px"
          />

          <HomeView v-show="isHome" />

          <template v-if="docs.doc">
            <EndpointDetail
              v-for="tab in tabs.openEndpoints"
              v-show="!isHome && tab.id === activeEndpointId"
              :key="tab.id"
              :endpoint="tab"
              :doc="docs.doc"
            />
          </template>

          <t-empty
            v-if="
              !docs.loading &&
              !isHome &&
              docs.doc &&
              !tabs.openEndpoints.some((t) => t.id === activeEndpointId)
            "
            description="接口不存在或已移除"
          />
        </t-loading>
      </t-content>
    </t-layout>
  </t-layout>
</template>
