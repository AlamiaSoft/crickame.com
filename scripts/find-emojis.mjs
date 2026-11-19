import fs from 'node:fs';
import path from 'node:path';

// Regex for emojis (covers standard Unicode emoji ranges)
const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{1F600}-\u{1F64F}]|[\u{1F680}-\u{1F6FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1FA70}-\u{1FAFF}]|[\u{1F004}]|[\u{1F0CF}]|[\u{1F1E0}-\u{1F1FF}]/gu;

function scanDir(dir, results = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
      scanDir(fullPath, results);
    } else if (entry.isFile() && /\.(html|ts|tsx|js|jsx|json)$/.test(entry.name)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      const lines = content.split('\n');
      lines.forEach((line, idx) => {
        const matches = line.match(emojiRegex);
        if (matches) {
          // Exclude standard suit symbols if any (like ♠ ♥ ♦ ♣ if in \u2600 range, though card suits are \u2660-\u2667)
          results.push({
            file: fullPath,
            line: idx + 1,
            matches,
            text: line.trim()
          });
        }
      });
    }
  }
  return results;
}

const targetDirs = ['apps/web', 'workers/api/src', 'packages'];
let totalFound = 0;

for (const dir of targetDirs) {
  if (fs.existsSync(dir)) {
    const findings = scanDir(dir);
    if (findings.length > 0) {
      console.log(`\nFound ${findings.length} emoji occurrences in ${dir}:`);
      findings.forEach(f => {
        console.log(`  ${path.relative('.', f.file)}:${f.line} -> [${f.matches.join(' ')}] ${f.text.substring(0, 100)}`);
      });
      totalFound += findings.length;
    }
  }
}

console.log(`\nTotal occurrences found: ${totalFound}`);
