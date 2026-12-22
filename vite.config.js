import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function readPackageVersion() {
  try {
    const pkgPath = path.resolve(process.cwd(), 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return pkg.version || '1.0.0';
  } catch {
    return '1.0.0';
  }
}

function collectBuiltAssetUrls(distDir) {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) return [];
  return fs
    .readdirSync(assetsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(?:js|css)$/i.test(entry.name))
    .map((entry) => `/assets/${entry.name}`)
    .sort();
}

function stampServiceWorkerPlugin() {
  let outDir = 'dist';

  return {
    name: 'stamp-service-worker',
    configResolved(config) {
      outDir = config.build?.outDir || 'dist';
    },
    closeBundle() {
      const distDir = path.resolve(process.cwd(), outDir);
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;
      const appVersion = readPackageVersion();
      const buildHash = `${appVersion}-${Date.now().toString(36)}`;
      let content = fs.readFileSync(swPath, 'utf8').replace(/__BUILD_HASH__/g, buildHash);

      const builtAssets = collectBuiltAssetUrls(distDir);
      if (builtAssets.length > 0) {
        const assetList = ['/', '/index.html', '/manifest.json', '/favicon.svg', ...builtAssets];
        const formattedArray = `const APP_SHELL_ASSETS = [\n${assetList
          .map((assetPath) => `  '${assetPath}'`)
          .join(',\n')}\n];`;
        content = content.replace(/const APP_SHELL_ASSETS = \[[\s\S]*?\];/, formattedArray);
      }

      fs.writeFileSync(swPath, content, 'utf8');
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), stampServiceWorkerPlugin()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 20
            },
            {
              name: 'vendor-icons',
              test: /node_modules[\\/]lucide-react[\\/]/,
              priority: 15
            }
          ]
        }
      }
    }
  }
});
