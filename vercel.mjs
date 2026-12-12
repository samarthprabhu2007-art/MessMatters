const target = process.env.API_PROXY_TARGET
let apiRewrites = []

if (target) {
  const url = new URL(target)
  if (url.protocol !== 'https:' || url.origin !== target) {
    throw new Error(
      'API_PROXY_TARGET must be the HTTPS origin of the Render API, with no trailing slash.',
    )
  }
  apiRewrites = [{ source: '/api/v1/:path*', destination: url.origin + '/api/v1/:path*' }]
} else if (process.env.VITE_ENABLE_MSW !== 'true') {
  throw new Error(
    'Set API_PROXY_TARGET for live API access or VITE_ENABLE_MSW=true for a demo deployment.',
  )
}

export const config = {
  framework: 'vite',
  rewrites: [...apiRewrites, { source: '/((?!api/).*)', destination: '/index.html' }],
  headers: [
    {
      source: '/((?!api/).*)',
      headers: [{ key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' }],
    },
  ],
}
