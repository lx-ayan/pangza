<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  AddIcon,
  DeleteIcon,
  ErrorCircleFilledIcon,
} from "tdesign-icons-vue-next";
import type {
  DocsApiParam,
  DocsParamType,
  EndpointItem,
  OpenAPIDocument,
  TryParamRow,
  TryTab,
} from "../types";
import {
  annotateResponseJson,
  buildQuery,
  fillPath,
  resolveServerUrl,
} from "../openapi";

const props = defineProps<{
  endpoint: EndpointItem;
  doc: OpenAPIDocument;
}>();

type BodyMode = "none" | "form-data" | "urlencoded" | "json";
type ResultTab = "response" | "reqHeaders" | "fullRequest";

const activeTab = ref<TryTab>("params");
const resultTab = ref<ResultTab>("response");
const bodyMode = ref<BodyMode>("json");
const bodyText = ref("{}");
const bearer = ref("");
const loading = ref(false);
const status = ref<number | null>(null);
const durationMs = ref<number | null>(null);
const responseText = ref("");
const responseOk = ref(false);
const hasResult = ref(false);
const errorMessage = ref("");
const sentUrl = ref("");
const sentMethod = ref("");
const sentHeaders = ref<Array<{ name: string; value: string }>>([]);
const sentBody = ref("");
let rowSeq = 0;

const kvColumns = [
  { colKey: "name", title: "名称", width: 220 },
  { colKey: "value", title: "值", minWidth: 240 },
];

const pathRows = ref<TryParamRow[]>([]);
const queryRows = ref<TryParamRow[]>([]);
const headerRows = ref<TryParamRow[]>([]);
const cookieRows = ref<TryParamRow[]>([]);
const formRows = ref<TryParamRow[]>([]);

const columns = [
  { colKey: "name", title: "名称", width: 160 },
  { colKey: "value", title: "值", minWidth: 180 },
  { colKey: "type", title: "类型", width: 100 },
  { colKey: "required", title: "是否必填", width: 96 },
  { colKey: "description", title: "描述", minWidth: 160 },
];

const editableColumns = [
  { colKey: "name", title: "名称", width: 240 },
  { colKey: "value", title: "值", minWidth: 320 },
  { colKey: "op", title: "", width: 56 },
];

const serverUrl = computed(() => resolveServerUrl(props.doc));

const configuredParams = computed<DocsApiParam[]>(() => {
  const raw = props.endpoint.operation["x-pangza-params"];
  return Array.isArray(raw) ? raw : [];
});

const paramType = computed<DocsParamType | undefined>(
  () => props.endpoint.operation["x-pangza-paramType"]
);

const needsAuth = computed(
  () => (props.endpoint.operation.security?.length ?? 0) > 0
);

const pathValues = computed(() => rowsToRecord(pathRows.value));
const queryValues = computed(() => rowsToRecord(queryRows.value));
const headerValues = computed(() => rowsToRecord(headerRows.value));
const cookieValues = computed(() => rowsToRecord(cookieRows.value));

const requestUrl = ref("");

const builtUrl = computed(() => {
  const path = fillPath(props.endpoint.path, pathValues.value);
  return `${serverUrl.value}${path}${buildQuery(queryValues.value)}`;
});

watch(
  builtUrl,
  (url) => {
    requestUrl.value = url;
  },
  { immediate: true }
);

function nextId(prefix: string) {
  rowSeq += 1;
  return `${prefix}:${rowSeq}`;
}

function rowsToRecord(rows: TryParamRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    if (!row.name?.trim()) continue;
    out[row.name] = row.value ?? "";
  }
  return out;
}

