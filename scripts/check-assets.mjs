import fs from 'node:fs';
import path from 'node:path';

function listFiles(dir) {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results = results.concat(listFiles(fullPath));
    } else {
      results.push({
        path: path.relative('apps/web', fullPath).replace(/\\/g, '/'),
        sizeKb: Math.round(stat.size / 1024 * 10) / 10
      });
    }
  }
  return results;
}

const publicAssets = listFiles('apps/web/public');
console.log('Public assets count:', publicAssets.length);
console.log(JSON.stringify(publicAssets, null, 2));
