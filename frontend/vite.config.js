import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

function sharedConfigPlugin() {
  const configFile = path.resolve(__dirname, 'shared-config.json');
  return {
    name: 'shared-config-plugin',
    configureServer(server) {
      server.middlewares.use('/api-config', (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          return res.end();
        }

        if (req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              fs.writeFileSync(configFile, body, 'utf8');
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ success: true }));
            } catch (err) {
              res.statusCode = 500;
              res.end(JSON.stringify({ error: err.message }));
            }
          });
        } else {
          res.setHeader('Content-Type', 'application/json');
          if (fs.existsSync(configFile)) {
            res.end(fs.readFileSync(configFile, 'utf8'));
          } else {
            res.end(JSON.stringify({}));
          }
        }
      });
    }
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), sharedConfigPlugin()],
  server: {
    port: 3000,
    host: true,
    allowedHosts: true
  }
})
