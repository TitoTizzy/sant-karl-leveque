// Tests des notifications push : destinataires, contenu, envoi, nettoyage, anti-rafale.
import test from 'node:test';
import assert from 'node:assert/strict';
import { allowedRecipients, pushPayload, sendPush, allowedTopics } from '../api/_lib/push.js';

const profiles = [
  { id: 'sa', role: 'superadmin', permissions: null, is_active: true },
  { id: 'admin-users', role: 'staff', permissions: ['gerer_utilisateurs'], is_active: true },
  { id: 'redac', role: 'staff', permissions: ['gerer_actualites'], is_active: true },
  { id: 'suspendu', role: 'superadmin', permissions: null, is_active: false },
];

test('destinataires : permissions, comptes suspendus, auteur exclu', () => {
  assert.deepEqual(allowedRecipients(profiles, { topic: 'securite' }), ['sa', 'admin-users']);
  assert.deepEqual(allowedRecipients(profiles, { topic: 'contenus', permission: 'gerer_actualites', excludeUserId: 'redac' }), ['sa']);
  assert.deepEqual(allowedRecipients(profiles, { topic: 'maintenance', excludeUserId: 'sa' }), []);
});

test('catégories proposées selon les permissions', () => {
  assert.deepEqual(allowedTopics({ isSuperAdmin: true, permissions: [] }), ['securite', 'incidents', 'contenus', 'maintenance']);
  assert.deepEqual(allowedTopics({ isSuperAdmin: false, permissions: ['gerer_actualites'] }), ['contenus']);
  assert.deepEqual(allowedTopics({ isSuperAdmin: false, permissions: ['gerer_galerie'] }), []);
});

test('contenu : bornes de longueur et lien vers le back office', () => {
  const p = JSON.parse(pushPayload({ topic: 'incidents', title: 'x'.repeat(200), body: ' a \n b '.repeat(100), link: 'parametres' }, 'https://exemple.org/'));
  assert.equal(p.title.length, 80);
  assert.ok(p.body.length <= 180 && !p.body.includes('\n'));
  assert.equal(p.url, 'https://exemple.org/admin/#parametres');
  assert.equal(p.tag, 'incidents');
});

function fakeSupabase({ subs, rateLimitAllows = true }) {
  const log = { deleted: [], updated: [], rpc: 0 };
  const supabase = {
    rpc: async () => { log.rpc += 1; return { data: rateLimitAllows, error: null }; },
    from(table) {
      const q = { table, op: 'select' };
      const chain = {
        select() { return chain; },
        eq() { return chain; },
        in(_c, ids) { q.ids = ids; return chain; },
        delete() { q.op = 'delete'; return chain; },
        update() { q.op = 'update'; return chain; },
        insert: async () => ({ error: null }),
        maybeSingle: async () => ({ data: { public_key: 'BPUB', private_key: 'PRIV' }, error: null }),
        then(resolve) {
          if (q.op === 'delete') { log.deleted.push(...q.ids); return resolve({ error: null }); }
          if (q.op === 'update') { log.updated.push(...q.ids); return resolve({ error: null }); }
          if (table === 'profiles') return resolve({ data: profiles, error: null });
          return resolve({ data: subs.filter((s) => q.ids.includes(s.profile_id)), error: null });
        },
      };
      return chain;
    },
  };
  return { supabase, log };
}

test('envoi : catégories respectées, abonnements expirés supprimés', async () => {
  const subs = [
    { id: 1, profile_id: 'sa', endpoint: 'https://push/1', p256dh: 'k', auth: 'a', categories: ['securite'] },
    { id: 2, profile_id: 'sa', endpoint: 'https://push/2', p256dh: 'k', auth: 'a', categories: ['contenus'] },
    { id: 3, profile_id: 'admin-users', endpoint: 'https://push/3', p256dh: 'k', auth: 'a', categories: ['securite'] },
    { id: 4, profile_id: 'redac', endpoint: 'https://push/4', p256dh: 'k', auth: 'a', categories: ['securite'] },
  ];
  const { supabase, log } = fakeSupabase({ subs });
  const sent = [];
  const send = async (sub, payload, options) => {
    sent.push(sub.endpoint);
    assert.equal(options.urgency, 'high');
    if (sub.endpoint === 'https://push/3') throw Object.assign(new Error('gone'), { statusCode: 410 });
  };
  const reached = await sendPush({ topic: 'securite', title: 'Accès', body: 'test' }, { supabase, send });
  assert.deepEqual(sent.sort(), ['https://push/1', 'https://push/3']);
  assert.equal(reached, 1);
  assert.deepEqual(log.deleted, [3]);
  assert.deepEqual(log.updated, [1]);
});

test('anti-rafale : pas de deuxième envoi dans la période', async () => {
  const { supabase, log } = fakeSupabase({ subs: [], rateLimitAllows: false });
  const reached = await sendPush({ topic: 'securite', throttle: 'securite_refus', title: 'Refus' }, { supabase, send: async () => assert.fail('aucun envoi attendu') });
  assert.equal(reached, 0);
  assert.equal(log.rpc, 1);
});

test('une erreur n’interrompt jamais l’action principale', async () => {
  const supabase = { from() { throw new Error('base indisponible'); } };
  const orig = console.error; console.error = () => {};
  try { assert.equal(await sendPush({ topic: 'incidents', title: 'x' }, { supabase, send: async () => {} }), 0); }
  finally { console.error = orig; }
});