function exampleText(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

function toRow(
  p: {
    name: string;
    type?: string;
    required?: boolean;
    description?: string;
    example?: unknown;
    default?: unknown;
  },
  prefix: string
): TryParamRow {
  const value =
    p.example !== undefined
      ? exampleText(p.example)
      : p.default !== undefined
        ? exampleText(p.default)
        : "";
  return {
    id: nextId(prefix),
    name: p.name,
    value,
    type: p.type || "string",
    required: !!p.required,
    description: p.description || "",
  };
}

function resolveConfiguredIn(p: DocsApiParam): DocsApiParam["in"] {
  if (p.in) return p.in;
  if (
    props.endpoint.path.includes(`{${p.name}}`) ||
    props.endpoint.path.includes(`:${p.name}`)
  ) {
    return "path";
  }
  return "query";
}

function commentOf(p: {
  type?: string;
  required?: boolean;
  description?: string;
}): string {
  const type = p.type || "string";
  const req = p.required ? "必填" : "选填";
  const desc = (p.description || "").trim() || "无说明";
  return `// ${type} - ${req} - ${desc}`;
}

function jsonValueLiteral(v: unknown, type?: string): string {
  if (v === undefined) {
    if (type === "integer" || type === "number") return "0";
    if (type === "boolean") return "false";
    if (type === "object") return "{}";
    if (type === "array") return "[]";
    return '""';
  }
  if (typeof v === "string") return JSON.stringify(v);
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

function buildBodyJsonFromConfig(): string {
  const bodyParams = configuredParams.value.filter(
    (p) => resolveConfiguredIn(p) === "body"
  );

  type Field = {
    name: string;
    type?: string;
    required?: boolean;
    description?: string;
    example?: unknown;
  };
  let fields: Field[] = bodyParams;

  if (!fields.length) {
    const schema = (props.endpoint.operation.requestBody as any)?.content?.[
      "application/json"
    ]?.schema;
    if (schema?.properties && typeof schema.properties === "object") {
      fields = Object.entries(schema.properties as Record<string, any>).map(
        ([name, v]) => ({
          name,
          type: v?.type,
          required: Array.isArray(schema.required)
            ? schema.required.includes(name)
            : false,
          description: v?.description,
          example: v?.example,
        })
      );
    }
  }

  if (!fields.length) return "{\n}";

  const lines = ["{"];
  fields.forEach((p, i) => {
    const comma = i < fields.length - 1 ? "," : "";
    const lit = jsonValueLiteral(p.example, p.type);
    lines.push(`  ${JSON.stringify(p.name)}: ${lit}${comma}  ${commentOf(p)}`);
  });
  lines.push("}");
  return lines.join("\n");
}

/** 去掉行尾 // 注释（忽略字符串内的 //）后解析 */
function stripJsonComments(text: string): string {
  const out: string[] = [];
  for (const line of text.split("\n")) {
    let inStr = false;
    let escaped = false;
    let cut = -1;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]!;
      if (inStr) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') {
        inStr = true;
        continue;
      }
      if (ch === "/" && line[i + 1] === "/") {
        cut = i;
        break;
      }
    }
    const cleaned = (cut >= 0 ? line.slice(0, cut) : line).trimEnd();
    if (cleaned) out.push(cleaned);
  }
  return out.join("\n").replace(/,(\s*[}\]])/g, "$1");
}

function defaultTab(): TryTab {
  switch (paramType.value) {
    case "body":
    case "form":
      return "body";
    case "header":
      return "headers";
    case "cookie":
      return "cookies";
    case "query":
    case "path":
    case "params":
      return "params";
    default: {
      const hasBody = configuredParams.value.some(
        (p) => resolveConfiguredIn(p) === "body"
      );
      if (hasBody || ["post", "put", "patch"].includes(props.endpoint.method)) {
        return "body";
      }
      return "params";
    }
  }
}

function defaultBodyMode(): BodyMode {
  if (paramType.value === "form") return "urlencoded";
  if (
    configuredParams.value.some((p) => resolveConfiguredIn(p) === "body") ||
    ["post", "put", "patch"].includes(props.endpoint.method)
  ) {
    return "json";
  }
  return "none";
}

