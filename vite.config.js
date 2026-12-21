import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(() => {
  return {
    plugins: [
      // Copies media/ into dist/ so root-relative URLs like
      // "/media/images/..." still resolve in production builds.
      {
        name: 'copy-media-assets',
        apply: 'build',
        closeBundle(error) {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcMedia = path.resolve(__dirname, 'media');
          const distMedia = path.resolve(distDir, 'media');
          if (fs.existsSync(distDir) && fs.existsSync(srcMedia)) {
            fs.cpSync(srcMedia, distMedia, { recursive: true, force: true });
          }
        },
      },
    ],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          components: path.resolve(__dirname, 'layouts/components.html'),
          services: path.resolve(__dirname, 'layouts/services.html'),
          about: path.resolve(__dirname, 'layouts/about.html'),
          contacts: path.resolve(__dirname, 'layouts/contacts.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
