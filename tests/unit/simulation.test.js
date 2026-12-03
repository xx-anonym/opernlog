// Simulation (src/simulation.js): was sich der Tab merkt, und die
// Schreibsperre in src/store/supabase.js.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { simulation, simulationMerken, simulationVergessen, simulierteSitzung, SIMULATION_NUR_LESEN } from '../../src/simulation.js';
import { mitSchreibsperre } from '../../src/store/supabase.js';

function speicher() {
    const werte = new Map();
    return {
        getItem: k => (werte.has(k) ? werte.get(k) : null),
        setItem: (k, v) => werte.set(k, String(v)),
        removeItem: k => werte.delete(k),
    };
}

test('merken, lesen, vergessen', () => {
    const s = speicher();
    assert.equal(simulation(s), null);
    simulationMerken({ id: 'abc', name: 'Anna' }, s);
    assert.deepEqual(simulation(s), { id: 'abc', name: 'Anna' });
    simulationVergessen(s);
    assert.equal(simulation(s), null);
});

test('ein kaputter oder unvollständiger Eintrag gilt nicht als Simulation', () => {
    const s = speicher();
    s.setItem('opernlog_simulation', '{kaputt');
    assert.equal(simulation(s), null);
    s.setItem('opernlog_simulation', JSON.stringify({ name: 'ohne Kennung' }));
    assert.equal(simulation(s), null);
    assert.equal(simulation(undefined), null);
});

test('die simulierte Sitzung trägt die Kennung des Nutzers, nicht die Adresse des Admins', () => {
    const echt = { access_token: 'token', user: { id: 'admin', email: 'admin@example.org', user_metadata: { username: 'Admin' } } };
    const sitzung = simulierteSitzung(echt, { id: 'anna', name: 'Anna' });
    assert.equal(sitzung.user.id, 'anna');
    assert.equal(sitzung.user.email, '');
    assert.equal(sitzung.user.user_metadata.username, 'Anna');
    assert.equal(sitzung.access_token, 'token');
    assert.equal(sitzung.simuliert, true);
    assert.equal(echt.user.id, 'admin', 'die echte Sitzung bleibt unverändert');
});

function client(protokoll) {
    const abfrage = (tabelle) => {
        const b = {};
        for (const m of ['select', 'eq', 'insert', 'upsert', 'update', 'delete']) {
            b[m] = (...args) => { protokoll.push([tabelle, m, ...args]); return b; };
        }
        return b;
    };
    return {
        auth: { getSession: () => 'sitzung' },
        from: abfrage,
        rpc: (name) => { protokoll.push(['rpc', name]); return Promise.resolve({ data: 1, error: null }); },
        storage: {
            from: () => ({
                upload: () => protokoll.push(['upload']),
                remove: () => protokoll.push(['remove']),
                createSignedUrls: () => { protokoll.push(['signiert']); return 'adressen'; },
            }),
        },
        functions: { invoke: () => protokoll.push(['invoke']) },
    };
}

test('Schreibsperre: lesen geht, schreiben wirft mit klarer Meldung', () => {
    const protokoll = [];
    const sb = mitSchreibsperre(client(protokoll));
    sb.from('visits').select('*').eq('user_id', 'anna');
    assert.deepEqual(protokoll, [['visits', 'select', '*'], ['visits', 'eq', 'user_id', 'anna']]);
    for (const m of ['insert', 'upsert', 'update', 'delete']) {
        assert.throws(() => sb.from('visits')[m]({}), (e) => e.code === 'SIMULATION' && e.userMessage === SIMULATION_NUR_LESEN, m);
    }
    assert.equal(protokoll.length, 2, 'nichts Schreibendes kam beim Client an');
    assert.equal(sb.auth.getSession(), 'sitzung');
});

test('Schreibsperre: das Fehlerprotokoll darf weiter schreiben', () => {
    const protokoll = [];
    mitSchreibsperre(client(protokoll)).from('fehlerprotokoll').insert({ meldung: 'x' });
    assert.deepEqual(protokoll, [['fehlerprotokoll', 'insert', { meldung: 'x' }]]);
});

test('Schreibsperre: nur lesende Funktionen, keine Dateien, keine Edge Functions', async () => {
    const protokoll = [];
    const sb = mitSchreibsperre(client(protokoll));
    assert.deepEqual(await sb.rpc('andenken_kontingent'), { data: 1, error: null });
    for (const name of ['send_friend_request', 'accept_invite', 'konto_loeschen', 'push_abo_speichern', 'simulation_beginnen']) {
        assert.throws(() => sb.rpc(name), (e) => e.code === 'SIMULATION', name);
    }
    assert.equal(sb.storage.from('andenken').createSignedUrls(['a']), 'adressen');
    assert.throws(() => sb.storage.from('andenken').upload('a'), (e) => e.code === 'SIMULATION');
    assert.throws(() => sb.storage.from('andenken').remove(['a']), (e) => e.code === 'SIMULATION');
    assert.throws(() => sb.functions.invoke('umzug'), (e) => e.code === 'SIMULATION');
    assert.deepEqual(protokoll, [['rpc', 'andenken_kontingent'], ['signiert']]);
});