function resetFromEndpoint() {
  rowSeq = 0;
  const configured = configuredParams.value;
  const openApiParams = props.endpoint.operation.parameters || [];

  const pathFromApi = openApiParams
    .filter((p) => p.in === "path")
    .map((p) =>
      toRow(
        {
          name: p.name,
          type: p.schema?.type,
          required: p.required,
          description: p.description,
          example: p.example ?? p.schema?.example ?? p.schema?.default,
        },
        "path"
      )
    );
  const queryFromApi = openApiParams
    .filter((p) => p.in === "query")
    .map((p) =>
      toRow(
        {
          name: p.name,
          type: p.schema?.type,
          required: p.required,
          description: p.description,
          example: p.example ?? p.schema?.example ?? p.schema?.default,
        },
        "query"
      )
    );
  const headerFromApi = openApiParams
    .filter((p) => p.in === "header")
    .map((p) =>
      toRow(
        {
          name: p.name,
          type: p.schema?.type,
          required: p.required,
          description: p.description,
          example: p.example ?? p.schema?.example ?? p.schema?.default,
        },
        "header"
      )
    );
  const cookieFromApi = openApiParams
    .filter((p) => p.in === "cookie")
    .map((p) =>
      toRow(
        {
          name: p.name,
          type: p.schema?.type,
          required: p.required,
          description: p.description,
          example: p.example ?? p.schema?.example ?? p.schema?.default,
        },
        "cookie"
      )
    );

  const byLoc = {
    path: new Map(pathFromApi.map((r) => [r.name, r])),
    query: new Map(queryFromApi.map((r) => [r.name, r])),
    header: new Map(headerFromApi.map((r) => [r.name, r])),
    cookie: new Map(cookieFromApi.map((r) => [r.name, r])),
  };
  const bodyForm: TryParamRow[] = [];

  for (const p of configured) {
    const loc = resolveConfiguredIn(p) || "query";
    if (loc === "body") {
      bodyForm.push(
        toRow(
          {
            name: p.name,
            type: p.type,
            required: p.required,
            description: p.description,
            example: p.example,
          },
          "body"
        )
      );
      continue;
    }
    const map = byLoc[loc as keyof typeof byLoc];
    if (!map) continue;
    map.set(
      p.name,
      toRow(
        {
          name: p.name,
          type: p.type,
          required: p.required ?? loc === "path",
          description: p.description,
          example: p.example,
        },
        loc
      )
    );
  }

  pathRows.value = [...byLoc.path.values()];
  queryRows.value = [...byLoc.query.values()];
  headerRows.value = [...byLoc.header.values()];
  cookieRows.value = [...byLoc.cookie.values()];
  formRows.value = bodyForm;

  bodyMode.value = defaultBodyMode();
  bodyText.value = buildBodyJsonFromConfig();
  bearer.value = "";
  activeTab.value = defaultTab();
  resultTab.value = "response";
  status.value = null;
  durationMs.value = null;
  responseText.value = "";
  responseOk.value = false;
  hasResult.value = false;
  errorMessage.value = "";
  sentUrl.value = "";
  sentMethod.value = "";
  sentHeaders.value = [];
  sentBody.value = "";
}

watch(() => props.endpoint.id, resetFromEndpoint, { immediate: true });

function formatBody() {
  try {
    const parsed = JSON.parse(stripJsonComments(bodyText.value || "{}"));
    const rebuilt = buildBodyJsonFromConfig();
    if (rebuilt !== "{\n}" && Object.keys(parsed).length) {
      const bodyParams = configuredParams.value.filter(
        (p) => resolveConfiguredIn(p) === "body"
      );
      if (bodyParams.length) {
        const lines = ["{"];
        bodyParams.forEach((p, i) => {
          const comma = i < bodyParams.length - 1 ? "," : "";
          const lit = jsonValueLiteral(
            parsed[p.name] !== undefined ? parsed[p.name] : p.example,
            p.type
          );
          lines.push(
            `  ${JSON.stringify(p.name)}: ${lit}${comma}  ${commentOf(p)}`
          );
        });
        lines.push("}");
        bodyText.value = lines.join("\n");
        return;
      }
    }
    bodyText.value = JSON.stringify(parsed, null, 2);
  } catch {
    /* keep raw */
  }
}

