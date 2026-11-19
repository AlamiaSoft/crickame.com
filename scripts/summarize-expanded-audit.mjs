import fs from 'node:fs';

const data = JSON.parse(fs.readFileSync('scripts/audit_expanded_results.json', 'utf-8'));

console.log('--- SUMMARY OF ALL 25 FILES ---');
for (const item of data) {
  console.log(`\nFile: ${item.file}`);
  console.log(`  Title: ${item.title}`);
  console.log(`  Canonical: ${item.canonical}`);
  console.log(`  Robots: ${item.robots}`);
  console.log(`  CrickIQ count: ${item.crickIqCount} (Samples: ${item.crickIqSample.join(', ')})`);
  console.log(`  Emoji count: ${item.emojiCount} (Samples: ${item.emojiSample.join(', ')})`);
  console.log(`  Images (${item.images.length}): ${item.images.join(', ')}`);
}
