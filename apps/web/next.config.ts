import type { NextConfig } from "next";

// Test sur téléphone (PowerShell) :
//   $env:DEV_LAN_HOST="192.168.1.23"; npm run dev:web
const lanHost = process.env.DEV_LAN_HOST;

const nextConfig: NextConfig = {
  // @mosaik/shared est publié en TypeScript brut : Next doit le compiler.
  transpilePackages: ["@mosaik/shared"],
  ...(lanHost ? { allowedDevOrigins: [lanHost] } : {}),
};

export default nextConfig;
