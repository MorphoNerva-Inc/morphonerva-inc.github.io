import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://morphonerva-inc.github.io',
  integrations: [react()],
  output: 'static',
});
