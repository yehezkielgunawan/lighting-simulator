import { defineConfig } from '@rsbuild/core';
import { pluginPreact } from '@rsbuild/plugin-preact';
import { pluginTailwindcss } from '@rsbuild/plugin-tailwindcss';

const title = 'Lumina — Lighting Simulator';
const description =
  'Experiment with studio lighting, explore presets, and create stunning 3D portraits.';
const site = 'https://lumina.yehezgun.com/';
const image = `${site}og-image.png`;
export default defineConfig({
  html: {
    title,
    meta: {
      description,
      'twitter:card': 'summary_large_image',
      'twitter:title': title,
      'twitter:description': description,
      'twitter:image': image,
      'theme-color': '#0c0c0e',
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
    },
    tags: [
      ...Object.entries({
        type: 'website',
        site_name: 'Lumina',
        title,
        description,
        url: site,
        image,
        'image:width': '1200',
        'image:height': '630',
        'image:alt': title,
      }).map(([key, content]) => ({
        tag: 'meta' as const,
        attrs: { property: `og:${key}`, content },
      })),
      {
        tag: 'link',
        attrs: { rel: 'manifest', href: '/manifest.webmanifest' },
      },
      {
        tag: 'link',
        attrs: { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      },
    ],
  },
  plugins: [pluginPreact(), pluginTailwindcss()],
});
