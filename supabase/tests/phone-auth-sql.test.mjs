// SQL tests for the phone sign-in migrations, run in an in-process Postgres (PGlite) because they need
// no Docker. Not part of `npm test` and adds no dependency:
//
//   mkdir /tmp/pg && cd /tmp/pg && npm init -y && npm i @electric-sql/pglite
//   NODE_PATH=/tmp/pg/node_modules node supabase/tests/phone-auth-sql.test.mjs
//
// It stubs only what Supabase itself provides (roles, auth.users, auth.uid, public.admins, a minimal
// public.feedback) and then runs the REAL migration files. What it cannot cover: pg_cron, the real
// feedback table's other constraints, grants made by earlier migrations. Re-run against `supabase start`
// (or staging) before relying on it. Exit code 1 on any failed check.

import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { PGlite } = require('@electric-sql/pglite');
const here = dirname(fileURLToPath(import.meta.url));
const migration = (name) => readFileSync(join(here, '..', 'migrations', name), 'utf8');

const db = new PGlite();
process.on('unhandledRejection', (e) => {
  console.error('SETUP FAILED:', e?.message ?? e);
  process.exit(1);
});
const A = '11111111-1111-4111-8111-111111111111'; // plain user
const B = '22222222-2222-4222-8222-222222222222'; // another plain user
const ADMIN = '33333333-3333-4333-8333-333333333333'; // confirmed admin email
const FAKE = '44444444-4444-4444-8444-444444444444'; // admin email, NOT confirmed

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, phone text, email_confirmed_at timestamptz, phone_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table public.admins (email text primary key check (email = lower(email)));
  create table public.feedback (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
    contact_ok boolean not null default false, contact_phone text);
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant select on auth.users to authenticated;
  grant select on public.admins to authenticated;
  insert into public.admins values ('boss@onstar.test');
  insert into auth.users values
    ('${A}', null, '919876543210', null, now()),
    ('${B}', null, '919000000002', null, now()),
    ('${ADMIN}', 'Boss@OnStar.test', null, now(), null),
    ('${FAKE}', 'boss@onstar.test', null, null, null);
