import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localApiPlugin(): Plugin {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const route = req.url.split('?')[0].replace(/^\/api\//, '');
        if (!['config', 'vote', 'admin'].includes(route)) {
          return next();
        }

        try {
          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const rawBody = Buffer.concat(chunks).toString('utf-8');
          const parsedBody = rawBody ? JSON.parse(rawBody) : undefined;

          const mod = await server.ssrLoadModule(`/api/${route}.ts`);
          const handler = mod.default;

          const mockReq = {
            method: req.method,
            headers: req.headers,
            body: parsedBody,
          };

          const mockRes = {
            statusCode: 200,
            status(code: number) {
              this.statusCode = code;
              return this;
            },
            json(payload: unknown) {
              res.statusCode = this.statusCode;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(payload));
              return this;
            },
          };

          await handler(mockReq, mockRes);
        } catch (err) {
          console.error('Local API error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Erro interno na API local.' }));
        }
      });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localApiPlugin()],
});
