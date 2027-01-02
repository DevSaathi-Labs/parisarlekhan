import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/convertonlinething",
  transpilePackages: ["@convertonlinething/shared", "@convertonlinething/tool-catalog"],
};

export default nextConfig;
