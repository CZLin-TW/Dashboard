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
};

export default nextConfig;
