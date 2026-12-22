import { defineConfig } from '@rsbuild/core';
import { pluginPreact } from '@rsbuild/plugin-preact';
import { pluginTailwindcss } from '@rsbuild/plugin-tailwindcss';

// Docs: https://rsbuild.rs/config/
export default defineConfig({
  html: {
    title: 'Lumina — Lighting Simulator',
    meta: {
      'theme-color': '#0c0c0e',
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
    tags: [
      {
        tag: 'link',
        attrs: { rel: 'manifest', href: '/manifest.webmanifest' },
      },
      {
        tag: 'link',
        attrs: { rel: 'apple-touch-icon', href: '/icon-192.png' },
      },
    ],
  },
  plugins: [pluginPreact(), pluginTailwindcss()],
});
