/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ['better-sqlite3'],
  experimental: {
    allowedDevOrigins: [
      '192.168.123.141',
      'localhost:3001',
      'localhost:3000',
    ],
  },
  webpack: (config) => {
    config.externals = config.externals || [];
    config.externals.push({
      'better-sqlite3': 'commonjs better-sqlite3',
    });
    return config;
  },
};

module.exports = nextConfig;
