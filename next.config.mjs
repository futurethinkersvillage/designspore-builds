

const nextConfig = {
  images: {
    // Our photos never change under the same name, so keep resized copies for 30 days.
    minimumCacheTTL: 2592000,
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: 'wellsgrayresort.ca' },
    ],
  },
  experimental: {
    instrumentationHook: true,
    optimizePackageImports: ['gsap'],
  },
}

export default nextConfig
