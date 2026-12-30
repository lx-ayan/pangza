<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  MenuFoldIcon,
  MenuUnfoldIcon,
  SearchIcon,
} from "tdesign-icons-vue-next";
import MethodBadge from "./MethodBadge.vue";
import type { EndpointItem, TagGroup } from "../types";

const props = defineProps<{
  title: string;
  version?: string;
  groups: TagGroup[];
  activeId?: string;
  keyword: string;
  collapsed?: boolean;
}>();

const emit = defineEmits<{
  select: [EndpointItem];
  "update:keyword": [string];
  toggle: [];
  home: [];
}>();

const expanded = ref<string[]>([]);

watch(
  () => props.groups.map((g) => g.name).join("\0"),
  () => {
    const names = props.groups.map((g) => g.name);
    expanded.value = names.filter(
      (n) => expanded.value.includes(n) || !expanded.value.length
    );
    if (!expanded.value.length) expanded.value = [...names];
  },
  { immediate: true }
);

const flatMap = computed(() => {
  const map = new Map<string, EndpointItem>();
  for (const g of props.groups) {
    for (const ep of g.endpoints) map.set(ep.id, ep);
  }
  return map;
});

function onMenuChange(value: string | number) {
  const ep = flatMap.value.get(String(value));
  if (ep) emit("select", ep);
}

function onExpand(values: Array<string | number>) {
  expanded.value = values.map(String);
}
</script>

<template>
  <div class="aside-inner" :class="{ 'is-collapsed': collapsed }">
    <div class="docs-brand">
      <button
        type="button"
        class="docs-brand-home"
        title="首页"
        @click="emit('home')"
      >
        <div class="docs-brand-mark" aria-hidden="true">API</div>
        <div v-if="!collapsed" class="docs-brand-text">
          <div class="docs-brand-title">{{ title }}</div>
          <div class="docs-brand-sub">{{ version || "OpenAPI 3" }}</div>
        </div>
      </button>
      <t-button
        v-if="!collapsed"
        class="docs-brand-toggle"
        shape="square"
        variant="text"
        theme="default"
        size="small"
        aria-label="收起导航"
        @click="emit('toggle')"
      >
        <template #icon><MenuFoldIcon /></template>
      </t-button>
      <t-button
        v-else
        class="docs-brand-toggle"
        shape="square"
        variant="text"
        theme="default"
        size="small"
        aria-label="展开导航"
        @click="emit('toggle')"
      >
        <template #icon><MenuUnfoldIcon /></template>
      </t-button>
    </div>

    <div v-if="!collapsed" class="docs-search">
      <t-input
        :value="keyword"
        clearable
        size="medium"
        placeholder="搜索"
        @change="(v: string) => emit('update:keyword', v)"
      >
        <template #prefix-icon>
          <SearchIcon />
        </template>
      </t-input>
    </div>

    <div class="docs-menu-wrap">
      <t-menu
        v-if="!collapsed"
        :value="activeId"
        :expanded="expanded"
        width="100%"
        @change="onMenuChange"
        @expand="onExpand"
      >
        <t-submenu
          v-for="group in groups"
          :key="group.name"
          :value="group.name"
        >
          <template #title>{{ group.name }}</template>
          <t-menu-item
            v-for="ep in group.endpoints"
            :key="ep.id"
            :value="ep.id"
          >
            <div class="docs-menu-item-row">
              <MethodBadge :method="ep.method" />
              <span
                class="docs-menu-label"
                :class="{ mono: !ep.summary }"
                :title="ep.path"
              >
                {{ ep.summary || ep.path }}
              </span>
            </div>
          </t-menu-item>
        </t-submenu>
      </t-menu>

      <div v-else class="docs-collapsed-list">
        <t-tooltip
          v-for="ep in groups.flatMap((g) => g.endpoints)"
          :key="ep.id"
          :content="`${ep.method.toUpperCase()} ${ep.summary || ep.path}`"
          placement="right"
        >
          <button
            type="button"
            class="docs-collapsed-item"
            :class="{ 'is-active': ep.id === activeId }"
            @click="emit('select', ep)"
          >
            <MethodBadge :method="ep.method" />
          </button>
        </t-tooltip>
      </div>

      <div v-if="!groups.length && !collapsed" style="padding: 24px 12px">
        <t-empty description="暂无接口" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.aside-inner {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-width: 0;
}

.docs-brand-home {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  text-align: left;
  color: inherit;
}

.docs-brand-text {
  min-width: 0;
  flex: 1;
}

.docs-brand-toggle {
  flex-shrink: 0;
  margin-left: auto;
}

.aside-inner.is-collapsed .docs-brand {
  justify-content: center;
  padding: 0 8px;
  gap: 0;
}

.aside-inner.is-collapsed .docs-brand-mark {
  display: none;
}

.aside-inner.is-collapsed .docs-brand-toggle {
  margin-left: 0;
}

.docs-collapsed-list {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 8px 0 16px;
}

.docs-collapsed-item {
  display: grid;
  place-items: center;
  width: 48px;
  height: 36px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
}

.docs-collapsed-item:hover,
.docs-collapsed-item.is-active {
  background: rgba(37, 99, 235, 0.08);
}
</style>
