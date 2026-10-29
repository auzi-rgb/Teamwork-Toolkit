// Plain JS on purpose (same reason as A3 Online): `next start` would otherwise need
// `typescript` at boot, which a --prod install does not have.

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Self-contained server bundle, deploys to Azure App Service the same way A3 does. Opt-in because
  // tracing the bundle with pnpm needs symlinks, which a normal Windows user cannot create: local
  // builds run with `next start`, and the Linux pipeline sets NEXT_STANDALONE=1.
  output: process.env.NEXT_STANDALONE === '1' ? 'standalone' : undefined,
  reactStrictMode: true,
  // mssql/tedious use dynamic requires that do not survive bundling.
  serverExternalPackages: ['mssql'],
};

export default nextConfig;
