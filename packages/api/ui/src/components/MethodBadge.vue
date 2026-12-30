<script setup lang="ts">
import { computed } from "vue";
import type { HttpMethod } from "../types";

const props = defineProps<{ method: HttpMethod }>();

const theme = computed(() => {
  switch (props.method) {
    case "get":
      return "success";
    case "post":
      return "primary";
    case "put":
      return "warning";
    case "delete":
      return "danger";
    default:
      return "default";
  }
});
</script>

<template>
  <t-tag
    size="small"
    variant="light"
    :theme="theme"
    class="method-tag mono"
  >
    {{ method.toUpperCase() }}
  </t-tag>
</template>