function addHeaderRow() {
  headerRows.value.push({
    id: nextId("header"),
    name: "",
    value: "",
    type: "string",
    required: false,
    description: "",
  });
}

function removeHeaderRow(id: string) {
  headerRows.value = headerRows.value.filter((r) => r.id !== id);
}

function addCookieRow() {
  cookieRows.value.push({
    id: nextId("cookie"),
    name: "",
    value: "",
    type: "string",
    required: false,
    description: "",
  });
}

function removeCookieRow(id: string) {
  cookieRows.value = cookieRows.value.filter((r) => r.id !== id);
}

/** 合并显式 Header + 浏览器常见自动头，便于调试展示完整请求头 */
function buildDisplayHeaders(
  url: string,
  explicit: Record<string, string>,
  body?: string
): Array<{ name: string; value: string }> {
  const map = new Map<string, string>();
  const set = (name: string, value: string) => {
    const key = name.toLowerCase();
    for (const k of [...map.keys()]) {
      if (k.toLowerCase() === key) map.delete(k);
    }
    map.set(name, value);
  };

  try {
    const u = new URL(url, window.location.href);
    set("Host", u.host);
  } catch {
    /* ignore */
  }
  set("User-Agent", navigator.userAgent || "PangzaAPI/1.0");
  set("Accept", "*/*");
  set("Accept-Language", navigator.language || "zh-CN");
  set("Accept-Encoding", "gzip, deflate, br");
  set("Connection", "keep-alive");
  if (typeof window !== "undefined") {
    set("Origin", window.location.origin);
    set("Referer", window.location.href);
  }

  for (const [name, value] of Object.entries(explicit)) {
    if (!name?.trim()) continue;
    set(name, value);
  }

  if (body && body !== "[FormData]") {
    const hasLen = [...map.keys()].some(
      (k) => k.toLowerCase() === "content-length"
    );
    if (!hasLen) {
      set("Content-Length", String(new TextEncoder().encode(body).length));
    }
  }

  return [...map.entries()].map(([name, value]) => ({ name, value }));
}

async function send() {
  loading.value = true;
  status.value = null;
  responseText.value = "";
  responseOk.value = false;
  errorMessage.value = "";
  hasResult.value = false;
  resultTab.value = "response";
  const started = performance.now();

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...headerValues.value,
  };
  if (needsAuth.value && bearer.value.trim()) {
    headers.Authorization = `Bearer ${bearer.value.trim()}`;
  }

  const cookieHeader = Object.entries(cookieValues.value)
    .filter(([, v]) => v !== "")
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
  if (cookieHeader) headers.Cookie = cookieHeader;

  const method = props.endpoint.method.toUpperCase();
  const url = requestUrl.value.trim() || builtUrl.value;
  let bodyPayload = "";

  const init: RequestInit = {
    method,
    headers,
  };

  if (bodyMode.value === "json") {
    headers["Content-Type"] = "application/json";
    bodyPayload = stripJsonComments(bodyText.value || "{}") || "{}";
    init.body = bodyPayload;
  } else if (bodyMode.value === "urlencoded") {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(rowsToRecord(formRows.value))) {
      sp.set(k, v);
    }
    bodyPayload = sp.toString();
    init.body = bodyPayload;
  } else if (bodyMode.value === "form-data") {
    const fd = new FormData();
    for (const [k, v] of Object.entries(rowsToRecord(formRows.value))) {
      fd.append(k, v);
    }
    bodyPayload = "[FormData]";
    init.body = fd;
  }

  sentUrl.value = url;
  sentMethod.value = method;
  sentBody.value = bodyPayload;
  sentHeaders.value = buildDisplayHeaders(url, headers, bodyPayload);

  try {
    const res = await fetch(url, init);
    status.value = res.status;
    const text = await res.text();
    let pretty = text;
    try {
      const parsed = JSON.parse(text);
      pretty = annotateResponseJson(
        parsed,
        props.doc,
        props.endpoint.operation,
        res.status
      );
    } catch {
      /* keep raw */
    }
    responseText.value = pretty;
    responseOk.value = res.ok;
    if (!res.ok) {
      errorMessage.value = pretty || `HTTP ${res.status}`;
    }
  } catch (e) {
    status.value = 0;
    responseOk.value = false;
    errorMessage.value = e instanceof Error ? e.message : String(e);
    responseText.value = errorMessage.value;
  } finally {
    durationMs.value = Math.round(performance.now() - started);
    hasResult.value = true;
    loading.value = false;
  }
}
</script>

