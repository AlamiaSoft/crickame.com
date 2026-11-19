/**
 * List Cloudflare D1 Databases
 * Usage: node scripts/cloudflare/list-d1-databases.mjs
 */
import { cfFetch, ACCOUNT_ID } from './cf-client.mjs';

async function main() {
  console.log(`\n🔍 Querying D1 Databases in Account [${ACCOUNT_ID}]...`);
  const res = await cfFetch(`/accounts/${ACCOUNT_ID}/d1/database`);

  if (!res.success) {
    console.error('❌ Failed to list D1 databases:', res.errors);
    process.exit(1);
  }

  const dbs = res.result || [];
  console.log(`Total D1 Databases: ${dbs.length}\n`);

  for (const db of dbs) {
    console.log(`  • Name: ${db.name.padEnd(25)} ID: ${db.uuid}`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
