import { execFileSync } from 'node:child_process';
import type { NextConfig } from 'next';

/**
 * The release version for openapi.yaml's info.version (API Reference
 * Standard): the release tag at build time, never typed by hand. The CI or
 * Vercel build sets APP_VERSION when it has no git history.
 */
function releaseVersion(): string {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  try {
    return execFileSync('git', ['describe', '--tags', '--always'], { encoding: 'utf8' })
      .trim()
      .replace(/^v/, '');
  } catch {
    return '0.0.0-unreleased';
  }
}

const config: NextConfig = {
  // The runtime image runs the standalone server (Dockerfile, `runtime` stage).
  output: 'standalone',
  // The dev server is reached at the registry hostname (environment standard).
  allowedDevOrigins: ['app.wavival.localhost'],
  poweredByHeader: false,
  // AGENTS.md is written by hand (Documentation Standard); next dev must not
  // rewrite it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  env: { APP_VERSION: releaseVersion() },
  // Swagger UI's files are read from the package at run time, so it stays a
  // real package in the standalone output instead of being bundled.
  serverExternalPackages: ['swagger-ui-dist'],
  // Files the API reference routes read at run time, kept in the standalone output.
  outputFileTracingIncludes: {
    '/api/openapi.json': ['./openapi.yaml'],
    '/api/docs/[asset]': [
      './node_modules/swagger-ui-dist/swagger-ui.css',
      './node_modules/swagger-ui-dist/swagger-ui-bundle.js',
    ],
  },
};

export default config;
