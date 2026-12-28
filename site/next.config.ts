import { join } from 'node:path';
import type { NextConfig } from 'next';

/** As regras do pedido moram em ../app/src e valem para o site e para o app. */
const config: NextConfig = {
  output: 'export',
  turbopack: { root: join(process.cwd(), '..') },
  outputFileTracingRoot: join(process.cwd(), '..'),
  devIndicators: false,
  poweredByHeader: false,
};
export default config;
