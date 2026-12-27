import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: { outDir: "out/main" }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: { outDir: "out/preload" }
  },
  renderer: {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { "@": resolve(__dirname, "src/renderer/src") }
    },
    build: { outDir: "out/renderer" },
    server: { port: 5183 }
  }
});
