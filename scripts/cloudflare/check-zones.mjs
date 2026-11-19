/**
 * Check Cloudflare Zones & DNS Status
 * Usage: node scripts/cloudflare/check-zones.mjs [domain]
 */
import { cfFetch, ACCOUNT_ID } from './cf-client.mjs';

const targetDomain = process.argv[2] || 'gamepad.win';

async function main() {
  console.log(`\n🔍 Checking Cloudflare Zone for [${targetDomain}]...`);
  
  const zoneRes = await cfFetch(`/zones?name=${encodeURIComponent(targetDomain)}`);
  
  if (!zoneRes.success || !zoneRes.result || zoneRes.result.length === 0) {
    console.error(`❌ Zone for [${targetDomain}] was not found in account ${ACCOUNT_ID}.`);
    process.exit(1);
  }

  const zone = zoneRes.result[0];
  console.log(`\n✅ Zone Found:`);
  console.log(`   - Name:         ${zone.name}`);
  console.log(`   - Zone ID:      ${zone.id}`);
  console.log(`   - Status:       ${zone.status.toUpperCase()}`);
  console.log(`   - Plan:         ${zone.plan?.name || 'Free'}`);
  console.log(`   - Paused:       ${zone.paused}`);
  console.log(`   - Nameservers:  ${zone.name_servers?.join(', ')}`);
  console.log(`   - Activated At: ${zone.activated_on || 'Pending'}`);

  // Query custom worker domains attached to this zone or account
  console.log(`\n🔍 Checking Worker Custom Domains in Account...`);
  const domainRes = await cfFetch(`/accounts/${ACCOUNT_ID}/workers/domains`);
  if (domainRes.success && domainRes.result) {
    const matched = domainRes.result.filter(d => d.hostname?.includes(targetDomain));
    if (matched.length === 0) {
      console.log(`   ℹ️ No custom worker domains currently registered for ${targetDomain}.`);
    } else {
      console.log(`   Found ${matched.length} custom worker domains:`);
      for (const d of matched) {
        console.log(`   - Hostname:    https://${d.hostname}`);
        console.log(`     Service:     ${d.service}`);
        console.log(`     Environment: ${d.environment}`);
        console.log(`     Status:      ${d.enabled ? 'ACTIVE' : 'DISABLED'}`);
      }
    }
  }

  console.log(`\n✨ Domain verification completed.\n`);
}

main().catch(err => {
  console.error('Fatal error:', err.message);
  process.exit(1);
});
