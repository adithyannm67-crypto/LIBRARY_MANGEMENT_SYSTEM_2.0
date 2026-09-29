/**
 * Applies (or dry-runs) SQL files against the Supabase Postgres DB.
 * Usage:
 *   node scripts/apply-supabase-migrations.js --dry-run file1.sql [file2.sql ...]
 *   node scripts/apply-supabase-migrations.js --apply file1.sql [file2.sql ...]
 *
 * --dry-run wraps everything in a transaction that always ROLLBACKs,
 * so it validates syntax/objects without persisting anything.
 *
 * Connection: DIRECT_URL if set (direct, DDL-safe), else DATABASE_URL,
 * else SUPABASE_DB_URL. Loaded from .env manually (no dotenv dep).
 */
const fs = require('fs');
const path = require('path');

function loadEnv(file) {
  const p = path.join(__dirname, '..', file);
  if (!fs.existsSync(p)) return;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
}
loadEnv('.env');
loadEnv('.env.local');

const args = process.argv.slice(2);
const mode = args[0];
if (!['--dry-run', '--apply'].includes(mode)) {
  console.error('Usage: node scripts/apply-supabase-migrations.js --dry-run|--apply file.sql ...');
  process.exit(1);
}
const files = args.slice(1).map((f) => path.resolve(f));
for (const f of files) {
  if (!fs.existsSync(f)) {
    console.error(`Missing file: ${f}`);
    process.exit(1);
  }
}

// Choose connection string: prefer direct (DDL) connection.
const direct = process.env.DIRECT_URL || '';
const pooled = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '';
if (!direct && !pooled) {
  console.error('No DIRECT_URL or DATABASE_URL / SUPABASE_DB_URL found in .env');
  process.exit(1);
}
const connStr = direct || pooled;
const connLabel = direct
  ? 'DIRECT_URL (direct connection, required for DDL)'
  : 'DATABASE_URL/SUPABASE_DB_URL (pooler)';

// pg resolves from the user's global/parent node_modules on this machine.
const { Client } = require('pg');

(async () => {
  const ssl =
    /sslmode=disable/.test(connStr)
      ? false
      : { rejectUnauthorized: false }; // Supabase poolers use non-public CAs

  const client = new Client({ connectionString: connStr, ssl });
  console.log(`Connecting via ${connLabel} ...`);
  await client.connect();
  console.log('Connected.');
  console.log(`Mode: ${mode === '--dry-run' ? 'DRY-RUN (all changes rolled back)' : 'APPLY (commits each file)'}`);

  for (const file of files) {
    const sql = fs.readFileSync(file, 'utf8');
    const name = path.basename(file);
    console.log(`\n=== ${name} ===`);
    try {
      await client.query('BEGIN');
      await client.query(sql);
      if (mode === '--dry-run') {
        await client.query('ROLLBACK');
        console.log(`  OK (validated, rolled back)`);
      } else {
        await client.query('COMMIT');
        console.log(`  APPLIED`);
      }
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch {}
      console.error(`  FAILED: ${err.message}`);
      if (err.where) console.error(`  Position: ${err.where}`);
      process.exitCode = 1;
      break;
    }
  }

  if (mode === '--apply') {
    // Post-apply verification queries.
    console.log('\n=== Verification ===');
    const checks = [
      ['is_admin() function', `SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND proname='is_admin'`],
      ['RLS enabled on all target tables', `SELECT string_agg(tablename, ', ') FROM pg_tables WHERE schemaname='public' AND tablename IN ('members','borrow_records','books','authors','categories','publishers','inventory','reservations','reviews','achievements','user_achievements','book_auther_mapping') AND rowsecurity = true`],
      ['Policy count per table', `SELECT tablename, count(*) AS policies FROM pg_policies WHERE schemaname='public' GROUP BY tablename ORDER BY tablename`],
      ['Admin RPC execute grants (should be authenticated only)', `SELECT p.proname, array_agg(DISTINCT g.grantee::text ORDER BY g.grantee) AS grantees FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace, LATERAL aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) g WHERE n.nspname='public' AND p.proname IN ('save_book','delete_book','save_author','delete_author','is_admin') GROUP BY p.proname ORDER BY p.proname`],
      ['security_invoker view', `SELECT viewname, option_value FROM pg_views v JOIN (SELECT * FROM jsonb_each_text(to_jsonb(pg_views.*))) x ON true LIMIT 0`],
    ];
    for (const [label, q] of checks) {
      try {
        const r = await client.query(q);
        console.log(`  ${label}:`);
        if (r.rows.length === 0) console.log('    (no rows)');
        else for (const row of r.rows) console.log('    ' + JSON.stringify(row));
      } catch (e) {
        console.log(`    (check skipped: ${e.message})`);
      }
    }
  }

  await client.end();
})().catch((e) => {
  console.error('Fatal:', e.message);
  process.exit(1);
});
