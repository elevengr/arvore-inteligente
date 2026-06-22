/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const API_TARGET =
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      process.env.BASE_URL ||
      'http://localhost:4000'
    return [
      {
        source: '/api/:path*',
        destination: `${API_TARGET}/api/:path*`,
      },
    ]
  },
}

export default nextConfig
