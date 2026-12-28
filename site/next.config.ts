import { join } from 'node:path';
import type { NextConfig } from 'next';

/** As regras do pedido moram em ../app/src e valem para o site e para o app. */
const config: NextConfig = {
  turbopack: { root: join(process.cwd(), '..') },
  outputFileTracingRoot: join(process.cwd(), '..'),
  devIndicators: false,
  poweredByHeader: false,
  headers: async () => [{
    source: '/:p*',
    headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
    ],
  }],
};
export default config;
