/**
 * Run a SQL query against the Supabase DB and print results.
 * Usage: node scripts/query-supabase.js "SELECT ..."
 * Read-only usage intended.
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

const sql = process.argv.slice(2).join(' ');
if (!sql) {
  console.error('Usage: node scripts/query-supabase.js "SELECT ..."');
  process.exit(1);
}

const { Client } = require('pg');

(async () => {
  const direct = process.env.DIRECT_URL || process.env.DATABASE_URL || process.env.SUPABASE_DB_URL || '';
  if (!direct) {
    console.error('No DIRECT_URL/DATABASE_URL/SUPABASE_DB_URL in .env');
    process.exit(1);
  }
  const ssl = /sslmode=disable/.test(direct) ? false : { rejectUnauthorized: false };
  const client = new Client({ connectionString: direct, ssl });
  await client.connect();
  const r = await client.query(sql);
  // A multi-statement string returns an array of results, one per statement.
  const results = Array.isArray(r) ? r : [r];
  const rows = results.flatMap((x) => (x && Array.isArray(x.rows) ? x.rows : []));
  if (rows.length === 0) {
    console.log('(no rows)');
  } else {
    console.table(rows);
  }
  await client.end();
})().catch((e) => {
  console.error('Error:', e.message);
  process.exit(1);
});
