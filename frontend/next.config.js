/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://camp-backend:8002/api/:path*',
      },
    ]
  },
}

module.exports = nextConfig