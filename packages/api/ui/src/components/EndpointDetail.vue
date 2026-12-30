<script setup lang="ts">
import { computed } from "vue";
import MethodBadge from "./MethodBadge.vue";
import TryPanel from "./TryPanel.vue";
import type { EndpointItem, OpenAPIDocument } from "../types";

const props = defineProps<{
  endpoint: EndpointItem;
  doc: OpenAPIDocument;
}>();

const cardTitle = computed(
  () => props.endpoint.summary.trim() || props.endpoint.path
);

const description = computed(
  () => (props.endpoint.operation.description || "").trim()
);

const needsAuth = computed(
  () => (props.endpoint.operation.security?.length ?? 0) > 0
);
</script>

<template>
  <t-card :bordered="true" :shadow="false" class="ep-card">
    <template #title>
      <div class="ep-headline">
        <MethodBadge :method="endpoint.method" />
        <span class="ep-title">{{ cardTitle }}</span>
        <span
          v-if="endpoint.summary.trim()"
          class="ep-path mono"
        >{{ endpoint.path }}</span>
        <t-tag size="small" variant="outline">{{ endpoint.tag }}</t-tag>
        <t-tag
          v-if="needsAuth"
          size="small"
          theme="warning"
          variant="light"
        >
          鉴权
        </t-tag>
        <t-tag v-else size="small" theme="success" variant="light">
          公开
        </t-tag>
      </div>
    </template>

    <p v-if="description" class="ep-desc">{{ description }}</p>

    <TryPanel :endpoint="endpoint" :doc="doc" />
  </t-card>
</template>

<style scoped>
.ep-headline {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
}

.ep-title {
  font-size: 16px;
  font-weight: 500;
  line-height: 1.3;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
}

.ep-path {
  font-size: 13px;
  font-weight: 400;
  color: var(--pz-text-2, rgba(15, 23, 42, 0.6));
}

.ep-desc {
  margin: 0 0 16px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--pz-text-2, rgba(15, 23, 42, 0.6));
}
</style>
