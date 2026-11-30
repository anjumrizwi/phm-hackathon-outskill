import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import apiHandler from './api/index.js';
import dietAdvisorHandler from './api/diet-advisor.js';

function localApi() {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        if (req.url?.startsWith('/diet-advisor')) {
          const apiResponse = {
            status(code) { res.statusCode = code; return apiResponse; },
            json(data) { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); return apiResponse; },
            setHeader(name, value) { res.setHeader(name, value); },
          };
          try {
            await dietAdvisorHandler(req, apiResponse);
          } catch (error) {
            next(error);
          }
          return;
        }

        if (req.method === 'POST') {
          try {
            const chunks = [];
            let size = 0;
            for await (const chunk of req) {
              size += chunk.length;
              if (size > 1024 * 1024) {
                res.statusCode = 413;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: 'Request body is too large.' }));
                return;
              }
              chunks.push(chunk);
            }
            req.body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch (error) {
            if (error instanceof SyntaxError) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Request body must be valid JSON.' }));
              return;
            }
            next(error);
            return;
          }
        }

        const apiResponse = {
          status(code) {
            res.statusCode = code;
            return apiResponse;
          },
          json(data) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(data));
            return apiResponse;
          },
          setHeader(name, value) {
            res.setHeader(name, value);
          },
        };

        try {
          await apiHandler(req, apiResponse);
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }

  return {
    define: {
      'import.meta.env.VITE_SMALLEST_AGENT_ID': JSON.stringify(
        env.SMALLEST_AGENT_ID || process.env.SMALLEST_AGENT_ID || '6b084ec5d63c1e5147ab4d09',
      ),
    },
    plugins: [react(), localApi()],
  };
});
