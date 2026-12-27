/**
 * RLS smoke test using the project's publishable (anon) key.
 * Verifies the lockdown from the outside, exactly like an attacker would.
 *
 * Usage: node scripts/smoke-test-rls.js
 * Exits non-zero if any check fails.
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

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or publishable key in env');
  process.exit(1);
}

async function rest(table) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*`, {
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`, // anon JWT — unauthenticated caller
    },
  });
  let body = null;
  try { body = await res.json(); } catch {}
  return { status: res.status, body };
}

async function rpc(fn, args) {
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args || {}),
  });
  let body = null;
  try { body = await res.json(); } catch {}
  return { status: res.status, body };
}

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${detail})`);
}

(async () => {
  // 1. anon must NOT read private data
  for (const t of ['members', 'borrow_records', 'user_achievements', 'inventory', 'reservations']) {
    const r = await rest(t);
    const empty = Array.isArray(r.body) && r.body.length === 0;
    const blocked = r.status === 401 || r.status === 403 || r.status === 404 || empty;
    check(`anon blocked from ${t}`, blocked, `HTTP ${r.status}, rows=${Array.isArray(r.body) ? r.body.length : 'n/a'}`);
  }

  // 2. anon may still read the public catalog
  for (const t of ['books', 'authors', 'categories', 'publishers', 'reviews']) {
    const r = await rest(t);
    const ok = r.status === 200 && Array.isArray(r.body);
    check(`anon can read ${t} (catalog)`, ok, `HTTP ${r.status}, rows=${Array.isArray(r.body) ? r.body.length : 'n/a'}`);
  }

  // 3. anon must NOT call admin RPCs
  const rpcs = [
    ['delete_book', { p_book_id: 'b1' }],
    ['delete_author', { p_author_id: 'au1' }],
    ['save_author', { p_author_id: '', p_name: 'Smoke Test', p_nationality: '', p_bio: '', p_rating: 0 }],
    ['save_book', {
      p_book_id: 'smoke-test', p_title: 'Smoke Test', p_author_names: ['X'], p_isbn: 'smoke',
      p_category: 'Test', p_subcategory: '', p_publisher: 'T', p_published_year: 2024,
      p_pages: 1, p_language: 'en', p_rating: 0, p_total_copies: 0, p_available_copies: 0,
      p_tags: '', p_is_new: false, p_is_bestseller: false, p_description: '',
    }],
    // Pending-approval flow: only authenticated users may create their
    // own waiting profile row. Anon must not be able to mint one.
    ['ensure_member_row', {}],
  ];
  for (const [fn, args] of rpcs) {
    const r = await rpc(fn, args);
    // 404 = function not exposed, 401/403 = no execute permission,
    // 42501-style error = permission denied raised in-function.
    const ok = r.status === 404 || r.status === 401 || r.status === 403;
    check(`anon blocked from rpc ${fn}`, ok, `HTTP ${r.status}, body=${JSON.stringify(r.body).slice(0, 120)}`);
  }

  // 4. anon must NOT write the catalog
  const w = await fetch(`${url}/rest/v1/books`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ book_id: 'smoke-test-write', title: 'Smoke Write' }),
  });
  check('anon blocked from INSERT into books', w.status === 401 || w.status === 403 || w.status === 404, `HTTP ${w.status}`);

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  process.exit(failed.length ? 1 : 0);
})().catch((e) => {
  console.error('Fatal:', e.message);
  process.exit(1);
});
