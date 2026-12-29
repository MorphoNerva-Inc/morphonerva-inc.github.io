import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://morphonerva.com',
  integrations: [react()],
  output: 'static',
});
