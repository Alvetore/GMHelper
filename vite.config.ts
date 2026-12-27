import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'gmhelper-offline',
      apply: 'build',
      writeBundle({ dir }, bundle) {
        if (!dir) throw new Error('Missing build directory');
        const files = [
          'index.html', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png',
          ...Object.keys(bundle).filter(file => /\.(js|css|woff2?)$/.test(file)),
          ...readdirSync(join(dir, 'art')).map(name => 'art/' + name),
        ].sort();
        const worker = readFileSync('public/sw.js', 'utf8');
        const hash = createHash('sha256').update(worker);
        for (const file of files) hash.update(file).update(readFileSync(join(dir, file)));
        writeFileSync(join(dir, 'sw.js'), worker
          .replace('/* generated assets */ []', JSON.stringify(files.map(file => './' + file)))
          .replace('BUILD_ID', hash.digest('hex').slice(0, 16)));
      },
    },
  ],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: { manualChunks: { react: ['react', 'react-dom/client'] } },
    },
  },
});
