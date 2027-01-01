import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@convertonlinething/shared", "@convertonlinething/tool-catalog"],
};

export default nextConfig;