<template>
  <div class="try-panel">
    <div class="try-url-row">
      <t-input v-model="requestUrl" clearable class="mono try-url-input" />
      <t-button theme="primary" :loading="loading" @click="send">发送</t-button>
    </div>

    <t-tabs v-model="activeTab" class="try-tabs">
      <t-tab-panel value="params" label="Params">
        <div class="try-section">
          <div v-if="pathRows.length" class="try-block">
            <div class="try-block-title">Path 参数</div>
            <t-table
              row-key="id"
              :data="pathRows"
              :columns="columns"
              :pagination="undefined"
              :hover="false"
              class="try-table"
            >
              <template #name="{ row }">
                <span class="mono">{{ row.name }}</span>
              </template>
              <template #value="{ row }">
                <t-input v-model="row.value" placeholder="参数值" />
              </template>
              <template #type="{ row }">
                <span class="mono muted">{{ row.type }}</span>
              </template>
              <template #required="{ row }">
                {{ row.required ? "是" : "否" }}
              </template>
              <template #description="{ row }">
                <span class="muted">{{ row.description || "—" }}</span>
              </template>
            </t-table>
          </div>

          <div class="try-block">
            <t-table
              row-key="id"
              :data="queryRows"
              :columns="columns"
              :pagination="undefined"
              :hover="false"
              class="try-table"
            >
              <template #name="{ row }">
                <span class="mono">{{ row.name || "添加参数" }}</span>
              </template>
              <template #value="{ row }">
                <t-input v-model="row.value" placeholder="参数值" />
              </template>
              <template #type="{ row }">
                <span class="mono muted">{{ row.type }}</span>
              </template>
              <template #required="{ row }">
                {{ row.required ? "是" : "否" }}
              </template>
              <template #description="{ row }">
                <span class="muted">{{ row.description || "—" }}</span>
              </template>
            </t-table>
            <div v-if="!queryRows.length" class="try-empty">暂无参数</div>
          </div>
        </div>
      </t-tab-panel>

      <t-tab-panel value="body" label="Body">
        <div class="try-section">
          <div class="try-body-toolbar">
            <t-radio-group
              v-model="bodyMode"
              variant="default-filled"
            >
              <t-radio-button value="none">none</t-radio-button>
              <t-radio-button value="form-data">form-data</t-radio-button>
              <t-radio-button value="urlencoded">x-www-form-urlencoded</t-radio-button>
              <t-radio-button value="json">JSON</t-radio-button>
            </t-radio-group>
            <t-button
              v-if="bodyMode === 'json'"
              variant="text"
              theme="primary"
              @click="formatBody"
            >
              格式化
            </t-button>
          </div>

          <div v-if="bodyMode === 'none'" class="try-empty">该请求无 Body</div>

          <t-textarea
            v-else-if="bodyMode === 'json'"
            v-model="bodyText"
            class="mono try-body-editor"
            :autosize="{ minRows: 8, maxRows: 20 }"
          />

          <template v-else>
            <t-table
              row-key="id"
              :data="formRows"
              :columns="columns"
              :pagination="undefined"
              :hover="false"
              class="try-table"
            >
              <template #name="{ row }">
                <span class="mono">{{ row.name }}</span>
              </template>
              <template #value="{ row }">
                <t-input v-model="row.value" placeholder="参数值" />
              </template>
              <template #type="{ row }">
                <span class="mono muted">{{ row.type }}</span>
              </template>
              <template #required="{ row }">
                {{ row.required ? "是" : "否" }}
              </template>
              <template #description="{ row }">
                <span class="muted">{{ row.description || "—" }}</span>
              </template>
            </t-table>
            <div v-if="!formRows.length" class="try-empty">暂无 Body 字段</div>
          </template>
        </div>
      </t-tab-panel>

      <t-tab-panel value="headers" label="Headers">
        <div class="try-section">
          <t-table
            row-key="id"
            :data="headerRows"
            :columns="editableColumns"
            :pagination="undefined"
            :hover="false"
            class="try-table try-table-kv"
          >
            <template #name="{ row }">
              <t-input v-model="row.name" placeholder="Header 名" />
            </template>
            <template #value="{ row }">
              <t-input v-model="row.value" placeholder="参数值" />
            </template>
            <template #op="{ row }">
              <t-button
                shape="square"
                variant="text"
                theme="danger"
                aria-label="删除"
                @click="removeHeaderRow(row.id)"
              >
                <template #icon><DeleteIcon /></template>
              </t-button>
            </template>
          </t-table>

          <t-button
            variant="dashed"
            theme="default"
            block
            @click="addHeaderRow"
          >
            <template #icon><AddIcon /></template>
            添加 Header
          </t-button>

          <div v-if="needsAuth" class="try-auth">
            <div class="try-block-title">Bearer Token</div>
            <t-input
              v-model="bearer"
              type="password"
              clearable
              placeholder="可选，发送时写入 Authorization"
            />
          </div>
        </div>
      </t-tab-panel>

      <t-tab-panel value="cookies" label="Cookies">
        <div class="try-section">
          <t-table
            row-key="id"
            :data="cookieRows"
            :columns="editableColumns"
            :pagination="undefined"
            :hover="false"
            class="try-table try-table-kv"
          >
            <template #name="{ row }">
              <t-input v-model="row.name" placeholder="Cookie 名" />
            </template>
            <template #value="{ row }">
              <t-input v-model="row.value" placeholder="参数值" />
            </template>
            <template #op="{ row }">
              <t-button
                shape="square"
                variant="text"
                theme="danger"
                aria-label="删除"
                @click="removeCookieRow(row.id)"
              >
                <template #icon><DeleteIcon /></template>
              </t-button>
            </template>
          </t-table>

          <t-button
            variant="dashed"
            theme="default"
            block
            @click="addCookieRow"
          >
            <template #icon><AddIcon /></template>
            添加 Cookie
          </t-button>
        </div>
      </t-tab-panel>
    </t-tabs>

    <div v-if="hasResult" class="try-result">
      <t-tabs v-model="resultTab" class="try-result-tabs">
        <t-tab-panel value="response" label="响应">
          <div class="try-result-pane">
            <t-alert
              v-if="!responseOk"
              theme="error"
              :title="'请求发生错误'"
              :message="errorMessage || '未知错误'"
            >
              <template #icon>
                <ErrorCircleFilledIcon />
              </template>
            </t-alert>
            <pre v-else class="resp-pre mono">{{ responseText || "(空响应)" }}</pre>
          </div>
        </t-tab-panel>

        <t-tab-panel value="reqHeaders" label="请求头">
          <div class="try-result-pane">
            <t-table
              v-if="sentHeaders.length"
              row-key="name"
              :data="sentHeaders"
              :columns="kvColumns"
              :pagination="undefined"
              :hover="false"
              class="try-table"
            >
              <template #name="{ row }">
                <span class="mono">{{ row.name }}</span>
              </template>
              <template #value="{ row }">
                <span class="mono">{{ row.value }}</span>
              </template>
            </t-table>
            <t-empty v-else description="暂无数据" />
          </div>
        </t-tab-panel>

        <t-tab-panel value="fullRequest" label="整体请求">
          <div class="try-result-pane try-full-request">
            <div class="try-full-block">
              <div class="try-block-title">请求 URL:</div>
              <div class="try-url-chip">
                <span class="try-method" :data-method="sentMethod.toLowerCase()">
                  {{ sentMethod }}
                </span>
                <span class="mono try-url-text">{{ sentUrl }}</span>
              </div>
            </div>

            <div class="try-full-block">
              <div class="try-block-title">Header:</div>
              <t-table
                v-if="sentHeaders.length"
                row-key="name"
                :data="sentHeaders"
                :columns="kvColumns"
                :pagination="undefined"
                :hover="false"
                class="try-table"
              >
                <template #name="{ row }">
                  <span class="mono">{{ row.name }}</span>
                </template>
                <template #value="{ row }">
                  <span class="mono">{{ row.value }}</span>
                </template>
              </t-table>
              <t-empty v-else description="暂无数据" />
            </div>

            <div v-if="sentBody" class="try-full-block">
              <div class="try-block-title">Body:</div>
              <pre class="resp-pre mono">{{ sentBody }}</pre>
            </div>
          </div>
        </t-tab-panel>
      </t-tabs>
    </div>
  </div>
