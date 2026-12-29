import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Wells Gray Resort Guest Guide', short_name: 'Wells Gray', start_url: '/guide', display: 'standalone',
    background_color: '#1C1A14', theme_color: '#1F3A68', icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
