import type { NextConfig } from "next";
import pkg from "./package.json" with { type: "json" };

const nextConfig: NextConfig = {
  env: {
    APP_VERSION: pkg.version,
  },
  // Development only: other devices on the home network allowed to open a dev server (a trial copy).
  allowedDevOrigins: (process.env.DEV_ORIGINS ?? "").split(",").filter(Boolean),
  // next dev (and npm run demo) would otherwise append its own block to AGENTS.md on every start.
  agentRules: false,
  // 舊書籤與手機主畫面圖示：首頁、照明併進裝置頁，待辦與庫存併成清單頁。
  redirects: async () => [
    { source: "/", destination: "/devices", permanent: false },
    { source: "/lighting", destination: "/devices", permanent: false },
    { source: "/todos", destination: "/lists", permanent: false },
    { source: "/food", destination: "/lists?tab=food", permanent: false },
  ],
};

export default nextConfig;
