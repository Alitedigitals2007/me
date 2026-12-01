const path = require('path');

/** @type {import('next').NextConfig} */
const nextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      { source: '/courses', destination: '/academy', permanent: false },
      { source: '/student', destination: '/student/assignments', permanent: false }
    ];
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: '**' }
    ]
  }
};

module.exports = nextConfig;
