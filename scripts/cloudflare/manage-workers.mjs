/**
 * Cloudflare Worker Inventory & Cleanup Utility
 * Lists workers in the account, flags legacy/stale workers, and allows controlled deletion.
 * 
 * Usage:
 *   node scripts/cloudflare/manage-workers.mjs                 # List all workers
 *   node scripts/cloudflare/manage-workers.mjs --delete <name> # Delete specific worker
 */
import { cfFetch, ACCOUNT_ID } from './cf-client.mjs';

const isDelete = process.argv.includes('--delete');
const targetWorker = isDelete ? process.argv[process.argv.indexOf('--delete') + 1] : null;

async function main() {
  if (isDelete) {
    if (!targetWorker) {
      console.error('❌ Please specify a worker name to delete: --delete <name>');
      process.exit(1);
    }
    console.log(`\n⚠️ Deleting worker [${targetWorker}] from account [${ACCOUNT_ID}]...`);
    const delRes = await cfFetch(`/accounts/${ACCOUNT_ID}/workers/scripts/${encodeURIComponent(targetWorker)}`, {
      method: 'DELETE'
    });
    if (delRes.success) {
      console.log(`✅ Successfully deleted worker [${targetWorker}].`);
    } else {
      console.error(`❌ Failed to delete worker:`, delRes.errors);
      process.exit(1);
    }
    return;
  }

  console.log(`\n📋 Querying Cloudflare Workers for account [${ACCOUNT_ID}]...`);
  const scriptsRes = await cfFetch(`/accounts/${ACCOUNT_ID}/workers/scripts`);

  if (!scriptsRes.success) {
    console.error('❌ Failed to list scripts:', scriptsRes.errors);
    process.exit(1);
  }

  const scripts = scriptsRes.result || [];
  console.log(`Total Workers Found: ${scripts.length}\n`);

  console.log('Active Workers:');
  for (const s of scripts) {
    console.log(`  • ${s.id.padEnd(30)} (Created: ${s.created_on?.substring(0, 10)}, Modified: ${s.modified_on?.substring(0, 10)})`);
  }

  const gamepadWorkers = scripts.filter(s => s.id.toLowerCase().includes('game'));
  console.log(`\n🎮 GamePad Platform Workers (${gamepadWorkers.length}):`);
  for (const s of gamepadWorkers) {
    const isStaging = s.id.includes('staging');
    const role = isStaging ? 'STAGING' : 'PRODUCTION';
    console.log(`  - [${role}] ${s.id}`);
  }
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
