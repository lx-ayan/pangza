<script setup lang="ts">
import { computed } from "vue";
import { useDocsStore } from "../stores/docs";

const docs = useDocsStore();

const info = computed(() => docs.doc?.info);
const author = computed(
  () => info.value?.["x-author"] || info.value?.contact?.name || "—"
);
const contactText = computed(() => {
  const c = info.value?.contact;
  if (!c) return "—";
  const parts = [c.name, c.email, c.url].filter(Boolean);
  return parts.length ? parts.join(" · ") : "—";
});

const stats = computed(() => [
  { key: "GET", count: docs.methodStats.get, tone: "get" },
  { key: "POST", count: docs.methodStats.post, tone: "post" },
  { key: "PUT", count: docs.methodStats.put, tone: "put" },
  { key: "DELETE", count: docs.methodStats.delete, tone: "delete" },
]);

const total = computed(() => docs.endpoints.length);
</script>

<template>
  <div class="home">
    <section class="home-hero">
      <div class="home-kicker">Overview</div>
      <h1 class="home-title">{{ info?.title || docs.pageTitle }}</h1>
      <p class="home-desc">
        {{ info?.description || "暂无描述" }}
      </p>
    </section>

    <section class="home-stats">
      <div class="home-stat-total">
        <div class="home-stat-label">接口总数</div>
        <div class="home-stat-value">{{ total }}</div>
      </div>
      <div
        v-for="item in stats"
        :key="item.key"
        class="home-stat"
        :data-tone="item.tone"
      >
        <div class="home-stat-label">{{ item.key }}</div>
        <div class="home-stat-value mono">{{ item.count }}</div>
      </div>
    </section>

    <section class="home-meta">
      <h2 class="home-meta-title">API 主体信息</h2>
      <dl class="home-meta-grid">
        <div class="home-meta-item">
          <dt>名称</dt>
          <dd>{{ info?.title || "—" }}</dd>
        </div>
        <div class="home-meta-item">
          <dt>版本</dt>
          <dd class="mono">{{ info?.version || "—" }}</dd>
        </div>
        <div class="home-meta-item">
          <dt>作者</dt>
          <dd>{{ author }}</dd>
        </div>
        <div class="home-meta-item">
          <dt>联系方式</dt>
          <dd>{{ contactText }}</dd>
        </div>
        <div class="home-meta-item home-meta-item--wide">
          <dt>描述</dt>
          <dd>{{ info?.description || "—" }}</dd>
        </div>
      </dl>
    </section>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 28px;
  max-width: 960px;
}

.home-kicker {
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--pz-text-3, rgba(15, 23, 42, 0.4));
  margin-bottom: 8px;
}

.home-title {
  margin: 0;
  font-size: 28px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
}

.home-desc {
  margin: 10px 0 0;
  font-size: 14px;
  line-height: 1.6;
  color: var(--pz-text-2, rgba(15, 23, 42, 0.6));
  max-width: 52em;
}

.home-stats {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

.home-stat-total,
.home-stat {
  padding: 16px 18px;
  border-radius: 8px;
  background: var(--pz-surface, #fff);
  border: 1px solid var(--pz-border, rgba(15, 23, 42, 0.08));
}

.home-stat-label {
  font-size: 12px;
  color: var(--pz-text-3, rgba(15, 23, 42, 0.4));
  margin-bottom: 8px;
}

.home-stat-value {
  font-size: 28px;
  font-weight: 600;
  line-height: 1;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
}

.home-stat[data-tone="get"] .home-stat-value {
  color: #059669;
}
.home-stat[data-tone="post"] .home-stat-value {
  color: #2563eb;
}
.home-stat[data-tone="put"] .home-stat-value {
  color: #d97706;
}
.home-stat[data-tone="delete"] .home-stat-value {
  color: #dc2626;
}

.home-meta {
  padding: 20px 22px;
  border-radius: 8px;
  background: var(--pz-surface, #fff);
  border: 1px solid var(--pz-border, rgba(15, 23, 42, 0.08));
}

.home-meta-title {
  margin: 0 0 16px;
  font-size: 15px;
  font-weight: 600;
}

.home-meta-grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}

.home-meta-item dt {
  font-size: 12px;
  color: var(--pz-text-3, rgba(15, 23, 42, 0.4));
  margin-bottom: 4px;
}

.home-meta-item dd {
  margin: 0;
  font-size: 14px;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
  line-height: 1.5;
  word-break: break-word;
}

.home-meta-item--wide {
  grid-column: 1 / -1;
}

@media (max-width: 900px) {
  .home-stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .home-meta-grid {
    grid-template-columns: 1fr;
  }
}
</style>