`);
// is_admin() is created by an earlier migration in real life; the log's policy needs it first.
await db.exec(`create function public.is_admin() returns boolean language sql as $$ select false $$;`);
await db.exec(migration('20261209000000_sms_delivery_log.sql').replace(/^begin;|commit;$/gm, ''));
await db.exec(migration('20261209000100_phone_auth_security.sql').replace(/^begin;|commit;$/gm, ''));

let passed = 0;
const check = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  } catch (error) {
    console.error(`FAIL  ${name}\n      ${error.message}`);
    process.exitCode = 1;
  }
};
const as = async (role, sub, sql, params) => {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${sub ?? ''}', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
};
const reserve = (hash, limits = [2, 5, 100]) =>
  as('service_role', null, `select public.reserve_sms_send($1, $2, '+91 •••••••210', '+91', $3, $4, $5) as r`, [A, hash, ...limits]).then((x) => x.rows[0].r);

console.log('limits');
await check('allows up to the hourly limit then blocks, and blocked tries do not count', async () => {
  assert.equal((await reserve('h1')).allowed, true);
  assert.equal((await reserve('h1')).allowed, true);
  const third = await reserve('h1');
  assert.deepEqual([third.allowed, third.reason], [false, 'number_hour']);
  assert.equal((await reserve('h1')).reason, 'number_hour'); // still the same reason: blocked rows were not counted
  assert.equal((await reserve('h-other')).allowed, true); // another number is unaffected
});
await check('daily per-number limit', async () => {
  for (let i = 0; i < 3; i += 1) await reserve('d1', [99, 3, 100]);
  assert.equal((await reserve('d1', [99, 3, 100])).reason, 'number_day');
});
await check('hourly window is one hour: older rows stop counting', async () => {
  await db.exec(`update public.sms_delivery_log set created_at = now() - interval '2 hours' where phone_hash = 'h1'`);
  assert.equal((await reserve('h1')).allowed, true);
});
await check('global daily cap stops everyone (the spend kill switch)', async () => {
  const used = (await db.query(`select count(*)::int n from public.sms_delivery_log where status <> 'blocked' and created_at > now() - interval '1 day'`)).rows[0].n;
  const hit = await reserve('g-new', [99, 99, used]);
  assert.deepEqual([hit.allowed, hit.reason], [false, 'global_day']);
});
await check('finish records the outcome once, and only for a reserved row', async () => {
  const { id } = await reserve('f1');
  await as('service_role', null, `select public.finish_sms_send($1, 'sent', 'req-1', null)`, [id]);
  await as('service_role', null, `select public.finish_sms_send($1, 'failed', null, 'late')`, [id]);
  const row = (await db.query(`select status, provider_message_id from public.sms_delivery_log where id = $1`, [id])).rows[0];
  assert.deepEqual(row, { status: 'sent', provider_message_id: 'req-1' });
});
await check('a long provider error is cut to 200 characters', async () => {
  const { id } = await reserve('f2');
  await as('service_role', null, `select public.finish_sms_send($1, 'failed', null, $2)`, [id, 'x'.repeat(500)]);
  assert.equal((await db.query(`select char_length(error) n from public.sms_delivery_log where id = $1`, [id])).rows[0].n, 200);
});

console.log('access');
await check('a signed-in non-admin sees no log rows', async () => {
  assert.equal((await as('authenticated', A, `select count(*)::int n from public.sms_delivery_log`)).rows[0].n, 0);
});
await check('anon cannot read the log at all', async () => {
  await assert.rejects(as('anon', null, `select 1 from public.sms_delivery_log`), /permission denied/);
});
await check('the app cannot call the limit functions or write the log', async () => {
  await assert.rejects(as('authenticated', A, `select public.reserve_sms_send($1,'x','m','+91',1,1,1)`, [A]), /permission denied/);
  await assert.rejects(as('authenticated', A, `insert into public.sms_delivery_log (phone_hash, phone_masked, country_code) values ('a','b','+91')`), /permission denied/);
  await assert.rejects(as('authenticated', A, `delete from public.sms_delivery_log`), /permission denied/);
});
await check('a confirmed admin reads the log; the log has no column for a code', async () => {
  assert.ok((await as('authenticated', ADMIN, `select count(*)::int n from public.sms_delivery_log`)).rows[0].n > 0);
  const columns = (await db.query(`select column_name from information_schema.columns where table_name = 'sms_delivery_log'`)).rows.map((r) => r.column_name);
  assert.ok(!columns.some((c) => /otp|token/.test(c) || c === 'code'), columns.join(','));
});
await check('an admin address that is NOT confirmed does not make an admin (is_admin hardening)', async () => {
  assert.equal((await as('authenticated', FAKE, `select public.is_admin() as v`)).rows[0].v, false);
  assert.equal((await as('authenticated', ADMIN, `select public.is_admin() as v`)).rows[0].v, true);
  assert.equal((await as('authenticated', A, `select public.is_admin() as v`)).rows[0].v, false);
  assert.equal((await as('authenticated', FAKE, `select count(*)::int n from public.sms_delivery_log`)).rows[0].n, 0);
});
await check('anon cannot call is_admin()', async () => {
  await assert.rejects(as('anon', null, `select public.is_admin()`), /permission denied/);
});

console.log('feedback contact_phone');
const feedback = async (user, ok, sent = null) =>
  (await db.query(`insert into public.feedback (user_id, contact_ok, contact_phone) values ($1, $2, $3) returning contact_phone`, [user, ok, sent])).rows[0].contact_phone;
await check('filled from the confirmed number when the user agreed', async () => assert.equal(await feedback(A, true), '+919876543210'));
await check('empty when the user did not agree', async () => assert.equal(await feedback(A, false), null));
await check('a number the client sends is ignored', async () => {
  assert.equal(await feedback(B, true, '+911111111111'), '+919000000002');
  assert.equal(await feedback(B, false, '+911111111111'), null);
});
await check('empty when the account has no confirmed number', async () => {
  assert.equal(await feedback(ADMIN, true), null);
  await db.exec(`update auth.users set phone_confirmed_at = null where id = '${B}'`);
  assert.equal(await feedback(B, true), null);
});

console.log('retention and deletion');
await check('purge removes rows older than 30 days only', async () => {
  await db.exec(`insert into public.sms_delivery_log (phone_hash, phone_masked, country_code, created_at) values ('old','m','+91', now() - interval '31 days'), ('new','m','+91', now() - interval '29 days')`);
  // cron runs it as the owner; the app and service_role have no EXECUTE on it
  await assert.rejects(as('service_role', null, `select public.purge_sms_delivery_log()`), /permission denied/);
  const removed = (await db.query(`select public.purge_sms_delivery_log() as n`)).rows[0].n;
  assert.ok(removed >= 1);
  assert.equal((await db.query(`select count(*)::int n from public.sms_delivery_log where phone_hash = 'old'`)).rows[0].n, 0);
  assert.equal((await db.query(`select count(*)::int n from public.sms_delivery_log where phone_hash = 'new'`)).rows[0].n, 1);
});
await check('deleting the account deletes its log rows and nothing else', async () => {
  const before = (await db.query(`select count(*)::int n from public.sms_delivery_log where user_id is distinct from '${A}'`)).rows[0].n;
  await db.exec(`delete from auth.users where id = '${A}'`);
  assert.equal((await db.query(`select count(*)::int n from public.sms_delivery_log where user_id = '${A}'`)).rows[0].n, 0);
  assert.equal((await db.query(`select count(*)::int n from public.sms_delivery_log`)).rows[0].n, before);
});

console.log(`${passed} checks passed${process.exitCode ? ' (some FAILED)' : ''}`);