</template>

<style scoped>
.try-url-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.try-url-input {
  flex: 1;
  min-width: 0;
}

.try-tabs :deep(.t-tabs__nav-container) {
  border-bottom: 1px solid var(--pz-border, rgba(15, 23, 42, 0.08));
}

.try-tabs :deep(.t-tabs__content) {
  padding-top: 12px;
}

.try-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.try-block-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
  margin-bottom: 4px;
}

.try-table :deep(.t-table__header tr) {
  background: transparent;
}

.try-table :deep(th) {
  color: var(--pz-text-3, rgba(15, 23, 42, 0.4));
  font-weight: 500;
}

.try-table :deep(td) {
  vertical-align: middle;
}

.try-table-kv :deep(.t-input) {
  width: 100%;
}

.try-empty {
  padding: 12px 0;
  font-size: 13px;
  color: var(--pz-text-3, rgba(15, 23, 42, 0.4));
}

.try-body-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.try-body-editor :deep(textarea) {
  font-family: var(--pz-mono, ui-monospace, Consolas, monospace);
  font-size: 12px;
  line-height: 1.55;
}

.try-auth {
  margin-top: 4px;
}

.try-result {
  margin-top: 28px;
  padding-top: 0;
  border-top: none;
}

.try-result-tabs :deep(.t-tabs__nav-container) {
  border-bottom: 1px solid var(--pz-border, rgba(15, 23, 42, 0.08));
}

.try-result-tabs :deep(.t-tabs__content) {
  padding-top: 12px;
}

.try-result-pane {
  min-height: 120px;
}

.try-full-request {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-height: 360px;
  overflow: auto;
  padding-right: 4px;
}

.try-full-block {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.try-url-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--pz-surface-2, #fafafa);
  border: none;
  overflow: auto;
}

.try-method {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: #2563eb;
}

.try-method[data-method="post"],
.try-method[data-method="put"] {
  color: #ea580c;
}

.try-method[data-method="delete"] {
  color: #dc2626;
}

.try-method[data-method="get"] {
  color: #16a34a;
}

.try-url-text {
  font-size: 12px;
  color: var(--pz-text, rgba(15, 23, 42, 0.9));
  word-break: break-all;
}

.muted {
  color: var(--pz-text-3, rgba(15, 23, 42, 0.4));
  font-size: 12px;
}
</style>
