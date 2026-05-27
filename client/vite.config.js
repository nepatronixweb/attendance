import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const hrProxy = (target) => ({
  '/hr': {
    target,
    changeOrigin: true,
    configure(proxy) {
      proxy.on('proxyReq', (proxyReq, req) => {
        const from = req.socket?.remoteAddress;
        if (from && !proxyReq.getHeader('x-forwarded-for')) {
          let ip = String(from);
          if (ip.startsWith('::ffff:')) ip = ip.slice(7);
          proxyReq.setHeader('X-Forwarded-For', ip);
        }
      });
    },
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = (env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: hrProxy(apiTarget),
    },
    preview: {
      port: 5173,
      proxy: hrProxy(apiTarget),
    },
  };
});
