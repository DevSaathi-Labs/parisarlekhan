const { execSync } = require('node:child_process');

function resolveBuildId() {
  const envBuildId =
    process.env.NEXT_BUILD_ID ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.CF_PAGES_COMMIT_SHA ||
    process.env.GITHUB_SHA;

  if (envBuildId) {
    return envBuildId.trim().slice(0, 12);
  }

  try {
    return execSync('git rev-parse --short=12 HEAD', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim();
  } catch {
    return null;
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  generateBuildId: async () => resolveBuildId(),
  ...(process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID
    ? {
        deploymentId:
          process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID,
      }
    : {}),
};

module.exports = nextConfig;
