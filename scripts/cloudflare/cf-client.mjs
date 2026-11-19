/**
 * Cloudflare API Client Helper
 * Resolves Cloudflare API credentials safely and provides authenticated fetch.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID || 'be941241fb3499e9567c7ec28528c984';

export function getCloudflareToken() {
  if (process.env.CLOUDFLARE_API_TOKEN) {
    return process.env.CLOUDFLARE_API_TOKEN;
  }
  if (process.env.CF_API_TOKEN) {
    return process.env.CF_API_TOKEN;
  }

  // Check wrangler config paths
  const candidatePaths = [
    path.join(os.homedir(), 'AppData', 'Roaming', 'xdg.config', '.wrangler', 'config', 'default.toml'),
    path.join(os.homedir(), '.config', '.wrangler', 'config', 'default.toml')
  ];

  for (const tomlPath of candidatePaths) {
    if (fs.existsSync(tomlPath)) {
      const content = fs.readFileSync(tomlPath, 'utf8');
      const match = content.match(/oauth_token\s*=\s*"([^"]+)"/);
      if (match && match[1]) {
        return match[1];
      }
    }
  }

  throw new Error('No Cloudflare token found. Set CLOUDFLARE_API_TOKEN or log in via wrangler login.');
}

export async function cfFetch(endpoint, options = {}) {
  const token = getCloudflareToken();
  const url = endpoint.startsWith('https://') 
    ? endpoint 
    : `https://api.cloudflare.com/client/v4${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const headers = {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const res = await fetch(url, { ...options, headers });
  const data = await res.json();
  return data;
}
