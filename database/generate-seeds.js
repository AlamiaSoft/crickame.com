const fs = require('fs');
const path = require('path');

const puzzlesPath = path.join(__dirname, '../packages/content/puzzles/puzzles.json');
const puzzles = JSON.parse(fs.readFileSync(puzzlesPath, 'utf8'));

let sql = '-- Seed 30 Verified Puzzles into Cloudflare D1\n';

for (const p of puzzles) {
  const safeQ = p.question.replace(/'/g, "''");
  const safeAns = p.correct_answer.replace(/'/g, "''");
  const safeExpl = p.explanation.replace(/'/g, "''");
  const safeSrc = p.source_notes.replace(/'/g, "''");
  const safeVariants = JSON.stringify(p.accepted_variants).replace(/'/g, "''");

  sql += `INSERT OR REPLACE INTO puzzles (id, schema_version, category, difficulty, scheduled_date, question, correct_answer, accepted_variants, explanation, source_notes, status, created_at, updated_at) VALUES ('${p.id}', 1, '${p.category}', '${p.difficulty}', '${p.scheduled_date}', '${safeQ}', '${safeAns}', '${safeVariants}', '${safeExpl}', '${safeSrc}', 'published', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);\n`;

  for (const h of p.progressive_hints) {
    const hintId = `${p.id}_hint_${h.order}`;
    const safeHint = h.text.replace(/'/g, "''");
    sql += `INSERT OR REPLACE INTO puzzle_hints (id, puzzle_id, hint_order, hint_text, created_at) VALUES ('${hintId}', '${p.id}', ${h.order}, '${safeHint}', CURRENT_TIMESTAMP);\n`;
  }
}

const outDir = path.join(__dirname, 'seeds');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

fs.writeFileSync(path.join(outDir, '0001_seed_puzzles.sql'), sql);
console.log('Generated database/seeds/0001_seed_puzzles.sql successfully!');
