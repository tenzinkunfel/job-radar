import { runFullAggregation, syncSourceRegistry } from './pipeline/ingestionEngine.js';
import { runCompanyDiscovery } from './discovery/companyDiscovery.js';
import { storage } from './db/storage.js';

const cmd = process.argv[2] || 'ingest';

async function main() {
  await storage.init();
  await syncSourceRegistry();

  if (cmd === 'discover') {
    console.log('🔍 Running company career-page discovery & ATS verification...');
    const res = await runCompanyDiscovery();
    console.log('✅ Discovery complete:', res);
    return;
  }

  if (cmd === 'stats') {
    const stats = await storage.getStats();
    console.log(JSON.stringify(stats, null, 2));
    return;
  }

  console.log('📡 Running full worldwide job aggregation pipeline...');
  const summary = await runFullAggregation({ runDiscovery: true, maxBoards: 60 });
  console.log('\n✅ Aggregation complete:');
  console.log(`   Portals run: ${summary.portals.length}`);
  for (const p of summary.portals) {
    console.log(`     - ${p.sourceSlug}: ${p.ok ? 'OK' : 'FAIL'} (fetched=${p.fetched}, inserted=${p.inserted}, updated=${p.updated}, dedup=${p.deduplicated}, invalid=${p.invalid})`);
  }
  console.log(`   Discovery:`, summary.discovery);
  console.log(`   ATS Boards run: ${summary.boards.length}`);
  for (const b of summary.boards) {
    console.log(`     - ${b.sourceSlug}: ${b.ok ? 'OK' : 'FAIL'} (fetched=${b.fetched}, inserted=${b.inserted}, updated=${b.updated}, dedup=${b.deduplicated})`);
  }
  const stats = await storage.getStats();
  console.log(`\n📊 Database totals (${stats.storageEngine}): ${stats.totalJobs} active jobs, ${stats.totalLocations} geo locations, ${stats.totalCompanies} companies, ${stats.validBoards} verified boards.`);
}

main().catch((err) => {
  console.error('❌ CLI error:', err);
  process.exit(1);
});
