import path from "path";
import fs from "fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "exclude-examples",
        apply: "build",
        writeBundle(options) {
          if (options.dir) {
            const examplesDir = path.resolve(options.dir, "examples");
            if (fs.existsSync(examplesDir)) {
              fs.rmSync(examplesDir, { recursive: true, force: true });
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      assetsDir: "assets",
      outDir: "dist",
      rolldownOptions: {
        output: {
          // go embed ignore files start with '_'
          chunkFileNames: "assets/chunk-[name]-[hash].js",
          entryFileNames: "assets/entry-[name]-[hash].js",
          // globe.gl 只由動態載入的 GlobeRenderer 使用，會自動獨立成 chunk，不需手動分包
          codeSplitting: {
            groups: [
              {
                name: "react-vendor",
                test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: (() => {
      const target = env.VITE_API_TARGET || "http://localhost:3000";
      // 把轉發出去的 Origin 改寫成後端網址，
      // 否則後端開啟「來源檢查」(cors_origin_check) 時會擋掉 WebSocket 升級，導致即時資料收不到
      const rewriteOrigin = (proxy: any) => {
        proxy.on("proxyReq", (proxyReq: any) => {
          proxyReq.setHeader("origin", target);
        });
        proxy.on("proxyReqWs", (proxyReq: any) => {
          proxyReq.setHeader("origin", target);
        });
      };
      const proxyOptions = {
        target,
        changeOrigin: true,
        ws: true,
        secure: false,
        configure: rewriteOrigin,
      };
      return {
        host: "0.0.0.0",
        proxy: {
          "/api": proxyOptions,
          "/themes": proxyOptions,
        },
      };
    })(),
  };
});
