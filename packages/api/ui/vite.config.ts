import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "node:path";

export default defineConfig({
  plugins: [vue()],
  // 相对路径，配合 /api-docs/ 尾斜杠，避免可配置挂载前缀导致资源 404
  base: "./",
  build: {
    outDir: path.resolve(__dirname, "../dist/ui"),
    emptyOutDir: true,
    assetsDir: "assets",
  },
  server: {
    port: 5179,
  },
});
