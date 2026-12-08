import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Lets `npm run dev` work when opened through an ngrok tunnel (e.g. testing on a phone).
  // Dev-only: has no effect on production builds.
  allowedDevOrigins: ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.app"],
};

export default nextConfig;
