/** 临时文档页（后续替换为 Vue3 + TDesign 构建产物） */
export function renderDocsHtml(options: {
  title: string;
  openapiUrl: string;
  postmanUrl: string;
}): string {
  const { title, openapiUrl, postmanUrl } = options;
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light dark; font-family: ui-sans-serif, system-ui, sans-serif; }
    body { margin: 0; background: #0b1020; color: #e8eefc; }
    header { padding: 20px 24px; border-bottom: 1px solid #24304d; background: #121933; }
    h1 { margin: 0 0 8px; font-size: 22px; }
    .meta { opacity: .75; font-size: 13px; }
    main { padding: 24px; max-width: 1100px; margin: 0 auto; }
    .links a { color: #8ab4ff; margin-right: 16px; }
    .card { background: #121933; border: 1px solid #24304d; border-radius: 12px; padding: 16px; margin-top: 16px; }
    pre { overflow: auto; background: #0b1020; padding: 12px; border-radius: 8px; font-size: 12px; }
    .hint { opacity: .7; font-size: 13px; line-height: 1.5; }
  </style>
</head>
<body>
  <header>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">@pangza/api · OpenAPI 文档（UI 将升级为 Vue3 + TDesign）</div>
  </header>
  <main>
    <div class="links">
      <a href="${openapiUrl}" target="_blank" rel="noreferrer">OpenAPI JSON</a>
      <a href="${postmanUrl}" target="_blank" rel="noreferrer">Postman Collection</a>
    </div>
    <div class="card">
      <div class="hint">下列为当前进程已注册到框架的路由（自动刷新自 openapi.json）。</div>
      <pre id="spec">Loading…</pre>
    </div>
  </main>
  <script>
    fetch(${JSON.stringify(openapiUrl)})
      .then((r) => r.json())
      .then((doc) => {
        const lines = [];
        for (const [path, methods] of Object.entries(doc.paths || {})) {
          for (const method of Object.keys(methods || {})) {
            lines.push(method.toUpperCase().padEnd(7) + path);
          }
        }
        document.getElementById('spec').textContent =
          lines.length ? lines.join('\\n') : '(no routes registered yet)';
      })
      .catch((e) => {
        document.getElementById('spec').textContent = String(e);
      });
  </script>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
