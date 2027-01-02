const { execSync } = require('node:child_process');
const { PHASE_DEVELOPMENT_SERVER } = require('next/constants');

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

/** @type {(phase: string) => import('next').NextConfig} */
module.exports = (phase) => {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    // Keep dev server cache isolated from `next build` (.next) so concurrent or
    // sequential builds never invalidate running webpack server runtime chunks.
    distDir: isDev ? '.next-dev' : '.next',
    ...(isDev
      ? {
          async rewrites() {
            return [
              {
                source: '/convertonlinething',
                destination:
                  'https://convertonlinething.vercel.app/convertonlinething',
              },
              {
                source: '/convertonlinething/:path*',
                destination:
                  'https://convertonlinething.vercel.app/convertonlinething/:path*',
              },
            ];
          },
        }
      : {
          output: 'export',
        }),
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
};
