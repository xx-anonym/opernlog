// Jeder Browser meldet eine Anfrage, die nicht durchkommt, mit anderen Worten.
// Safaris "Load failed" fehlte bis 25.12.2026: auf dem iPhone wurde deshalb
// kein gescheitertes Lesen wiederholt.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { SupabaseError, istVerbindungsfehler } from '../../src/store/supabase.js';

test('Chrome, Firefox und Safari: keine Verbindung, vorübergehend, verständlich benannt', () => {
    for (const message of ['TypeError: Failed to fetch', 'TypeError: NetworkError when attempting to fetch resource.', 'TypeError: Load failed']) {
        assert.ok(istVerbindungsfehler({ message }), message);
        const e = new SupabaseError('Gefolgte laden', { message });
        assert.ok(istVerbindungsfehler(e), 'auch im verpackten Fehler');
        assert.equal(e.transient, true, message);
        assert.equal(e.userMessage, 'Keine Verbindung zum Server.');
    }
});

test('Fehler des Servers sind kein fehlendes Netz', () => {
    for (const cause of [{ message: 'permission denied', code: '42501' }, { message: 'JWT expired', code: 'PGRST301' }, { message: 'duplicate key', code: '23505' }, null]) {
        assert.equal(istVerbindungsfehler(cause), false);
    }
    assert.equal(new SupabaseError('x', { message: 'JWT expired', code: 'PGRST301' }).transient, true, 'wiederholt wird trotzdem');
});
