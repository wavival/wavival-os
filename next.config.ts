import type { NextConfig } from 'next';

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
};

export default config;
