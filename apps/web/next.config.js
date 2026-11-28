/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  outputFileTracingRoot: require('path').join(__dirname, '../..'),
  async rewrites() {
    return [
      { source: '/api/v1/:path*', destination: `${process.env.API_UPSTREAM || 'http://localhost:4000'}/api/v1/:path*` },
      { source: '/pricing/:path*', destination: `${process.env.PRICING_UPSTREAM || 'http://localhost:8000'}/:path*` }
    ];
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'api.dicebear.com' }
    ]
  },
  eslint: {
    ignoreDuringBuilds: true
  },
  typescript: {
    ignoreBuildErrors: false
  }
};

module.exports = nextConfig;
