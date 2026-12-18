import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import safepayInitHandler from './api/safepay/init';
import safepayCompleteHandler from './api/safepay/complete';
import safepayWebhookHandler from './api/safepay/webhook';

function safepayLocalSandboxPlugin(): Plugin {
  return {
    name: 'maskan-safepay-sandbox-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [k, v] of Object.entries(env)) {
        if (k.startsWith('SAFEPAY_') && !process.env[k]) {
          process.env[k] = v;
        }
      }
      server.middlewares.use('/api/safepay/init', (req, res, next) => {
        if (req.method !== 'POST') return next();
        void safepayInitHandler(req, res);
      });
      server.middlewares.use('/api/safepay/complete', (req, res, next) => {
        if (req.method !== 'POST') return next();
        void safepayCompleteHandler(req, res);
      });
      server.middlewares.use('/api/safepay/webhook', (req, res, next) => {
        if (req.method !== 'POST') return next();
        void safepayWebhookHandler(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), safepayLocalSandboxPlugin()],
  resolve: {
    alias: {
      '@': new URL('./src', import.meta.url).pathname,
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom'],
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'vendor-three': ['three'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
});
