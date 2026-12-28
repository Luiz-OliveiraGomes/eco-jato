import { defineConfig } from 'vite';
import plugin from '@motion-canvas/vite-plugin';

// O pacote chega em CommonJS; dentro do Vite a função fica em `default`.
const motionCanvas = (plugin as unknown as { default?: typeof plugin }).default ?? plugin;
export default defineConfig({ plugins: [motionCanvas({ project: './src/project.ts' })] });
