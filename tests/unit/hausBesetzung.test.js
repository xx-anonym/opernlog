// Besetzung je Vorstellung aus den Seiten der Häuser (Beta): das Werkzeug
// (tests/werkzeug/besetzung-lesen.mjs), die Datei im Repo und der Weg in den
// Vorschlag beim Loggen (src/data/hausBesetzung.js).

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { hausAbend, ladeHausBesetzung, HAEUSER_MIT_BESETZUNG } from '../../src/data/hausBesetzung.js';
import { leipzigAbend, leipzigAbende, sammelwerk, karlsruheTeile, werkVerzeichnis, zusammenfuehren, titelSchluessel, semperAbende, komischeTermine, komischeBesetzung, komischeAbende, staatsoperAbende, deutscheAbende, frankfurtTermine, frankfurtAbend, hamburgKalender, hamburgRollen, hamburgAbend, mainzAbende, wienMonate, wienKalender, wienAbend, zuerichAbende, koelnAbende, nachnameAnfang, ohnePlatzhalter, abendeOhnePlatzhalter, stuttgartTermine, stuttgartBesetzung, hannoverAbende, wiesbadenTermine, wiesbadenBesetzung, mannheimTermine, mannheimBesetzung, volksoperSeite, volksoperAbend, karlsruheAbende, karlsruheEnsemble, weimarAbende, halleAbende, braunschweigTermine, braunschweigAbend, essenTermine, essenBesetzung, badenBadenAbend, genfDaten, genfAbende, echterName, grazDaten, grazAbende, innsbruckTermine, innsbruckAbend, bielefeldAbende, rolleGross, bernStuecke, bernSeite, bernAbend, krefeldStuecke, krefeldWerk, krefeldSeite, krefeldTagesbesetzung, gaertnerplatzTermine, gaertnerplatzAbend, bonnAbend, luebeckAbende, chemnitzDaten, chemnitzAbende, rheinTermine, rheinBesetzung, dortmundAbende, wuppertalAbend, wuppertalTermin, linzAbend, darmstadtAbende, nuernbergZiele, nuernbergAbend, nuernbergLesen, robotsRegel, bayerischerTermin, bayerischeTermine, bayerischerAbend, LESER, mitwirkende, serienAbende, serienLeser, ulmProduktion, flensburgProduktion, harzProduktion, hagenProduktion, heidelbergProduktion, coburgProduktion, tagesLeser, vorstellungsLinks, koblenzProduktion, aachenProduktion, trierProduktion, luzernProduktion, stGallenProduktion, stGallenAbende, stGallenTag, meiningenProduktion } from '../werkzeug/besetzung-lesen.mjs';
import { operas } from '../../src/data/operas.js';

const person = (first_name, last_name) => ({ first_name, last_name });
const EREIGNIS = {
    title: 'Eugen Onegin', writer: 'Peter I. Tschaikowski', start: '2026-11-28T19:00:00+01:00',
    productionteam_objs: [
        { role_obj: { name: 'Musikalische Leitung' }, persons_objs: [person('Ivan', 'Repušić')] },
        { role_obj: { name: 'Inszenierung' }, persons_objs: [person('Vasily', 'Barkhatov')] },
        { role_obj: { name: 'Bühne' }, persons_objs: [person('Zinovy', 'Margolin')] },
    ],
    cast_objs: [
        { role_obj: { name: 'Tatjana' }, persons_objs: [person('Olesya', 'Golovneva')] },
        // Chor und Orchester stehen ohne Vornamen da – keine Einzelperson.
        { role_obj: { name: 'Chor' }, persons_objs: [{ first_name: null, last_name: 'Chor der Oper Leipzig' }] },
    ],
};

test('eine Vorstellung der Oper Leipzig: Werk, Datum, Zeit, Dirigat, Regie, Einzelpersonen der Besetzung', () => {
    const v = werkVerzeichnis();
    assert.deepEqual(leipzigAbend(EREIGNIS, v), {
        schluessel: 'eugen-onegin|2026-11-28',
        abend: { zeit: '19:00', dirigent: 'Ivan Repušić', regie: 'Vasily Barkhatov', besetzung: [{ rolle: 'Tatjana', name: 'Olesya Golovneva' }] },
    });
    // Unbekannter Titel oder fremder Komponist: nichts.
    assert.equal(leipzigAbend({ ...EREIGNIS, title: 'Kostprobe' }, v), null);
    assert.equal(leipzigAbend({ ...EREIGNIS, title: 'Carmen', writer: 'Ballett von Mats Ek' }, v), null);
    assert.equal(titelSchluessel('Così fan tutte'), 'cosi fan tutte');
});

test('Oper Leipzig: Il trittico wird zu drei Werken mit eigener Besetzung und dem ganzen Abend', () => {
    const v = werkVerzeichnis();
    const rolle = (name, vor, nach) => ({ role_obj: { name }, persons_objs: [person(vor, nach)] });
    const e = {
        title: 'Il trittico', writer: 'Giacomo Puccini', start: '2027-04-17T19:00:00+02:00',
        productionteam_objs: [
            { role_obj: { name: 'Musikalische Leitung' }, persons_objs: [person('Ivan', 'Repušić')] },
            { role_obj: { name: 'Regie' }, persons_objs: [person('Vincent', 'Boussard')] },
        ],
        cast_objs: [rolle('Michele', 'Lucio', 'Gallo'), rolle('Suor Angelica', 'Elbenita', 'Kajtazi'), rolle('Lauretta', 'Samantha', 'Gaul')],
        production_parts: [
            { title: 'Il tabarro', productionteam_objs: [{ role_obj: { name: 'Musikalische Leitung' }, persons_objs: [person('Ivan', 'Repušić')] }], cast_objs: [rolle('Michele', 'Lucio', 'Gallo')] },
            { title: 'Suor Angelica', cast_objs: [rolle('Suor Angelica', 'Elbenita', 'Kajtazi')] },
            { title: 'Gianni Schicchi', cast_objs: [rolle('Lauretta', 'Samantha', 'Gaul')] },
        ],
    };
    const team = { zeit: '19:00', dirigent: 'Ivan Repušić', regie: 'Vincent Boussard' };
    assert.deepEqual(leipzigAbende(e, v), [
        { schluessel: 'il-tabarro|2027-04-17', abend: { ...team, besetzung: [{ rolle: 'Michele', name: 'Lucio Gallo' }] } },
        { schluessel: 'suor-angelica|2027-04-17', abend: { ...team, besetzung: [{ rolle: 'Suor Angelica', name: 'Elbenita Kajtazi' }] } },
        { schluessel: 'gianni-schicchi|2027-04-17', abend: { ...team, besetzung: [{ rolle: 'Lauretta', name: 'Samantha Gaul' }] } },
        { schluessel: 'il-trittico|2027-04-17', abend: { ...team, besetzung: [
            { rolle: 'Michele', name: 'Lucio Gallo' }, { rolle: 'Suor Angelica', name: 'Elbenita Kajtazi' }, { rolle: 'Lauretta', name: 'Samantha Gaul' }] } },
    ]);
    // Ein gewöhnlicher Abend bleibt ein Eintrag.
    assert.deepEqual(leipzigAbende(EREIGNIS, v), [leipzigAbend(EREIGNIS, v)]);
    assert.equal(sammelwerk(['il-tabarro', 'gianni-schicchi']), 'il-trittico');
    assert.equal(sammelwerk(['cavalleria-rusticana', 'pagliacci']), null);
});

test('Gelesenes bleibt stehen, bis es älter als 400 Tage ist – geloggt wird hinterher', () => {
    const alt = { 'tosca|2025-09-01': { zeit: '19:00' }, 'tosca|2026-10-01': { zeit: '19:00' } };
    const neu = { 'tosca|2026-12-01': { zeit: '18:00' }, 'tosca|2026-10-01': { zeit: '19:30' } };
    assert.deepEqual(Object.keys(zusammenfuehren(alt, neu, '2026-11-23')), ['tosca|2026-10-01', 'tosca|2026-12-01']);
    assert.equal(zusammenfuehren(alt, neu, '2026-11-23')['tosca|2026-10-01'].zeit, '19:30');
});

test('der Abend in der Form eines Besuchs, für mitwirkendeVorschlag', () => {
    const daten = { abende: { 'eugen-onegin|2026-11-28': { dirigent: 'Ivan Repušić', regie: '', besetzung: [{ rolle: 'Tatjana', name: 'Olesya Golovneva' }, { rolle: '', name: 'Ohne Rolle' }] } } };
    assert.deepEqual(hausAbend(daten, 'eugen-onegin', '2026-11-28'), {
        conductor: 'Ivan Repušić', director: '', castList: 'Olesya Golovneva (Tatjana)\nOhne Rolle',
    });
    assert.equal(hausAbend(daten, 'eugen-onegin', '2026-11-29'), null);
    assert.equal(hausAbend(null, 'eugen-onegin', '2026-11-28'), null);
});

test('nur Häuser mit Datei werden gefragt; ohne Netz kommt null und beim nächsten Mal ein neuer Versuch', async () => {
    let n = 0;
    assert.equal(await ladeHausBesetzung('haus-ohne-besetzung', { abruf: async () => { n++; } }), null);
    assert.equal(n, 0);
    assert.equal(await ladeHausBesetzung('oper-leipzig', { abruf: async () => { n++; throw new Error('offline'); } }), null);
    const d = await ladeHausBesetzung('oper-leipzig', { abruf: async () => { n++; return { ok: true, json: async () => ({ abende: {} }) }; } });
    assert.deepEqual(d, { abende: {} });
    assert.equal(n, 2);
});

test('die Datei im Repo passt: jedes Haus hat eine, jeder Abend gehört zu einem Werk, mit gültigem Datum', () => {
    // Werke aus dem Repo und aus der Datenbank (die haben einen Werktext).
    const ids = new Set([...operas.map(o => o.id), ...fs.readdirSync(new URL('../../daten/werke/', import.meta.url)).map(f => f.replace(/\.json$/, ''))]);
    for (const haus of HAEUSER_MIT_BESETZUNG) {
        const d = JSON.parse(fs.readFileSync(new URL(`../../daten/besetzung/${haus}.json`, import.meta.url), 'utf8'));
        assert.equal(d.haus, haus);
        assert.ok(Object.keys(d.abende).length > 0);
        for (const [s, a] of Object.entries(d.abende)) {
            const [werk, datum] = s.split('|');
            assert.ok(ids.has(werk), `${haus}: ${werk}`);
            assert.match(datum, /^\d{4}-\d{2}-\d{2}$/);
            assert.ok(a.dirigent || a.regie || a.besetzung?.length, s);
            for (const p of a.besetzung || []) assert.ok(p.name && !/[<>]/.test(p.name + p.rolle), s);
        }
    }
});

// Ein Termin, wie er auf einer Stückseite der Semperoper steht (gekürzt).
const SEMPER = `<div class="accordion-item ni-event-item pt-3 pb-3 ni-past-event"><time class="sr-only" datetime="2026-09-02T19:00:00">2. September 2026, 19&nbsp;Uhr</time>
<div class="ni-cast-section ni-cast-it"><ul><li><span class="ni-cast-item-label ni-genre-color"> Musikalische Leitung&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Lorenzo Passerini</a></span></li>
<li><span class="ni-cast-item-label ni-genre-color"> Inszenierung&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Nadja Loschky</a></span></li>
<li><span class="ni-cast-item-label ni-genre-color"> Dramaturgie&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Yvonne Gebauer</a></span><span class="ni-person-name">, </span><span class="person_link ni-cast-item-link"><a href="#">Benedikt Stampfli</a></span></li></ul>
<div class="ni-cast-additional"><div><span class="ni-cast-item-link"> Sächsische Staatskapelle Dresden </span></div></div></div>
<div class="ni-cast-section ni-cast-stars"><ul><li><span class="ni-cast-item-label ni-genre-color"> Don José&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Matthew Polenzani</a></span></li>
<li><span class="ni-cast-item-label ni-genre-color"> Micaëla&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Marjukka Tepponen</a></span></li></ul></div></div>
<div class="accordion-item ni-event-item pt-3 pb-3"><time datetime="2026-09-19T18:00:00">19. September</time>
<div class="ni-cast-section ni-cast-stars"><ul><li><span class="ni-cast-item-label ni-genre-color"> Don José&nbsp;</span><span class="ni-cast-item-link">Tomislav Mu&#382;ek</span></li></ul></div></div>`;

test('Semperoper: je Termin Datum, Zeit, Dirigat, Regie und Besetzung; Orchester und Dramaturgie nicht', () => {
    assert.deepEqual(semperAbende(SEMPER), [
        { datum: '2026-09-02', abend: { zeit: '19:00', dirigent: 'Lorenzo Passerini', regie: 'Nadja Loschky',
            besetzung: [{ rolle: 'Don José', name: 'Matthew Polenzani' }, { rolle: 'Micaëla', name: 'Marjukka Tepponen' }] } },
        // Ohne Leitungsteam, Name ohne Link, Zeichen als Entität.
        { datum: '2026-09-19', abend: { zeit: '18:00', besetzung: [{ rolle: 'Don José', name: 'Tomislav Mužek' }] } },
    ]);
    assert.deepEqual(semperAbende('<html>keine Termine</html>'), []);
});

// Ein Doppelabend: eine Seite, je Werk eine Zwischenüberschrift mit eigener Liste.
const SEMPER_DOPPEL = `<div class="accordion-item ni-event-item pt-3 pb-3"><time datetime="2027-01-20T19:00:00">20. Januar</time>
<div class="ni-cast-section ni-cast-it"><ul><li><span class="ni-cast-item-label ni-genre-color"> Musikalische Leitung&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Paolo Arrivabeni</a></span></li>
<li><span class="ni-cast-item-label ni-genre-color"> Inszenierung &amp; Bühnenbild&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Philipp Stölzl</a></span></li></ul></div>
<div class="ni-cast-section ni-cast-stars"><h5 class="so_subtitle">Cavalleria rusticana</h5><ul><li><span class="ni-cast-item-label ni-genre-color"> Santuzza&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Irene Roberts</a></span></li></ul>
<h5 class="so_subtitle">Pagliacci</h5><ul><li><span class="ni-cast-item-label ni-genre-color"> Canio&nbsp;</span><span class="person_link ni-cast-item-link"><a href="#">Riccardo Massi</a></span></li></ul></div></div>`;

test('Semperoper: ein Doppelabend gibt jedem Werk seine eigene Liste, Dirigat und Regie beiden', () => {
    const team = { zeit: '19:00', dirigent: 'Paolo Arrivabeni', regie: 'Philipp Stölzl' };
    assert.deepEqual(semperAbende(SEMPER_DOPPEL, ['cavalleria-rusticana', 'pagliacci']), [
        { datum: '2027-01-20', werk: 'cavalleria-rusticana', abend: { ...team, besetzung: [{ rolle: 'Santuzza', name: 'Irene Roberts' }] } },
        { datum: '2027-01-20', werk: 'pagliacci', abend: { ...team, besetzung: [{ rolle: 'Canio', name: 'Riccardo Massi' }] } },
    ]);
    // Nur ein Werk auf der Seite: alle Listen zusammen, wie bisher ohne werk.
    assert.deepEqual(semperAbende(SEMPER_DOPPEL).map(a => a.abend.besetzung.map(b => b.rolle)), [['Santuzza', 'Canio']]);
});

test('Bayerische Staatsoper: Terminadressen und die drei Besetzungslisten ergeben einen Abend', () => {
    const start = 'https://www.staatsoper.de/stuecke/die-zauberfloete';
    assert.deepEqual(bayerischerTermin(`${start}/2026-12-03-1900-16154`), {
        url: `${start}/2026-12-03-1900-16154`, produktion: start, datum: '2026-12-03', zeit: '19:00',
    });
    assert.equal(bayerischerTermin(start), null);
    assert.deepEqual(bayerischeTermine([
        { href: 'https://www.staatsoper.de/stuecke/die-zauberfloete/2026-12-06-1700-16156' },
        { href: 'https://www.staatsoper.de/stuecke/la-traviata/2026-12-05-1900-16157' },
    ], start).map(t => [t.datum, t.zeit]), [['2026-12-06', '17:00']]);

    const listen = [
        [{ rolle: 'Musikalische Leitung', namen: ['Michele Spotti'] }, { rolle: 'Inszenierung', namen: ['August Everding'] }, { rolle: 'Bühne', namen: ['Jürgen Rose'] }],
        [{ rolle: 'Sarastro', namen: ['Franz-Josef Selig'] }, { rolle: 'Drei Knaben', namen: ['Solist(en) Tölzer Knabenchor'] }, { rolle: 'Papageno', namen: ['Konstantin Krimmel'] }],
        [{ rolle: 'Bayerischer Staatsopernchor', namen: ['Bayerischer Staatsopernchor'] }],
    ];
    assert.deepEqual(bayerischerAbend(listen, '19:00'), {
        zeit: '19:00', dirigent: 'Michele Spotti', regie: 'August Everding',
        besetzung: [{ rolle: 'Sarastro', name: 'Franz-Josef Selig' }, { rolle: 'Papageno', name: 'Konstantin Krimmel' }],
    });
});

test('jedes Haus mit Leser steht in der App, und umgekehrt', () => {
    assert.deepEqual(Object.keys(LESER).sort(), [...HAEUSER_MIT_BESETZUNG].sort());
});

// Komische Oper Berlin: die Stückseite mit den Terminen und das HTML, das
// /callbacks/get-cast-and-crew.json je Termin liefert (gekürzt).
const KOB_SEITE = `<div class="nextperformance "> <div class="nextperformance__top"> <div class="nextperformance__dayofweek">Sa</div> <div class="nextperformance__date">28. Nov <span class="--hide-phone-only">2026</span></div> <div class="nextperformance__time">19:30</div></div>
<a href="#" class="js-marker-get-cast-and-crew" data-performance-id="1390" data-baselink="/spielplan/a-z/madama-butterfly/1390/">Besetzung</a></div>
<div class="nextperformance "> <div class="nextperformance__date">3. Dez <span>2026</span></div> <div class="nextperformance__time">19:00</div>
<a href="#" data-performance-id="1391" data-baselink="/spielplan/a-z/madama-butterfly/1390/">Besetzung</a></div>`;
const kobCast = (tante) => `<div class="castcrew"><div class="castcrew__col castcrew__col--crew">
<div class="castcrew__item"> <div class="castcrew__role">Musikalische Leitung</div> <div class="castcrew__names"><a href="#" class="ci-26-0">Yi-Chen Lin</a></div> </div>
<div class="castcrew__item"> <div class="castcrew__role">Inszenierung</div> <div class="castcrew__names"><a href="#" class="ci-27-0">Andrea Breth</a></div> </div></div>
<div class="castcrew__col castcrew__col--cast">
<div class="castcrew__item"> <div class="castcrew__role">Pinkerton</div> <div class="castcrew__names"><a href="#" class="ci-30-0">Mihails Culpa&shy;jevs</a></div> </div>
<div class="castcrew__item"> <div class="castcrew__role">Tante</div> <div class="castcrew__names">${tante}</div> </div>
<div class="castcrew__item"> <div class="castcrew__role">Darsteller</div> <div class="castcrew__names"><a class="ci-49-0">Aya Yasuda</a>/<a class="ci-49-1">Jun Azuma</a></div> </div>
<div class="castcrew__item"> <div class="castcrew__role">Chor</div> <div class="castcrew__names"><a class="ci-50-0">Chorsolisten der Komischen Oper Berlin</a></div> </div></div></div>`;

test('Komische Oper: Termine der Stückseite, Besetzung je Termin, offene Rollen bleiben weg', () => {
    assert.deepEqual(komischeTermine(KOB_SEITE), [
        { datum: '2026-11-28', zeit: '19:30', id: '1390', baselink: '/spielplan/a-z/madama-butterfly/1390/' },
        { datum: '2026-12-03', zeit: '19:00', id: '1391', baselink: '/spielplan/a-z/madama-butterfly/1390/' },
    ]);
    const fest = komischeBesetzung(kobCast('<span class="ci-47-0">Sabine Hill</span>'));
    assert.deepEqual(fest.team.map(z => z.rolle), ['Musikalische Leitung', 'Inszenierung']);
    assert.deepEqual(fest.rollen.find(z => z.rolle === 'Pinkerton').namen, ['Mihails Culpajevs']);
    const offen = komischeBesetzung(kobCast('<span class="ci-47-0">Paula Rummel</span>/<span class="ci-47-1">Sabine Hill</span>'));
    const abende = komischeAbende([
        { datum: '2026-11-28', zeit: '19:30', ...fest },
        { datum: '2026-12-03', zeit: '19:00', ...offen },
    ]);
    const rollen = (i) => abende[i].abend.besetzung.map(b => `${b.rolle}: ${b.name}`);
    assert.deepEqual(rollen(0), ['Pinkerton: Mihails Culpajevs', 'Tante: Sabine Hill', 'Darsteller: Aya Yasuda', 'Darsteller: Jun Azuma']);
    // Am 3.12. steht die Tante noch nicht fest; die Darsteller sind immer mehrere.
    assert.deepEqual(rollen(1), ['Pinkerton: Mihails Culpajevs', 'Darsteller: Aya Yasuda', 'Darsteller: Jun Azuma']);
    assert.equal(abende[0].abend.dirigent, 'Yi-Chen Lin');
    assert.equal(abende[0].abend.regie, 'Andrea Breth');
});

// Staatsoper Berlin: ein Termin einer Stückseite (gekürzt).
const STAATSOPER = `<div class="tabs__panel js-tabs-panel flow u-mt--double" id="153939"> <div> <time itemprop="startDate"> Freitag, 28. Mai 2027 <br/>19.00 Uhr </time></div>
<div class="besetzung flow" id="besetzung-153939"> <h2>Besetzung</h2> <ul class="besetzung__liste u-mt"> <!-- Leitung &amp; Technik -->
<li class="besetzung__item"> <span class="besetzung__rolle">Musikalische Leitung:</span> <div class="besetzung__beteiligte-liste"> <div class="besetzung__beteiligte-liste-item"><a href="#"><span>Philippe Jordan</span></a> </div> </div> </li>
<li class="besetzung__item"> <span class="besetzung__rolle">Inszenierung:</span> <div class="besetzung__beteiligte-liste"> <div class="besetzung__beteiligte-liste-item"><a href="#"><span>Vasily Barkhatov</span></a> </div> </div> </li>
<li class="besetzung__item"> <span class="besetzung__rolle">Bühne:</span> <div class="besetzung__beteiligte-liste"> <div class="besetzung__beteiligte-liste-item"><a href="#"><span>Christian Schmidt</span></a> </div> </div> </li>
<!-- Künstler --> <li class="besetzung__item u-mt"> <span class="besetzung__rolle">Donna Leonora di Vargas:</span> <div class="besetzung__beteiligte-liste"> <div class="besetzung__beteiligte-liste-item"><a href="#"><span>Lise Davidsen</span></a> </div> </div> </li>
<li class="besetzung__item"> <span class="besetzung__rolle">Il Marchese di Calatrava, Padre Guardiano:</span> <div class="besetzung__beteiligte-liste"> <div class="besetzung__beteiligte-liste-item"><a href="#"><span>Roberto Tagliavini</span></a> </div> </div> </li>
<!-- Kollektive --> <li class="besetzung__item besetzung__item--single-column u-mt"> <ul class="besetzung__beteiligte-liste"> <li class="besetzung__beteiligte-liste-item"><a href="#"><span> Staatsopernchor</span></a>, </li> </ul> </li> </ul> </div></div>`;

test('Staatsoper Berlin: Termin mit Datum, Zeit, Leitung und Rollen; Bühnenbild und Chor nicht', () => {
    assert.deepEqual(staatsoperAbende(STAATSOPER), [{
        datum: '2027-05-28',
        abend: { zeit: '19:00', dirigent: 'Philippe Jordan', regie: 'Vasily Barkhatov', besetzung: [
            { rolle: 'Donna Leonora di Vargas', name: 'Lise Davidsen' },
            { rolle: 'Il Marchese di Calatrava, Padre Guardiano', name: 'Roberto Tagliavini' },
        ] },
    }]);
});

// Deutsche Oper Berlin: ein kommender Termin mit Datum, Leitung und Besetzung (gekürzt).
const DEUTSCHE = `<span id="furtherevent_17916341_detail" class="further-event"><div class="date_price"> <span class="date">Do  4.3.27, 19:30 </span></div></span>
<span id="staff-furtherevent_17916341" class="event-staff-span"><div class="ensemble"><div> <span class="person-role">Musikalische Leitung</span> <span class="person-names"><div class="person_wrapper"><a href="#" class="person-link">Alejo Pérez</a></div></span></div>
<div> <span class="person-role">Regie</span> <span class="person-names"><div class="person_wrapper"><a href="#" class="person-link">Ole Anders Tandberg</a></div></span></div></div></span>
<span id="ensemble-furtherevent_17916341" class="event-ensemble-span"><div class="ensemble"><div> <span class="person-role">Carmen</span> <span class="person-names"><div class="person_wrapper"><a href="#" class="person-link">Kristina Stanek</a></div></span></div>
<div> <span class="person-role">Drei Knaben</span> <span class="person-names"><div class="person_wrapper"><a href="#" class="person-link">Solisten des Tölzer Knabenchores</a></div></span></div></div></span>
<span id="staff-furtherevent_17916336" class="event-staff-span"><div> <span class="person-role">Musikalische Leitung</span> <span class="person-names"><div class="person_wrapper">Ohne Datum</div></span></div></span>`;

test('Deutsche Oper: nur Termine mit Datum, Chorsolisten sind keine Person', () => {
    assert.deepEqual(deutscheAbende(DEUTSCHE), [{
        datum: '2027-03-04',
        abend: { zeit: '19:30', dirigent: 'Alejo Pérez', regie: 'Ole Anders Tandberg', besetzung: [{ rolle: 'Carmen', name: 'Kristina Stanek' }] },
    }]);
});

// Oper Frankfurt: der Kalender der Stückseite und eine Terminseite (gekürzt).
const FRANKFURT_TERMIN = `<h2 class="section-header season-text">Ihre Auswahl</h2> <dl class="dl-list dl-horizontal"> <dt>Samstag</dt> <dd>22. Mai 2027</dd> <dt>Beginn</dt> <dd>18.00 Uhr</dd> </dl> </div> </section>
<section class="col-is-6 col-sm-12" id="castdata"> <div class="section-inner"> <h2>Besetzung</h2> <dl class="dl-list dl-horizontal"><dt>Musikalische Leitung</dt><dd>Pier&nbsp;Giorgio&nbsp;Morandi</dd><dt>Inszenierung</dt><dd>Lydia&nbsp;Steier</dd><dt>Kostüme</dt><dd>Siegfried&nbsp;Zoller</dd></dl>
<dl class="dl-list dl-horizontal"><dt>Aida</dt><dd><a href="#">Nombulelo&nbsp;Yende</a></dd><dt>Ramfis</dt><dd><a href="#">Andreas&nbsp;Bauer&nbsp;Kanabas</a>&nbsp;/ <a href="#">Kihwan&nbsp;Sim</a></dd><dt>Eine Priesterin</dt><dd><a href="#">Alina&nbsp;Avagyan</a><span class="deg">&deg;</span></dd></dl>
<p>Chor der Oper Frankfurt</p></div></section>`;

test('Oper Frankfurt: Termine aus dem Kalender, je Termin Leitung und Rollen, offene Rollen weg', () => {
    assert.deepEqual(frankfurtTermine('<a href="/de/spielplan/aida_3/?id_datum=4971#date">Sa<span>15.</span></a><a href="/de/spielplan/aida_3/?id_datum=4972#date">Sa</a><a href="?id_datum=4971">x</a>'), ['4971', '4972']);
    assert.deepEqual(frankfurtAbend(FRANKFURT_TERMIN), {
        datum: '2027-05-22',
        abend: { zeit: '18:00', dirigent: 'Pier Giorgio Morandi', regie: 'Lydia Steier', besetzung: [
            { rolle: 'Aida', name: 'Nombulelo Yende' },
            { rolle: 'Eine Priesterin', name: 'Alina Avagyan' },
        ] },
    });
    assert.equal(frankfurtAbend('<html>ohne Termin</html>'), null);
    // Wer dirigiert und zugleich Hammerklavier spielt (Così, 2.12.2026), dirigiert.
    const hammerklavier = FRANKFURT_TERMIN.replace('<dt>Musikalische Leitung</dt>', '<dt>Musikalische Leitung, Hammerklavier</dt>');
    assert.equal(frankfurtAbend(hammerklavier).abend.dirigent, 'Pier Giorgio Morandi');
    // Eine andere Leitung ist kein Dirigat.
    assert.equal(frankfurtAbend(FRANKFURT_TERMIN.replace('<dt>Musikalische Leitung</dt>', '<dt>Musikalische Leitung Kinderchor</dt>')).abend.dirigent, undefined);
});

// Hamburgische Staatsoper: ein Tag des Kalenders und die Besetzung der
// Stückseite (gekürzt). Der Kalender nennt Namen ohne Rollen, die Stückseite
// Rollen mit den Terminen, an denen jemand singt.
const HAMBURG_KALENDER = `<div class="cal__day" data-day="2027-01-14"> <ul class="events-list"> <li class="event-entry"> <div class="event__main" data-href="/de/programm/oper/144-la-traviata"> <div class="event__datetime"> <span class="event__date">Do 14.1.27</span> <span class="event__datetime">19:30</span> </div>
<div class="event__title"> <a href="/de/programm/oper/144-la-traviata">La traviata</a> </div> <div class="event__subtitle"> <span>Giuseppe Verdi</span> </div>
<ul class="production-infos__list production-infos__list--spacious"> <li class="production-infos__item"> <span class="label">Musikalische Leitung</span> <span class="content"> <a href="/de/personen/39915977-sesto-quatrini">Sesto Quatrini</a> </span> </li> <li class="production-infos__item"> <span class="label">Inszenierung</span> <span class="content"> <a href="/de/personen/3648-johannes-erath">Johannes Erath</a> </span> </li> </ul>
<div class="extra__text"> <p>Mit: <a href="/de/personen/39915829-yaritza-veliz">Yaritza Véliz</a>, <a href="/de/personen/39912864-kady-evanyshyn">Kady Evanyshyn</a>, <a href="/de/personen/5469-chor-der-hamburgischen-staatsoper">Chor der Hamburgischen Staatsoper</a>, <a href="/de/personen/1929-philharmonisches-staatsorchester-hamburg">Philhar&shy;mo&shy;nisches Staats&shy;orchester Hamburg</a></p> </div> </li> </ul> </div>`;
const HAMBURG_STUECK = `<div class="block block--production-credits" data-section="besetzung"> <ul class="production-infos__list">
<li class="production-infos__item" data-id="144"> <div class="label">Musikalische Leitung</div> <div class="content content--person"> <a href="/de/personen/39915977-sesto-quatrini" class="person__name"> <span>Sesto Quatrini</span> </a> </div> </li> </ul>
<ul class="production-infos__list"> <li class="production-infos__item" data-id="1"> <div class="label">Violetta Valery</div> <div class="content content--person"> <a href="/de/personen/39915829-yaritza-veliz" class="person__name"> <span>Yaritza Véliz</span> </a> </div> </li>
<li class="production-infos__item" data-id="2"> <div class="label">Flora Bervoix</div> <div class="content content--person"> <a href="/de/personen/39911749-ida-aldrian" class="person__name"> <span>Ida Aldrian</span> </a> <ul class="toggable__elements"> <li class="toggable__element"> <span>3.1.27 / </span> </li> <li class="toggable__element"> <span>5.1.27</span> </li> </ul> </div>
<div class="content content--person"> <a href="/de/personen/39912864-kady-evanyshyn" class="person__name"> <span>Kady Evanyshyn</span> </a> <ul class="toggable__elements is-limited"> <li class="toggable__element"> <span>7.1.27 / </span> </li> <li class="toggable__element is-over-limit"> <span>14.1.27</span> </li> </ul> </div> </li> </ul> </div>
<div data-section="video"></div>`;

test('Hamburgische Staatsoper: Namen aus dem Kalender, Rollen von der Stückseite, Chor und Orchester weg', () => {
    const [k] = hamburgKalender(HAMBURG_KALENDER);
    assert.equal(k.datum, '2027-01-14');
    assert.equal(k.titel, 'La traviata');
    assert.equal(k.stueck, '/de/programm/oper/144-la-traviata');
    assert.deepEqual(k.mit.map(p => p.name), ['Yaritza Véliz', 'Kady Evanyshyn']);
    const rollen = hamburgRollen(HAMBURG_STUECK);
    assert.deepEqual(rollen.find(r => r.id === '39912864').daten, ['2027-01-07', '2027-01-14'], 'auch die eingeklappten Termine');
    assert.deepEqual(hamburgAbend(k, rollen), {
        zeit: '19:30', dirigent: 'Sesto Quatrini', regie: 'Johannes Erath',
        besetzung: [{ rolle: 'Violetta Valery', name: 'Yaritza Véliz' }, { rolle: 'Flora Bervoix', name: 'Kady Evanyshyn' }],
    });
    // Ohne Stückseite bleiben die Namen, nur ohne Rolle.
    assert.deepEqual(hamburgAbend(k).besetzung[0], { rolle: '', name: 'Yaritza Véliz' });
});

test('Hamburgische Staatsoper: die Besetzung folgt der Rollenliste, nicht dem Kalender', () => {
    // Der Kalender nennt Flora vor Violetta und einen Gast ohne Rolle zuerst.
    const k = { datum: '2027-01-14', mit: [
        { id: '1', name: 'Gast ohne Rolle' },
        { id: '39912864', name: 'Kady Evanyshyn' },
        { id: '39915829', name: 'Yaritza Véliz' },
    ] };
    assert.deepEqual(hamburgAbend(k, hamburgRollen(HAMBURG_STUECK)).besetzung.map(b => b.name),
        ['Yaritza Véliz', 'Kady Evanyshyn', 'Gast ohne Rolle']);
});

// Staatstheater Mainz: Besetzung je Produktion, Zweitbesetzung mit ihren
// Abenden in Klammern (gekürzt nach der Lohengrin-Seite).
const MAINZ = `TERMINE<br/> 04.10.2026 &rarr; Premiere, 21.11.2026, 20.12.2026 <br/><br/> <p>Theaterrestaurant</p> </div> <div class='column'> BESETZUNG<br/> <p><em>Musikalische Leitung:</em> <a href="x">Gabriel Venzago</a><br /> <em>Inszenierung und Kost&uuml;me:</em> <a href="x">Erik Raskopf</a><br /> <em>Choreinstudierung:</em> Sebastian Hernandez-Laverny<br /> <br><br /> <em>Lohengrin:</em> <a href="x">Corby Welch</a> / Heiko B&ouml;rner (6.11., 21.11.)<br /> <em>Ortrud</em>: Julija Vasiljeva<br /> <em>Fenena:</em> Verena T&ouml;njes / Karina Repova<br /> <em>Vier Edeldamen:</em> Dohyun Lee, Paula Maria M&uuml;ller&ast;<br /> <br><br /> Chor des Staatstheater Mainz</p> </div>`;

test('Staatstheater Mainz: je Abend die passende Zweitbesetzung, offene Rollen weg, Umlaute aus Entitäten', () => {
    const abende = mainzAbende(MAINZ, 2026, ['2026-11-06']);
    assert.deepEqual(abende.map(a => a.datum), ['2026-10-04', '2026-11-06', '2026-11-21', '2026-12-20']);
    const am = (d) => abende.find(a => a.datum === d).abend;
    assert.equal(am('2026-10-04').dirigent, 'Gabriel Venzago');
    assert.equal(am('2026-10-04').regie, 'Erik Raskopf');
    assert.deepEqual(am('2026-10-04').besetzung, [
        { rolle: 'Lohengrin', name: 'Corby Welch' },
        { rolle: 'Ortrud', name: 'Julija Vasiljeva' },
        { rolle: 'Vier Edeldamen', name: 'Dohyun Lee' },
        { rolle: 'Vier Edeldamen', name: 'Paula Maria Müller' },
    ]);
    assert.equal(am('2026-11-06').besetzung[0].name, 'Heiko Börner', 'aus dem Spielplan der App, die Seite nennt den Abend nicht mehr');
    assert.equal(am('2026-11-21').besetzung[0].name, 'Heiko Börner');
    assert.equal(am('2026-12-20').besetzung[0].name, 'Corby Welch');
});

test('Schreibweisen: einmal mit Akzenten gelesen, bleibt der Name so – auch wenn das Haus sie weglässt', async () => {
    // Deutsche Oper Berlin, 30.11.2026: "Aušrinė Stundytė" kam als "Ausrine Stundyte".
    const { schreibweisenAngleichen, namenSchluessel, richtigerName } = await import('../werkzeug/besetzung-lesen.mjs');
    assert.equal(namenSchluessel('Aušrinė  Stundytė'), 'ausrine stundyte');
    assert.equal(namenSchluessel('Łukasz Gołiński'), 'lukasz golinski');

    const gedaechtnis = { 'ausrine stundyte': 'Aušrinė Stundytė' };
    const dateien = {
        dob: { abende: { 'fliegender-hollaender|2027-02-13': { dirigent: 'Anna Handler', regie: 'Milo Rau', besetzung: [{ rolle: 'Senta', name: 'Ausrine Stundyte' }] } } },
        hh: { abende: { 'carmen|2027-01-01': { dirigent: 'Eve-Maud Hubeaux / Andre Schuen', besetzung: [{ rolle: 'Carmen', name: 'Ève-Maud Hubeaux' }] } } },
    };
    const geaendert = schreibweisenAngleichen(dateien, gedaechtnis);
    assert.equal(dateien.dob.abende['fliegender-hollaender|2027-02-13'].besetzung[0].name, 'Aušrinė Stundytė');
    // Aus einem anderen Haus gelernt, auch im Text des Dirigats angeglichen; der Trenner bleibt.
    assert.equal(dateien.hh.abende['carmen|2027-01-01'].dirigent, 'Ève-Maud Hubeaux / Andre Schuen');
    assert.deepEqual(geaendert.sort(), ['Ausrine Stundyte → Aušrinė Stundytė', 'Eve-Maud Hubeaux → Ève-Maud Hubeaux']);
    // Neues gemerkt, Unverändertes nicht angefasst.
    assert.equal(gedaechtnis['eve-maud hubeaux'], 'Ève-Maud Hubeaux');
    assert.equal(dateien.dob.abende['fliegender-hollaender|2027-02-13'].regie, 'Milo Rau');

    // Ein Akzent wird nie gegen einen anderen getauscht, und ein Strich macht nichts genauer.
    assert.equal(richtigerName('Andrè Schuen', { 'andre schuen': 'André Schuen' }), 'Andrè Schuen');
    assert.equal(richtigerName('Chor – Extra', { 'chor - extra': 'Chor – Extra' }), 'Chor – Extra');
});

test('das Gedächtnis der Schreibweisen passt zu den Dateien: kein Name steht ohne seine Akzente da', async () => {
    const { namenSchluessel, abendNamen } = await import('../werkzeug/besetzung-lesen.mjs');
    const g = JSON.parse(fs.readFileSync(new URL('../../daten/namen-schreibweisen.json', import.meta.url), 'utf8'));
    for (const [k, v] of Object.entries(g)) assert.equal(namenSchluessel(v), k, v);
    const ordner = new URL('../../daten/besetzung/', import.meta.url);
    for (const f of fs.readdirSync(ordner).filter(f => f.endsWith('.json'))) {
        const d = JSON.parse(fs.readFileSync(new URL(f, ordner), 'utf8'));
        for (const abend of Object.values(d.abende)) {
            for (const n of abendNamen(abend)) {
                const bekannt = g[namenSchluessel(n)];
                if (bekannt && !/[^\x00-\x7f]/.test(n)) assert.fail(`${f}: "${n}" statt "${bekannt}"`);
            }
        }
    }
});


// Wiener Staatsoper: Monatskalender (gekürzt) und die Seite eines Termins.
const WIEN_KALENDER = `<a href="/kalender/oper/2027/januar/">Jänner</a><a href="/kalender/oper/2026/dezember/">Dezember</a><a href="/kalender/oper/2027/maerz/">März</a>
<div class="event-list-item event-long-title opera " id="eventItem1"> <span class="event-lead text-primary text-uppercase"> Hector Berlioz </span>
<a href="https://www.wiener-staatsoper.at/kalender/detail/la-damnation-de-faust/2026-12-23/"><h2 class="event-title">La Damnation de Faust</h2></a></div>
<div class="event-list-item ballet " id="eventItem2"><a href="/kalender/detail/giselle/2026-12-24/"><h2 class="event-title">Giselle</h2></a></div>
<div class="event-list-item opera " id="eventItem3"> <span class="event-lead text-primary"> W. A. Mozart </span><a href="/kalender/detail/die-zauberfloete/2026-12-12/"><h2 class="event-title">Die Zauber&shy;flöte</h2></a></div>`;
const WIEN_TERMIN = `<div class="text-center text-primary event-date-infos "> <span class="production-date">23. Dezember 2026</span> <span class="production-time"> 19:00 &mdash;22:00 </span></div>
<div id="cast" class="container scroll-section"> <h2><span>Besetzung</span> am 23. Dezember 2026</h2>
<div class="swiper-slide swiper-group-1 swiper-role-type-K"> <div class="d-flex justify-content-between"> <p> Marguerite </p> <div class="d-flex flex-column text-end"> <a href="/ensemble/detail/eve-maud-hubeaux/" class="btn btn-link" data-offcanvas-title="Eve-Maud Hubeaux"> Eve-Maud Hubeaux </a> </div> </div>
<div class="d-flex justify-content-between"> <p> Faust </p> <div class="d-flex flex-column text-end"> <span class="text-primary">John Osborn</span> </div> </div>
<div class="d-flex justify-content-between"> <p> Chor </p> <div class="d-flex flex-column text-end"> <span class="text-primary">Wiener Staatsopernchor</span> </div> </div> </div>
<div class="swiper-slide swiper-group-1 swiper-role-type-L"> <div class="d-flex justify-content-between"> <p> Musikalische Leitung </p> <div class="d-flex flex-column text-end"> <a href="/ensemble/detail/bertrand-de-billy/"> Bertrand de Billy </a> </div> </div>
<div class="d-flex justify-content-between"> <p> Inszenierung </p> <div class="d-flex flex-column text-end"> <span class="text-primary">Lydia Steier</span> </div> </div>
<div class="d-flex justify-content-between"> <p> Bühne </p> <div class="d-flex flex-column text-end"> <span class="text-primary">Barbara Ehnes</span> </div> </div> </div> </div>
<div id="dates" class="mb-5 scroll-section"> <div class="d-flex justify-content-between"> <p> Faust </p> <div class="d-flex flex-column text-end"> <span>Anderer Abend</span> </div> </div></div>`;

test('Wiener Staatsoper: Monate sortiert, nur Opern aus dem Kalender, Termin mit Rollen und Leitung', () => {
    assert.deepEqual(wienMonate(WIEN_KALENDER).map(m => m.monat), ['2026-12', '2027-01', '2027-03']);
    assert.deepEqual(wienKalender(WIEN_KALENDER).map(k => [k.datum, k.titel, k.komponist]), [
        ['2026-12-23', 'La Damnation de Faust', 'Hector Berlioz'],
        ['2026-12-12', 'Die Zauberflöte', 'W. A. Mozart'],
    ]);
    assert.deepEqual(wienAbend(WIEN_TERMIN), {
        zeit: '19:00', dirigent: 'Bertrand de Billy', regie: 'Lydia Steier',
        besetzung: [{ rolle: 'Marguerite', name: 'Eve-Maud Hubeaux' }, { rolle: 'Faust', name: 'John Osborn' }],
    });
    assert.equal(wienAbend('<html>ohne Besetzung</html>'), null);
});

// Opernhaus Zürich: schema.org-Einträge je Vorstellung, die Rollen aus der Besetzungsliste.
const zhEvent = (start, dirigent, violetta) => `<script type="application/ld+json">${JSON.stringify({
    '@type': 'Event', name: 'La traviata', startDate: start,
    performer: [
        { '@type': 'Person', name: 'Christof Loy', description: 'Inszenierung' },
        { '@type': 'Person', name: 'Manuel La Casta', description: 'Bühnenbild' },
        { '@type': 'Person', name: violetta, description: 'Violetta Valéry' },
        { '@type': 'Person', name: 'Philharmonia Zürich', description: 'Orchester' },
        { '@type': 'Person', name: dirigent, description: 'Musikalische Leitung' },
    ],
})}</script>`;
const ZUERICH = `<p class="bio-legend"> <span class="function">Violetta Valéry</span> <span class="name">Martina Russomanno</span> <span class="dates"></span> </p>
${zhEvent('2026-12-20T18:00', 'Alexander Soddy', 'Martina Russomanno')}${zhEvent('2026-12-20T18:00', 'Alexander Soddy', 'Martina Russomanno')}
${zhEvent('2027-01-12T20:00', 'Dmitry Matvienko', 'Martina Russomanno')}<script type="application/ld+json">{kaputt</script>`;

test('Opernhaus Zürich: je Vorstellung ein Abend, Dirigat wechselt, Leitungsteam und Orchester weg', () => {
    assert.deepEqual(zuerichAbende(ZUERICH), [
        { datum: '2026-12-20', abend: { zeit: '18:00', dirigent: 'Alexander Soddy', regie: 'Christof Loy', besetzung: [{ rolle: 'Violetta Valéry', name: 'Martina Russomanno' }] } },
        { datum: '2027-01-12', abend: { zeit: '20:00', dirigent: 'Dmitry Matvienko', regie: 'Christof Loy', besetzung: [{ rolle: 'Violetta Valéry', name: 'Martina Russomanno' }] } },
    ]);
});

// Oper Köln: Inszenierung unter "Mitwirkende", je Termin ein verborgener Block.
const koelnRolle = (rolle, ...namen) => `<li class="bko-role-grouped-roles__item"> <h4 class="bko-role-grouped-roles__title">${rolle}</h4> <ul class="bko-role-grouped-roles__persons s-copy-s" role="list"> ${namen.map(n => `<li><a href="/x">${n}</a> </li>`).join(' <span aria-hidden="true">/</span>')} </ul> </li>`;
const koelnTermin = (zeit, malcolm) => `<div class="s-js-production-label">Macbeth</div> <span class="s-js-time-string"> <time datetime="${zeit}"> So. </time></span>
<div class="s-js-cast s-cast"> <ul class="bko-role-grouped-roles">${koelnRolle('Musikalische Leitung', 'Giuliano Carella')}${koelnRolle('Macbeth', 'Daniel Luis de Vicente')}${koelnRolle('Malcolm', ...malcolm)}${koelnRolle('Chor', 'Chor der Oper Köln')}</ul></div>`;
const KOELN = `<div class="s-production__team"> <h2 class="s-h3">mitwirkende</h2> <div class="bko-role-grouped-roles"> <div class="bko-role-grouped-roles__item"> <h3 class="bko-role-grouped-roles__title">Inszenierung</h3> <ul class="bko-role-grouped-roles__persons s-copy-m" role="list"> <li><a href="/michieletto-damiano">Damiano Michieletto</a> </li> </ul> </div></div></div>
${koelnTermin('2027-05-02CEST18:00', ['Wesley Harrison', 'Geonmuk Lim'])}${koelnTermin('2027-06-03CEST19:30', ['Wesley Harrison'])}`;

test('Oper Köln: Abende je Termin, offene Rollen mit Schrägstrich weg, Chor weg', () => {
    const abende = koelnAbende(KOELN);
    assert.deepEqual(abende.map(a => [a.datum, a.abend.zeit, a.abend.dirigent, a.abend.regie]), [
        ['2027-05-02', '18:00', 'Giuliano Carella', 'Damiano Michieletto'],
        ['2027-06-03', '19:30', 'Giuliano Carella', 'Damiano Michieletto'],
    ]);
    assert.deepEqual(abende[0].abend.besetzung, [{ rolle: 'Macbeth', name: 'Daniel Luis de Vicente' }]);
    assert.deepEqual(abende[1].abend.besetzung.map(b => b.rolle), ['Macbeth', 'Malcolm']);
});

test('der Nachname des Komponisten ohne Zusätze wie "II" oder "(Sohn)"', () => {
    assert.equal(nachnameAnfang('Johann Strauss II'), 'strau');
    assert.equal(nachnameAnfang('Johann Strauss (Sohn)'), 'strau');
    assert.equal(nachnameAnfang('Pjotr Iljitsch Tschaikowski'), 'tscha');
    assert.equal(nachnameAnfang('Giuseppe Verdi'), 'verdi');
    assert.equal(nachnameAnfang(''), '');
});

test('"N. N." ist keine Person: Platzhalter fallen aus Besetzung, Dirigat und Regie', () => {
    assert.deepEqual(ohnePlatzhalter({ zeit: '19:00', dirigent: 'Katharina Müllner, N.N.', regie: 'N. N.',
        besetzung: [{ rolle: 'Carmen', name: 'Maria Kataeva' }, { rolle: 'Zuniga', name: 'NN' }, { rolle: 'Frasquita', name: ' n. n. ' }] }),
    { zeit: '19:00', dirigent: 'Katharina Müllner', besetzung: [{ rolle: 'Carmen', name: 'Maria Kataeva' }] });
    // Bleibt nichts übrig, fällt der Abend weg.
    assert.equal(ohnePlatzhalter({ zeit: '19:00', dirigent: 'N. N.', besetzung: [{ rolle: 'X', name: 'N.N.' }] }), null);
    assert.deepEqual(Object.keys(abendeOhnePlatzhalter({ 'a|2027-01-01': { dirigent: 'NN' }, 'b|2027-01-02': { regie: 'Anna Ann' } })), ['b|2027-01-02']);
    // Namen, die nur so ähnlich aussehen, bleiben.
    assert.equal(ohnePlatzhalter({ besetzung: [{ rolle: 'X', name: 'Nn Nnamdi' }] }).besetzung.length, 1);
    // Zerlegungsreste aus Uhrzeiten (Karlsruhe, 2.12.2026) fallen weg.
    assert.equal(ohnePlatzhalter({ regie: 'Hinrich Horstkotte', besetzung: [{ rolle: '18', name: '30 Einführung' }] }).besetzung, undefined);
});

// Staatsoper Stuttgart: Termine der Stückseite und das HTML von get-cast-and-crew (gekürzt).
const STUTTGART = `<div class="nextperformances__performance accordion--is-open" itemscope> <div class="nextperformances__time">18:00 – 21:30<br>Opernhaus</div> <a href="/kalender-eintrag/9566/ical-2027-01-10-9566.ics">Termin speichern</a></div>
<div class="nextperformances__performance" itemscope> <div class="nextperformances__time">19:00 – 22:30<br>Opernhaus</div> <a href="/kalender-eintrag/9567/ical-2027-01-12-9567.ics">Termin speichern</a></div>`;
const STUTTGART_CAST = `<div class="nextperformances__rightcontent"> <div class="nextperformances__crew"> Musikalische Leitung <b><a href="/x" class="ci-16-0">Ramon Tebar</a></b><br /> Regie <b><a href="/x" class="ci-17-0">Andrea Moses</a></b><br /> B&#252;hne <b><a href="/x" class="ci-18-0">Susanne Gschwender</a></b><br /> </div>
<div class="nextperformances__cast"> Angelina <b><a href="/x" class="ci-23-0">Itzeli del Rosario</a></b><br /> Don Ramiro <b><a href="/x" class="ci-27-0">Charles Sy</a></b><br /> Staatsorchester Stuttgart <b></b><br /> </div></div>`;

test('Staatsoper Stuttgart: Termine mit Kennung aus dem Kalender-Link, Leitung und Rollen aus der Schnittstelle', () => {
    assert.deepEqual(stuttgartTermine(STUTTGART), [
        { id: '9566', datum: '2027-01-10', zeit: '18:00' },
        { id: '9567', datum: '2027-01-12', zeit: '19:00' },
    ]);
    assert.deepEqual(stuttgartBesetzung(STUTTGART_CAST), {
        team: [{ rolle: 'Musikalische Leitung', namen: ['Ramon Tebar'] }, { rolle: 'Regie', namen: ['Andrea Moses'] }, { rolle: 'Bühne', namen: ['Susanne Gschwender'] }],
        rollen: [{ rolle: 'Angelina', namen: ['Itzeli del Rosario'] }, { rolle: 'Don Ramiro', namen: ['Charles Sy'] }],
    });
});

// Staatsoper Hannover: je Termin ein article mit Datum im aria-label und den Paaren Rolle/Namen.
const HANNOVER = `<ul class="ensemble-crew"> <li class="person"> <span class="person-role">Musikalische Leitung</span> <span class="person-names"><a class="tuser_name" href="/x">Mario Hartmuth</a></span> </li>
<li class="person"> <span class="person-role">Inszenierung</span> <span class="person-names">Bastian Kraft</span> </li></ul>
<article class="further-event " id="17996583" aria-label="Don Giovanni Samstag, 19. Juni 2027, 19:30 &ndash; 22:30 Uhr, Opernhaus"> <div class="further-event-ensemble-crew">
<span class="person-role ">Musikalische Leitung: </span> <span class="person-names"><a class="tuser_name" href="/x">Mario Hartmuth</a></span>
<span class="person-role ">Don Giovanni: </span> <span class="person-names"><a class="tuser_name" href="/x">Matteo Guerz&egrave;</a>,</span>
<span class="person-role ">Zerlina: </span> <span class="person-names"><a class="tuser_name" href="/x">Julia Sturzlbaum</a></span>
<span class="person-role ">Masetto: </span> <span class="person-names">Max Dollinger,</span>
<span class="line-break"></span> <span class="person-names"><a class="tuser_name" href="/x"> Chor der Staatsoper Hannover</a></span> </div></article>
<article class="further-event " id="1" aria-label="Ohne Datum"></article>`;

test('Staatsoper Hannover: Datum und Beginn aus dem aria-label, Regie aus dem Produktionsteam, Chor ohne Rolle bleibt weg', () => {
    assert.deepEqual(hannoverAbende(HANNOVER), [{ datum: '2027-06-19', abend: {
        zeit: '19:30', dirigent: 'Mario Hartmuth', regie: 'Bastian Kraft',
        besetzung: [{ rolle: 'Don Giovanni', name: 'Matteo Guerzè' }, { rolle: 'Zerlina', name: 'Julia Sturzlbaum' }, { rolle: 'Masetto', name: 'Max Dollinger' }],
    } }]);
});

// Staatstheater Wiesbaden: Auswahl der Vorstellungen und das HTML der Schnittstelle.
const WIESBADEN = `<div data-production-id="24"></div><select><option value="2067" selected>31.01.2027 18:00</option><option value="2108">05.02.2027 19:30</option><option value="x">Alle</option></select>`;
const WIESBADEN_CAST = `<div class="productioncastandcrew__crewitem"> <h4 class="productioncastandcrew__crewrole">Musikalische Leitung:</h4> <div class="productioncastandcrew__crewnames"><a href="/x" class="ci-23-0">Holger Reinhardt</a></div> </div>
<div class="productioncastandcrew__crewitem"> <h4 class="productioncastandcrew__crewrole">Inszenierung:</h4> <div class="productioncastandcrew__crewnames"><a href="/x" class="ci-24-0">Nikolaus Habjan</a></div> </div>
<div class="productioncastandcrew__cast"> <a class="ensembleitem"><div class="ensembleitem__text"> <div class="ensembleitem__textitem ensembleitem__textitem--colored">Graf Almaviva:</div> <div class="ensembleitem__textitem">Joshua Sanders</div> </div></a>
<a class="ensembleitem"><div class="ensembleitem__text"> <div class="ensembleitem__textitem ensembleitem__textitem--colored">Rosina:</div> <div class="ensembleitem__textitem">Fleuranne Brockway</div> </div></a></div>`;

test('Staatstheater Wiesbaden: Vorstellungen aus der Auswahl, Leitung und Rollen aus der Schnittstelle', () => {
    assert.deepEqual(wiesbadenTermine(WIESBADEN), { produktion: '24', termine: [
        { id: '2067', datum: '2027-01-31', zeit: '18:00' },
        { id: '2108', datum: '2027-02-05', zeit: '19:30' },
    ] });
    assert.deepEqual(wiesbadenBesetzung(WIESBADEN_CAST), {
        team: [{ rolle: 'Musikalische Leitung', namen: ['Holger Reinhardt'] }, { rolle: 'Inszenierung', namen: ['Nikolaus Habjan'] }],
        rollen: [{ rolle: 'Graf Almaviva', namen: ['Joshua Sanders'] }, { rolle: 'Rosina', namen: ['Fleuranne Brockway'] }],
    });
});

test('Regie wird in allen Schreibweisen erkannt, Assistenz nicht', async () => {
    const { REGIE } = await import('../werkzeug/besetzung-lesen.mjs');
    for (const r of ['Inszenierung', 'Regie', 'Inszenierung und Bühne', 'Inszenierung, Bühne und Kostüme', 'Regie & Licht', 'Nach einer Inszenierung von', 'nach der Inszenierung von', 'Rekreation der Inszenierung der Salzburger Festspiele 1992 von']) {
        assert.ok(REGIE.test(r), r);
    }
    for (const r of ['Regieassistenz', 'Szenische Einstudierung', 'Musikalische Leitung']) assert.equal(REGIE.test(r), false, r);
});

// Nationaltheater Mannheim: Termine der Stückseite und das "Abendbesetzung"-Fenster.
const MANNHEIM = `<div class="productionnextperformances__item "> <div class="productionnextperformances__date">Do, 04.02.2027, 19:30 Uhr</div>
<a href="#" class="js-marker-get-cast-and-crew-popup" data-performance-id="4568">Abendbesetzung</a> <a href="/kalender-eintrag/4568/ical-2027-02-04-4568.ics">iCal</a> </div>`;
const MANNHEIM_POPUP = `<div class="castandcrewpopup__section"> <div class="castandcrewpopup__crew"> <div class="castandcrewpopup__itemwrapper">
<div class="castandcrewpopup__item"><span class="castandcrewpopup__role">Musikalische Leitung</span><span class="castandcrewpopup__names"><a href="/x" class="ci-16-0">Anton Legkii</a></span></div>
<div class="castandcrewpopup__item"><span class="castandcrewpopup__role">Regie</span><span class="castandcrewpopup__names"><a href="/x" class="ci-17-0">Cordula D&#228;uper</a></span></div> </div> </div>
<div class="castandcrewpopup__cast"> <div class="castandcrewpopup__itemwrapper">
<div class="castandcrewpopup__item"><span class="castandcrewpopup__role">Don Ramiro</span><span class="castandcrewpopup__names"><a href="/x" class="ci-22-0">Rafael Helbig-Kostka</a></span></div> </div> </div> </div>`;

test('Nationaltheater Mannheim: Termine aus dem Kalender-Link, Abendbesetzung aus dem Fenster', () => {
    assert.deepEqual(mannheimTermine(MANNHEIM), [{ id: '4568', datum: '2027-02-04', zeit: '19:30' }]);
    assert.deepEqual(mannheimBesetzung(MANNHEIM_POPUP), {
        team: [{ rolle: 'Musikalische Leitung', namen: ['Anton Legkii'] }, { rolle: 'Regie', namen: ['Cordula Däuper'] }],
        rollen: [{ rolle: 'Don Ramiro', namen: ['Rafael Helbig-Kostka'] }],
    });
});

test('Volksoper Wien: Kennungen und Regie von der Seite, der Abend aus der Schnittstelle', () => {
    const seite = `<button data-event-id="101">x</button><button data-event-id="102">y</button><button data-event-id="101">z</button>
<p class="d-flex flex-column"> <span class="role">nach einer Inszenierung von</span> <span class="name"> <a href="/x">Robert Herzl</a> </span> </p>`;
    assert.deepEqual(volksoperSeite(seite), { termine: ['101', '102'], regie: ['Robert Herzl'] });
    assert.deepEqual(volksoperAbend({ datum: '2026-12-31', cast: { 11065: [
        { name: 'Asher Fisch', info: 'Musikalische Leitung' },
        { name: 'Hedwig Ritter', info: 'Rosalinde, seine Frau' },
        { name: 'Chor der Volksoper', info: 'Chor' },
    ] } }, ['Robert Herzl']), { datum: '2026-12-31', abend: {
        dirigent: 'Asher Fisch', regie: 'Robert Herzl', besetzung: [{ rolle: 'Rosalinde, seine Frau', name: 'Hedwig Ritter' }],
    } });
    assert.equal(volksoperAbend({ datum: 'kaputt' }), null);
});

// Badisches Staatstheater Karlsruhe: Nachnamen je Termin, volle Namen aus der Besetzungsliste.
const KARLSRUHE = `<b>Sonntag, 2.5.</b>, 18:30 - ca. 21:05<p>Großes Haus<br><span class="small">ML Willig; Rosalinde von Eisenstein: Ks. Schlingensiepen, Adele, deren Kammerzofe: Taratorkina, Prinz Orlofsky: Janke, Gefängnisdirektor Frank: Youngkwang Oh, Dr. Blind: Unbekannt</span></p>
<b>Samstag, 8.5.</b>, 19:00 - ca. 21:35<p>Großes Haus<br><span class="small">ML Wagner; Prinz Orlofsky: Lang</span></p>
<b>Freitag, 11.12.</b>, 19:30<p><span class="small">ML Willig; Prinz Orlofsky: Janke</span></p>
<table><caption class="visually-hidden">Besetzung</caption><tbody>
<tr><th scope="row"><b>Rosalinde von Eisenstein</b></th><td><a href="x">Kammersängerin Ina Schlingensiepen </a></td></tr>
<tr><th scope="row"><b>Adele, deren Kammerzofe</b></th><td><a href="x">Anastasiya Taratorkina </a></td></tr>
<tr><th scope="row"><b>Prinz Orlofsky</b></th><td><a href="x">Marie-Sophie Janke </a></td></tr><tr><td></td><td><a href="x">Melanie Lang </a></td></tr>
<tr><th scope="row"><b></b></th><td>&nbsp</td></tr><tr><td></td><td><a href="x">Badischer Staatsopernchor </a></td></tr>
<tr><th scope="row"><b>Musikalische Leitung</b></th><td><a href="x">Johannes Willig </a></td></tr><tr><td></td><td><a href="x">Ulrich Wagner </a></td></tr>
<tr><th scope="row"><b>Regie</b></th><td><a href="x">Tobias Ribitzki </a></td></tr>
</tbody></table>`;

test('Badisches Staatstheater: Nachnamen werden zu vollen Namen, Rollen mit Komma bleiben ganz, Unbekannte fallen weg', () => {
    const abende = karlsruheAbende(KARLSRUHE, 2026);
    assert.deepEqual(abende.map(a => a.datum), ['2027-05-02', '2027-05-08', '2026-12-11']);
    assert.deepEqual(abende[0].abend, { zeit: '18:30', dirigent: 'Johannes Willig', regie: 'Tobias Ribitzki', besetzung: [
        { rolle: 'Rosalinde von Eisenstein', name: 'Ina Schlingensiepen' },
        { rolle: 'Adele, deren Kammerzofe', name: 'Anastasiya Taratorkina' },
        { rolle: 'Prinz Orlofsky', name: 'Marie-Sophie Janke' },
        { rolle: 'Gefängnisdirektor Frank', name: 'Youngkwang Oh' },
    ] });
    assert.equal(abende[1].abend.dirigent, 'Ulrich Wagner');
    assert.deepEqual(abende[1].abend.besetzung, [{ rolle: 'Prinz Orlofsky', name: 'Melanie Lang' }]);
});

test('Karlsruhe: Dirigent aus dem Ensemble, wenn er nicht in der Besetzungsliste steht; Uhrzeiten sind keine Rollen', () => {
    const ensemble = karlsruheEnsemble('<p><a href="ensemble/id/4774/">Giuseppe Barile</a><br></p><p><a href="ensemble/id/13/">Johannes Willig</a></p><p><a href="ensemble/id/9/">Chor</a></p>');
    assert.deepEqual(ensemble, ['Giuseppe Barile', 'Johannes Willig']);
    const seite = `<caption class="visually-hidden">Besetzung</caption><tr><th>Gilda</th><td>Anastasiya Taratorkina</td></tr><tr><th>Musikalische Leitung</th><td>Johannes Willig</td></tr></table>
<b>Donnerstag, 17.12.</b>, 19:30 - 22:15<p>Großes Haus<br><span class="small">ML Barile; Gilda: Taratorkina</span>
<b>Samstag, 3.7.</b>, 18:00<p>Großes Haus<br><span class="small">18:30 Einführung</span>`;
    assert.deepEqual(karlsruheAbende(seite, 2026, ensemble), [{ datum: '2026-12-17', abend: {
        zeit: '19:30', dirigent: 'Giuseppe Barile', besetzung: [{ rolle: 'Gilda', name: 'Anastasiya Taratorkina' }] } }]);
    // Ohne Ensemble bleibt der halbe Name weg – nie "Barile" allein.
    assert.equal(karlsruheAbende(seite, 2026)[0].abend.dirigent, undefined);
    // Passen zwei Ensemblenamen, ist es offen.
    assert.equal(karlsruheAbende(seite, 2026, ['Giuseppe Barile', 'Maria Barile'])[0].abend.dirigent, undefined);
});

// Il trittico in Karlsruhe: eine Liste mit Abschnitten je Werk, eine Zeile je Abend.
const KARLSRUHE_TRITTICO = `<b>Samstag, 3.7.</b>, 18:00<p>Großes Haus<br><span class="small">ML Willig; Giorgetta: Ks. Dobrzanska, Amante: Taratorkina, Suor Angelica: Ks. Schlingensiepen, Lauretta: Taratorkina, Gianni Schicchi: Ks. Kolarczyk</span></p>
<table><caption class="visually-hidden">Besetzung</caption><tbody>
<tr><th scope="row"><b>IL TABARRO</b></th><td></td></tr>
<tr><th scope="row"><b>Giorgetta</b></th><td><a href="x">Kammersängerin Barbara Dobrzanska </a></td></tr>
<tr><th scope="row"><b>Amante</b></th><td><a href="x">Anastasiya Taratorkina </a></td></tr>
<tr><th scope="row"><b>SUOR ANGELICA</b></th><td></td></tr>
<tr><th scope="row"><b>Suor Angelica</b></th><td><a href="x">Kammersängerin Ina Schlingensiepen </a></td></tr>
<tr><th scope="row"><b>GIANNI SCHICCHI</b></th><td></td></tr>
<tr><th scope="row"><b>Gianni Schicchi</b></th><td><a href="x">Kammersänger Armin Kolarczyk </a></td></tr>
<tr><th scope="row"><b>Lauretta</b></th><td><a href="x">Anastasiya Taratorkina </a></td></tr>
<tr><th scope="row"><b>Musikalische Leitung</b></th><td><a href="x">Johannes Willig </a></td></tr>
<tr><th scope="row"><b>Regie, Bühne & Kostüme</b></th><td><a href="x">Hinrich Horstkotte </a></td></tr>
</tbody></table>`;

test('Karlsruhe: Il trittico wird nach den Abschnitten der Liste auf die drei Werke verteilt, das Sammelwerk bekommt alles', () => {
    assert.deepEqual(karlsruheTeile(KARLSRUHE_TRITTICO).map(t => [t.titel, [...t.rollen]]), [
        ['IL TABARRO', ['Giorgetta', 'Amante']],
        ['SUOR ANGELICA', ['Suor Angelica']],
        ['GIANNI SCHICCHI', ['Gianni Schicchi', 'Lauretta', 'Musikalische Leitung', 'Regie, Bühne & Kostüme']],
    ]);
    const werke = ['gianni-schicchi', 'il-tabarro', 'il-trittico', 'suor-angelica'];
    const abende = karlsruheAbende(KARLSRUHE_TRITTICO, 2026, [], werke);
    const team = { zeit: '18:00', dirigent: 'Johannes Willig', regie: 'Hinrich Horstkotte' };
    assert.deepEqual(abende.map(a => [a.werk, a.abend.besetzung.map(b => b.name)]), [
        ['il-tabarro', ['Barbara Dobrzanska', 'Anastasiya Taratorkina']],
        ['suor-angelica', ['Ina Schlingensiepen']],
        ['gianni-schicchi', ['Anastasiya Taratorkina', 'Armin Kolarczyk']],
        ['il-trittico', ['Barbara Dobrzanska', 'Anastasiya Taratorkina', 'Ina Schlingensiepen', 'Anastasiya Taratorkina', 'Armin Kolarczyk']],
    ]);
    assert.ok(abende.every(a => a.datum === '2027-07-03' && a.abend.dirigent === team.dirigent && a.abend.regie === team.regie));
    // Ein einzelnes Werk wie bisher ohne Werkangabe.
    assert.equal(karlsruheAbende(KARLSRUHE_TRITTICO, 2026)[0].werk, undefined);
});

test('DNT Weimar: Termine aus der Auswahl, Besetzung je Block, Regie aus dem Team', () => {
    const seite = `<select><option value="11">18.12.2026</option><option value="12">8.01.2027</option><option value="0">Überblick</option></select>
<div data-ter-pid="11" class="castList"><p> Musikalische Leitung: <a href="x">Marco Alibrando</a><br> Benoît: <a href="x">Michael Kraus</a><br> Mimì: <a href="x">Maria Zherebiateva</a><br> Opernchor des DNT<br> </p></div>
<div data-ter-pid="12" class="castList"><p> Musikalische Leitung: <a href="x">Marco Alibrando</a><br> Benoît: <a href="x">Günes Gürle</a><br> </p></div>
<div id="accTeam"><div class="accordion-body"><p> Musikalische Leitung: <a href="x">Marco Alibrando</a><br>Inszenierung: <a href="x">Dorian Dreher</a><br>Bühne und Kostüme: Mara Lena Schönborn<br></p></div></div>`;
    assert.deepEqual(weimarAbende(seite), [
        { datum: '2026-12-18', abend: { dirigent: 'Marco Alibrando', regie: 'Dorian Dreher', besetzung: [{ rolle: 'Benoît', name: 'Michael Kraus' }, { rolle: 'Mimì', name: 'Maria Zherebiateva' }] } },
        { datum: '2027-01-08', abend: { dirigent: 'Marco Alibrando', regie: 'Dorian Dreher', besetzung: [{ rolle: 'Benoît', name: 'Günes Gürle' }] } },
    ]);
});

test('Bühnen Halle: wer Termine hat, singt nur an diesen; zwei ohne Termine für eine Rolle bleiben offen', () => {
    const person = (name, tage = []) => `<div class="name-set__person"> <a href="x" class="name">${name}</a>${tage.length ? ` <div class="name-set__dates"><div class="dates"><ul>${tage.map(t => `<li>${t}</li>`).join('')}</ul></div></div>` : ''} </div>`;
    const zeile = (rolle, ...personen) => `<li class="grid-x grid-margin-x cast-item"> <span class="cell medium-6 role">${rolle}</span> <span class="cell medium-6 names"> <span class="name-set">${personen.join('')}</span></span></li>`;
    const seite = `<ul class="cast-list">${zeile('Musikalische Leitung', person('Andreas Wolf'))}${zeile('Regie', person('Walter Sutcliffe'))}${zeile('Co-Kostüm', person('Anna Kleid'))}
${zeile('Carmen', person('Yulia Sokolik', ['26.09.']), person('Anna Zweit', ['16.10.']))}${zeile('Zuniga', person('Michael Zehe'))}${zeile('Frasquita', person('A Eins'), person('B Zwei'))}${zeile('Chor', person('Chor der Oper Halle'))}</ul>`;
    const abende = halleAbende(seite, ['2026-09-26', '2026-10-16'], { '2026-09-26': '19:30' });
    assert.deepEqual(abende[0], { datum: '2026-09-26', abend: { zeit: '19:30', dirigent: 'Andreas Wolf', regie: 'Walter Sutcliffe',
        besetzung: [{ rolle: 'Carmen', name: 'Yulia Sokolik' }, { rolle: 'Zuniga', name: 'Michael Zehe' }] } });
    assert.equal(abende[1].abend.besetzung[0].name, 'Anna Zweit');
});

test('Staatstheater Braunschweig: Termine mit Link je Abend, Besetzung am Abend, offene Rollen und Band weg', () => {
    const stueck = `<div class="production-eventlist"><h4>Termine</h4>
<div class="production-eventlist-item"><div class="production-eventlist-item-row"><div class="production-eventlist-date"> Fr 21.05.2027 </div></div>
<div class="production-eventlist-item-row"><div class="production-eventlist-date"> 19:30 </div></div>
<div class="production-eventlist-prodlink"><a href="/produktion/carmen-9037"> Details ↦ </a></div></div>
<div class="production-eventlist-item"><div class="production-eventlist-item-row"><div class="production-eventlist-date"> So 06.06.2027 </div></div>
<div class="production-eventlist-item-row"><div class="production-eventlist-date"> 14:30 </div></div>
<div class="production-eventlist-prodlink"><a href="/produktion/carmen-9041"> Details ↦ </a></div></div></div>`;
    assert.deepEqual(braunschweigTermine(stueck), [
        { datum: '2027-05-21', zeit: '19:30', pfad: '/produktion/carmen-9037' },
        { datum: '2027-06-06', zeit: '14:30', pfad: '/produktion/carmen-9041' },
    ]);
    const abend = `<div class="production-castlist">
        <h3>
            Besetzung
            am 21.05.2027
        </h3>
        <div class="row"><div class="col-md-6 castlist-casts" > <!-- Music --> Musikalische Leitung: <a href="/p?1"> Alexander Sinan Binder </a> <br> Regie: Sonja Trebes <br> Bühne: Dirk Becker, Verena Metzger <br> </div>
        <div class="col-md-6 castlist-casts castlist-right" > Orchester: <a href="x">Staatsorchester Braunschweig</a> <br> Chor: <a href="x">Chor des Staatstheaters Braunschweig, </a><a href="x">Extrachor</a> <br>
        Don José: <a href="x"> Kwonsoo Jeon </a> <br> Micaëla, Bauernmädchen: Victoria Leshkevich <br> Carmen: Aytaj Shikhalizada, Isabel Stüber Malagamba <br> Band: Emma Naughton <br> </div></div>
        <div class="castlist-spacer-bottom"></div></div>`;
    assert.deepEqual(braunschweigAbend(abend), { datum: '2027-05-21', abend: {
        dirigent: 'Alexander Sinan Binder', regie: 'Sonja Trebes', besetzung: [
            { rolle: 'Don José', name: 'Kwonsoo Jeon' },
            { rolle: 'Micaëla, Bauernmädchen', name: 'Victoria Leshkevich' },
        ] } });
    // Die Stückseite ohne Datum ("Besetzung") ist kein Abend.
    assert.equal(braunschweigAbend(abend.replace(/Besetzung\s+am 21\.05\.2027/, 'Besetzung')), null);
});

test('Aalto-Theater Essen: Termine mit Stück und Abend, Besetzung aus der Schnittstelle, Titel weg', () => {
    const stueck = `<div class="nextperformance nextperformance--styletype-none js-schedule-element" id="2026-12-11-p4000">
<div class="nextperformance__time"><meta itemprop="startDate" content="2026-12-11T19:30:00">19:30 - 22:30</div>
<div class="nextperformance__crewcastwrapper js-marker-cast-loader" data-production="1094"> <a href="" class="nextperformance__crewcasttoggle--show" data-performance="4000">Besetzung einblenden</a></div></div>
<div class="nextperformance nextperformance--styletype-none js-schedule-element" id="2027-01-01-p9">ohne Besetzung</div>`;
    assert.deepEqual(essenTermine(stueck), [{ produktion: '1094', id: '4000', datum: '2026-12-11', zeit: '19:30' }]);
    const zeile = (rolle, name) => `<div class="productioncastandcrew__item"> <div class="productioncastandcrew__role">${rolle}</div> <div class="productioncastandcrew__names">${name}</div> </div>`;
    const html = `<div class="productioncastandcrew__col"> <h5 class="productioncastandcrew__colheadline">Besetzung</h5>
${zeile('Don Ramiro', '<a href="x" class="ci-1-0">Mykhailo Kushlyk</a>')}${zeile('Clorinda', '<a href="x" class="ci-2-0">KS. Christina Clark</a>')}${zeile('Silvio', '<a href="x">Aksel Daveyan</a><a href="x">Gagik Vardanyan</a>')}</div>
<div class="productioncastandcrew__col"> <h5 class="productioncastandcrew__colheadline">Team</h5>
${zeile('Musikalische Leitung', '<a href="x" class="ci-16-0">Rub&#233;n Dubrovsky</a>')}${zeile('Inszenierung', '<a href="x">Bruno Klimek</a>')}${zeile('Bühne', '<a href="x">Jens Kilian</a>')}</div>`;
    const b = essenBesetzung(html);
    assert.deepEqual(b.rollen, [{ rolle: 'Don Ramiro', namen: ['Mykhailo Kushlyk'] }, { rolle: 'Clorinda', namen: ['Christina Clark'] }]);
    assert.deepEqual(komischeAbende([{ datum: '2026-12-11', zeit: '19:30', ...b }])[0].abend, {
        zeit: '19:30', dirigent: 'Rubén Dubrovsky', regie: 'Bruno Klimek',
        besetzung: [{ rolle: 'Don Ramiro', name: 'Mykhailo Kushlyk' }, { rolle: 'Clorinda', name: 'Christina Clark' }],
    });
});

test('Festspielhaus Baden-Baden: Datum aus schema.org, Namen auch im Knopf, Leitung und Inszenierung in einer Person', () => {
    const zeile = (name, rolle, knopf = false) => `<li class="event-role__item" data-v-1>${knopf ? '<button type="button" class="x" data-v-1>' : ''}<strong data-v-1>${name}</strong>${knopf ? '</button>' : ''}<span class="body" data-v-1>${rolle}</span></li>`;
    const html = `<script type="application/ld+json">{"@type":"Event","name":"Die Zauberflöte","startDate":"2026-12-18T18:00:00+01:00"}</script>
<ul class="event-role__list">${zeile('Iván Fischer', 'Musikalische Leitung und Inszenierung', true)}${zeile('Ágnes Kuthy', 'Silhouette')}${zeile('Franz-Josef Selig', 'Sarastro', true)}${zeile('Ricardo Frenzel Baudisch', 'Priester / Sklave')}${zeile('Thomas Zisterer', 'Priester / Sklave')}${zeile('Budapest Festival Orchestra', 'Orchester')}${zeile('St. Florianer Sängerknaben', 'Drei Knaben')}${zeile('Sebastian Kranner', 'Szenische Gestaltung')}</ul>`;
    assert.deepEqual(badenBadenAbend(html), { datum: '2026-12-18', abend: {
        zeit: '18:00', dirigent: 'Iván Fischer', regie: 'Iván Fischer, Sebastian Kranner',
        besetzung: [{ rolle: 'Sarastro', name: 'Franz-Josef Selig' }],
    } });
    assert.equal(badenBadenAbend('<p>keine Seite</p>'), null);
});

test('Grand Théâtre de Genève: französische Termine, Zweitbesetzung mit ihren Abenden', () => {
    assert.deepEqual(genfDaten('18, 28 décembre 2026 et 2 janvier 2027'), ['2026-12-18', '2026-12-28', '2027-01-02']);
    const html = `<p><strong>DISTRIBUTION</strong></p>
<p><strong>Direction musicale</strong> Marta Gardolińska<br><strong>Mise en scène</strong> Jetske Mijnssen<br><strong>Costumes</strong> Gideon Davey</p>
<p><strong>Figaro</strong> Philippe Sly (13, 15 décembre 2026) | Jared Mac Werlein (18 décembre 2026)<br><strong>Antonio</strong> Jared Mac Werlein, Joshua Morris (18 décembre 2026)<br><strong>Suzanne</strong> Lauranne Oliva<br><strong>Barberine</strong> Fanny Soyer | Anna Muster</p>
<p>Avec le soutien de …</p>`;
    const abende = genfAbende(html, ['2026-12-13', '2026-12-18'], { '2026-12-13': '17:00', '2026-12-18': '19:00' });
    assert.deepEqual(abende.map(a => a.abend.besetzung), [
        [{ rolle: 'Figaro', name: 'Philippe Sly' }, { rolle: 'Antonio', name: 'Jared Mac Werlein' }, { rolle: 'Suzanne', name: 'Lauranne Oliva' }],
        [{ rolle: 'Figaro', name: 'Jared Mac Werlein' }, { rolle: 'Antonio', name: 'Joshua Morris' }, { rolle: 'Suzanne', name: 'Lauranne Oliva' }],
    ]);
    assert.deepEqual({ ...abende[0].abend, besetzung: undefined }, { zeit: '17:00', dirigent: 'Marta Gardolińska', regie: 'Jetske Mijnssen', besetzung: undefined });
});

test('Namen ohne Titel, Klammerzusatz und Leerraum; Chöre, Ballett und Tanzschulen sind keine Personen', () => {
    assert.equal(echterName('KS Miljenko Turk'), 'Miljenko Turk');
    assert.equal(echterName('Prof. Dr. Michael Hampe'), 'Michael Hampe');
    assert.equal(echterName('GMD Georg Fritzsch'), 'Georg Fritzsch');
    assert.equal(echterName('Chen Li '), 'Chen Li');
    assert.equal(echterName('FC Bergman (Stef Aerts'), 'FC Bergman');
    for (const gruppe of ['Wiener Sängerknaben', 'Dresdner Kreuzchor', 'Solisten des Kinderchors der Staatsoper', 'Bewegungschor des Nationaltheaters', 'Kapellknabe', 'Opernballett der Deutschen Oper Berlin', 'Tanzschülerinnen der TanzZwiEt – Schule – Company', 'Statisterie', 'N. N.']) {
        assert.equal(echterName(gruppe), '', gruppe);
    }
    for (const mensch of ['Melchor Lopez', 'Philipp Kapeller', 'Dietrich W. Hilsdorf', 'JARNOTH']) assert.equal(echterName(mensch), mensch);
    assert.deepEqual(ohnePlatzhalter({ regie: 'FC Bergman (Stef Aerts, Thomas Verstraeten, Marie Vinck)', besetzung: [{ rolle: 'Drei Knaben', name: 'Tölzer Knabenchor' }, { rolle: 'Annina', name: 'KS Dalia Schaechter' }] }),
        { regie: 'FC Bergman', besetzung: [{ rolle: 'Annina', name: 'Dalia Schaechter' }] });
    assert.equal(ohnePlatzhalter({ besetzung: [{ rolle: 'Spielleitung', name: 'Anna Muster' }, { rolle: 'Ausstattung', name: 'Bert Muster' }] }), null);
});

test('Oper Graz: Zweitbesetzungen mit Monat und Tag in Klammern', () => {
    const termine = ['2026-12-02', '2027-01-08', '2027-02-24'];
    assert.deepEqual(grazDaten('Dez: 2, 4, Jän: 8', termine), ['2026-12-02', '2027-01-08']);
    const li = (rolle, namen) => `<li><span class="role">\n${rolle}: </span>${namen}</li>`;
    const html = `<ul class="leading-team nlist">${li('Musikalische Leitung', "<a class='name' href='x'>Vassilis Christopoulos</a> (Dez: 2, Jan: 8) / <a class='name' href='y'>Johannes Braun</a> (Feb: 24)")}${li('Inszenierung', "<span class='name'>Tobias Ribitzki</span>")}${li('Chor', "<span class='name'>Johannes Köhler</span>")}</ul>
<ul class="artists nlist">${li('Mimì', "<span class='name'>Corina Koller</span>")}${li('Musetta', "<a class='name'>Hanna Park</a> (Jan: 8, Feb: 24) / <a class='name'>Katharina Melnikova</a> (Dez: 2)")}${li('Benoît', "<span class='name'>Markus Butter</span> / <span class='name'>Wilfried Zelinka</span>")}</ul>`;
    const abende = grazAbende(html, termine, { '2026-12-02': '19:30-21:45' });
    assert.deepEqual(abende[0], { datum: '2026-12-02', abend: { zeit: '19:30', dirigent: 'Vassilis Christopoulos', regie: 'Tobias Ribitzki',
        besetzung: [{ rolle: 'Mimì', name: 'Corina Koller' }, { rolle: 'Musetta', name: 'Katharina Melnikova' }] } });
    assert.equal(abende[2].abend.dirigent, 'Johannes Braun');
    assert.deepEqual(abende[2].abend.besetzung[1], { rolle: 'Musetta', name: 'Hanna Park' });
});

test('Tiroler Landestheater: Abende aus der Auswahl, Besetzung eines Abends aus der Schnittstelle', () => {
    assert.deepEqual(innsbruckTermine('<select id="activities-dropdown"><option value="63056"\n>\n 5.6.27\n</option><option value="63066">10.7.27</option></select>'),
        [{ id: '63056', datum: '2027-06-05' }, { id: '63066', datum: '2027-07-10' }]);
    const zeile = (rolle, namen) => `<div class="production__cast-role">\n<span class="text text--label">${rolle}</span>\n\n<span class="production__cast-role-names">\n${namen}            </span>\n</div>`;
    const a = (n) => `<a href="x" data-person-id="1">${n}</a>`;
    const html = zeile('Musikalische Leitung', a('Lorenz C. Aichner')) + zeile('Regie', a('Armin Petras')) + zeile('Bühne &amp; Video', a('Peta Schickart'))
        + zeile('Don José, Sergeant', a('Jenish Ysmanov')) + zeile('Carmen', a('Camilla Lehmeier') + a('Bernarda Klinar')) + zeile('Chor', 'Chor des Tiroler Landestheaters');
    assert.deepEqual(innsbruckAbend(html), { dirigent: 'Lorenz C. Aichner', regie: 'Armin Petras', besetzung: [{ rolle: 'Don José, Sergeant', name: 'Jenish Ysmanov' }] });
    assert.equal(innsbruckAbend(''), null);
});

test('Theater Bielefeld: Kacheln mit kleinen Rollen, "Heute als" je Termin, mehrere Dirigate ohne Pult', () => {
    assert.equal(rolleGross('königin der nacht'), 'Königin der Nacht');
    assert.equal(rolleGross('nick bottom, weber (pyramus)'), 'Nick Bottom, Weber (Pyramus)');
    assert.equal(rolleGross('zweiter geharnischter /erster priester'), 'Zweiter Geharnischter / Erster Priester');
    const kachel = (name, rolle) => `<li><div><a aria-label="${name}, ${rolle}" href="/person/x"><span class="textlink">${name} </span></a><p>${rolle}</p></div></li>`;
    const html = `<h2>\n Auf der Bühne\n</h2><ul>${kachel('Robin Davis', 'musikalische leitung')}${kachel('Victoria Leshkevich', 'pamina und papagena')}${kachel('Mayan Goldenfeld', 'pamina und papagena')}${kachel('Veronika Lee', 'königin der nacht')}${kachel('Opernchor', 'chor')}</ul></section>
<h2>Das Team</h2><ul>${kachel('Kai Anne Schuhmacher', 'inszenierung')}<li><span>Lisa Dä</span>&shy;<span>ß</span><span>ler</span><p>bühne</p></li></ul></section>
<div>12.12.2026</div><div>19:30</div><span>Heute als Pamina und Papagena: Mayan Goldenfeld</span><div>23.12.2026</div><span>Heute als Pamina und Papagena: Victoria Leshkevich</span><div>31.01.2027</div>`;
    const abende = bielefeldAbende(html, ['2026-12-12', '2026-12-23', '2027-01-31'], { '2026-12-12': '19:30' });
    assert.deepEqual(abende[0], { datum: '2026-12-12', abend: { zeit: '19:30', dirigent: 'Robin Davis', regie: 'Kai Anne Schuhmacher',
        besetzung: [{ rolle: 'Pamina und Papagena', name: 'Mayan Goldenfeld' }, { rolle: 'Königin der Nacht', name: 'Veronika Lee' }] } });
    assert.equal(abende[1].abend.besetzung[0].name, 'Victoria Leshkevich');
    assert.deepEqual(abende[2].abend.besetzung, [{ rolle: 'Königin der Nacht', name: 'Veronika Lee' }]);
    const zweiPulte = html.replace(kachel('Robin Davis', 'musikalische leitung'), kachel('Gregor Rot', 'dirigat') + kachel('Anne Hinrichsen', 'dirigat'));
    assert.equal(bielefeldAbende(zweiPulte, ['2026-12-12'])[0].abend.dirigent, undefined);
});

test('Bühnen Bern: Termine aus der Auswahl, Doppelabend je Werk, Matinee ist keine Vorstellung', () => {
    assert.deepEqual(bernStuecke('<a href="/spielplan/programm/la-traviata/" class="link-box"></a><a href="/spielplan/programm/la-traviata/"></a><a href="/besuch/"></a>'),
        ['/spielplan/programm/la-traviata/']);
    const abschnitt = (id, titel, inhalt) => `<div id="${id}" class="cp-mob-only-acc-item ${id} arrow"><h2> ${titel} </h2>${inhalt}</div>`;
    const teil = (titel, inhalt) => `<div class="cp-accordion-item-inner arrow" id="uid_"><h3>${titel}</h3>${inhalt}</div>`;
    const person = (name, rolle) => `<div class="el-ensemble-item"><h3 class="name"> ${name} </h3> <p class="function"> ${rolle} </p></div>`;
    const team = (funktion, name) => `<div class="el-prod-team-item"><h3 class="function"> ${funktion} </h3> <a href="/x/" class="h3 name"> ${name} </a></div>`;
    const html = `<h1>Cavalleria rusticana | Pagliacci</h1>`
        + abschnitt('ensemble', 'Ensemble', `<select name="cast-inner" id="id1"><option value="51234">Vorstellung, 03. Januar 2027</option><option value="51235">Vorstellung, 16. Januar 2027</option></select>`
            + teil('CAVALLERIA RUSTICANA', person('Claude Eichenberger', 'Santuzza') + person('Chor und Extrachor der Bühnen Bern', '') + person('Mael Stähler (Kinderchor der Bühnen Bern)', 'Commissionario'))
            + teil('PAGLIACCI', person('Ragaa Eldin', 'Canio') + person('Kinderchor der Bühnen Bern', 'Kinderchor')))
        // Das Produktionsteam heißt hier ebenfalls id="ensemble".
        + abschnitt('ensemble', 'Produktionsteam', teil('CAVALLERIA RUSTICANA', team('Musikalische Leitung', 'Alevtina Ioffe') + team('Regie', 'Anna Bergmann') + team('Bühne', 'Leonardo Devito'))
            + teil('PAGLIACCI', team('Musikalische Leitung', 'Alevtina Ioffe') + team('Regie &amp; Bühne', 'Anna Bergmann')))
        + abschnitt('calendar', 'Spieldaten', '<div>So</div><div>03.01.2027</div><div>11:00</div><div>Stadttheater</div><div>Matinee zu «Cavalleria Rusticana I Pagliacci»</div><div>Sa</div><div>16.01.2027</div><div>19:30</div><div>Cavalleria rusticana | Pagliacci</div>');
    const seite = bernSeite(html);
    assert.deepEqual(seite.termine, [{ id: '51235', datum: '2027-01-16' }]);
    assert.deepEqual(seite.zeiten, { '2027-01-16': '19:30' });
    assert.deepEqual(seite.teile.map(t => t.titel), ['CAVALLERIA RUSTICANA', 'PAGLIACCI']);
    assert.deepEqual(bernAbend(seite.teile[0], '19:30'), { zeit: '19:30', dirigent: 'Alevtina Ioffe', regie: 'Anna Bergmann', besetzung: [{ name: 'Claude Eichenberger', rolle: 'Santuzza' }] });
    assert.deepEqual(seite.teile[1].besetzung, [{ name: 'Ragaa Eldin', rolle: 'Canio' }]);
    assert.equal(bernAbend({ titel: 'x', dirigent: null, regie: 'R', besetzung: [] }), null);
});

test('Theater Krefeld und Mönchengladbach: Werk aus der Adresse, Leitung von der Stückseite, Tagesbesetzung', () => {
    assert.deepEqual(krefeldStuecke('<a href="https://theater-kr-mg.de/spielplan/la-boheme/">x</a><a href="https://theater-kr-mg.de/spielplan/">y</a>'), ['/spielplan/la-boheme/']);
    const v = werkVerzeichnis();
    const kandidaten = new Map([['pagliacci', 1], ['turn-of-screw', 1], ['la-boheme', 1]]);
    assert.equal(krefeldWerk('/spielplan/der-bajazzo/', kandidaten, v), 'pagliacci');
    assert.equal(krefeldWerk('/spielplan/das-geheimnis-von-bly-the-turn-of-the-screw/', kandidaten, v), 'turn-of-screw');
    assert.equal(krefeldWerk('/spielplan/la-traviata/', kandidaten, v), null);
    const leitung = (name, funktion) => `<article class="member-teaser member-teaser--simple"><h3 class="member-teaser__title t-text t-strong"><a href="x"> ${name} <svg></svg></a></h3><p class="member-teaser__subtitle t-text"> ${funktion} </p></article>`;
    const html = `<section class="members__division"><header><h2 class="members__division-title t-label-s">Leitung</h2></header>${leitung('Mihkel Kütson', 'Musikalische Leitung')}${leitung('Dennis Krauß', 'Inszenierung und Bühne')}${leitung('Raphaela Rose', 'Kostüme')}</section>
<button class="performance__cast-button" data-modal-action="get_performance_cast" data-modal-args='{"id":40513}'><time class="date" datetime="2026-12-13 16:00"></time></button>`;
    assert.deepEqual(krefeldSeite(html), { dirigent: 'Mihkel Kütson', regie: 'Dennis Krauß', termine: [{ id: '40513', datum: '2026-12-13', zeit: '16:00' }] });
    const tag = (name, rolle) => `<a href="x"><strong class="t-strong">${name}</strong> <span class="member-teaser__subtitle t-dimmed"> ${rolle} </span></a>`;
    assert.deepEqual(krefeldTagesbesetzung(tag('Woongyi Lee', 'Rodolfo') + tag('Der Opernchor', 'Chor')), [{ name: 'Woongyi Lee', rolle: 'Rodolfo' }]);
    // Noch nicht festgelegt: alle Zweitbesetzungen; strittige Rollen fallen weg.
    assert.deepEqual(krefeldTagesbesetzung(tag('Jeconiah Retulla', 'Schaunard') + tag('Johannes Eder', 'Schaunard') + tag('Hayk Deinyan', 'Benoit / Alcindor') + tag('Thomas Peter', 'Alcindor') + tag('Sofia Poulopoulou', 'Mimi')),
        [{ name: 'Sofia Poulopoulou', rolle: 'Mimi' }]);
});

test('Gärtnerplatztheater: Vorstellungen der Stückseite, Besetzung je Vorstellung', () => {
    const link = (id, am) => `<a class="text-font-color" href="./produktionen/la-traviata.html?ID_Vorstellung=${id}" aria-label="Zur Vorstellung &quot;La traviata&quot; am ${am}">x</a>`;
    // Jede Vorstellung steht zweimal auf der Seite (Liste und Tabelle).
    assert.deepEqual(gaertnerplatzTermine(link(5399, '16.01.27 19:30') + link(5399, '16.01.27 19:30') + link(5401, '24.01.27 18:00')), [
        { id: '5399', datum: '2027-01-16', zeit: '19:30' },
        { id: '5401', datum: '2027-01-24', zeit: '18:00' },
    ]);
    const paar = (f, ...namen) => `<div class="function_person"><span class="function d-block d-xl-inline">${f}</span>
        <span class="person d-block d-xl-inline fw-bold">${namen.map(n => `<a title="${n}" href="personen/x.html">${n}</a>`).join(' / ')}</span></div>`;
    const seite = `<h2>Besetzung <span>am 16.01.2027</span></h2>${paar('Dirigat', 'Benjamin Reiners')}${paar('Regie', 'Isabel Ostermann')}${paar('Bühne', 'Stephan von Wedel')}<br />
        ${paar('Violetta Valéry', 'Jennifer O’Loughlin')}${paar('Alfredo Germont', 'Lucian Krasznec')}${paar('Flora Bervoix', 'A', 'B')}${paar('Erster Knabe', 'Ein Kind')}${paar('Chor', 'Chor des Staatstheaters am Gärtnerplatz')}
        <div id="termineBox">${paar('Violetta Valéry', 'Sophia Theodorides')}</div>`;
    assert.deepEqual(gaertnerplatzAbend(seite), {
        datum: '2027-01-16',
        abend: {
            dirigent: 'Benjamin Reiners',
            regie: 'Isabel Ostermann',
            // Bühne gehört zum Team; zwei Namen heißt unentschieden; Kinder und Chor fallen weg;
            // was nach der Besetzung steht, zählt nicht.
            besetzung: [{ rolle: 'Violetta Valéry', name: 'Jennifer O’Loughlin' }, { rolle: 'Alfredo Germont', name: 'Lucian Krasznec' }],
        },
    });
    // Ohne Vorstellungsnummer nennt die Seite kein Datum – dann kein Abend.
    assert.equal(gaertnerplatzAbend(`<h2>Besetzung</h2>${paar('Dirigat', 'A', 'B')}`), null);
});

test('Theater Bonn: Abend aus event.json, Datum des Abends statt Beginn der Serie', () => {
    const person = (rolle, name) => ({ Name: `<span class="person_wrapper"><span class="person-suffix">${rolle}</span> <a href="/de_DE/ensemble/x.1" class="person-link">${name}</a></span> `, AssociatedRole: rolle });
    const e = {
        Title: 'La Bohème', DateFrom: '2026-11-22 11:00:00', EventDateYear: '2026', DateMonthNum: '12', EventDateDay: '06', DateTimeStart: '18.00 ', IsCancled: false,
        Ensemble: [
            { GroupName: 'Performers', Persons: [person('Rodolfo', 'Ioan Hotea'), person('Mimì', 'Monica Conesa'), person('Trommel', 'Taneli Rauhalammi'), person('1. Knabe', 'Ein Kind'), person('Colline', 'A'), person('Colline', 'B')] },
            { DoLineBreak: true },
            { GroupName: 'Ensembles', Persons: [person('Chor', 'Chor des Theater Bonn')] },
            { GroupName: 'Management_team_1', Persons: [person('Musikalische Leitung', 'Dirk Kaftan'), person('Regie und Bühne', 'Leo Muscato'), person('Kostüme', 'X')] },
        ],
    };
    assert.deepEqual(bonnAbend(e), {
        titel: 'La Bohème', datum: '2026-12-06', zeit: '18:00',
        abend: { dirigent: 'Dirk Kaftan', regie: 'Leo Muscato', besetzung: [{ rolle: 'Rodolfo', name: 'Ioan Hotea' }, { rolle: 'Mimì', name: 'Monica Conesa' }] },
    });
    assert.equal(bonnAbend({ ...e, IsCancled: true }), null);
});

test('Theater Lübeck: Tagesbesetzung unter jedem Termin, Regie aus dem Team, Abschnitte in beliebiger Reihenfolge', () => {
    const paar = (rolle, ...namen) => `<div><span class="fw-bold">${rolle}</span>
        <span>${namen.map(n => `<a href="personen/x.html">${n}</a>`).join(', ')}</span></div>`;
    const termin = (datum, id, ...paare) => `<div class="termin border-top px-4 py-2 "><div class="fs-4">${datum}</div>
        <div class="collapse mt-3" id="tagesbesetzung_${id}" ><div class="mb-3">${paare[0]}</div><div class="">${paare.slice(1).join('')}</div></div></div>`;
    // Hier steht "Besetzung" (das Team der Produktion) vor den Terminen – bei anderen Stücken danach.
    const seite = `<h2>Besetzung</h2>${paar('Musikalische Leitung', 'Nathan Bas')}${paar('Inszenierung', 'Dietrich W. Hilsdorf')}${paar('Bühne', 'X')}
        <h2 class="px-4 py-2">Termine</h2>
        ${termin('Sa 26/12/26 &middot; 19.30 Uhr', 1, paar('Dirigat', 'Nathan Bas'), paar('Floria Tosca, Opernsängerin', 'Evmorfia Metaxaki'),
            paar('Floria, das Mädchen mit dem goldenen Ball', 'Ein Kind'), paar('Spoletta', 'A', 'B'))}
        ${termin('So 10/01/27 &middot; 18.00 Uhr', 2, paar('Dirigat', 'Takahiro Nagasaki'), paar('Floria Tosca, Opernsängerin', 'Flurina Stucki'))}
        <h2>Pressestimmen</h2>${paar('Kritik', 'Jemand')}`;
    assert.deepEqual(luebeckAbende(seite), [
        { datum: '2026-12-26', zeit: '19:30', abend: { dirigent: 'Nathan Bas', regie: 'Dietrich W. Hilsdorf', besetzung: [{ rolle: 'Floria Tosca, Opernsängerin', name: 'Evmorfia Metaxaki' }] } },
        { datum: '2027-01-10', zeit: '18:00', abend: { dirigent: 'Takahiro Nagasaki', regie: 'Dietrich W. Hilsdorf', besetzung: [{ rolle: 'Floria Tosca, Opernsängerin', name: 'Flurina Stucki' }] } },
    ]);
});

test('Oper Chemnitz: Klammern mit Daten entscheiden, wer an welchem Abend singt', () => {
    // Das Jahr nur am letzten Datum einer Gruppe, auch über den Jahreswechsel;
    // Uhrzeit bei zwei Vorstellungen am Tag.
    assert.deepEqual(chemnitzDaten('23.08. / 19.09.2026 / 06.12., 14:00 / 10.01. / 01.07.2027'), [
        { datum: '2026-08-23', zeit: null }, { datum: '2026-09-19', zeit: null },
        { datum: '2026-12-06', zeit: '14:00' }, { datum: '2027-01-10', zeit: null }, { datum: '2027-07-01', zeit: null },
    ]);
    assert.deepEqual(chemnitzDaten('06.12., 14:00'), [{ datum: '????-12-06', zeit: '14:00' }]);

    const zeile = (rolle, name) => `<div class="cc_item"><div class="cc_role"> ${rolle} </div><div class="cc_name">${name}</div></div>`;
    const a = (id, n) => `<a href="/spielplan/kuenstlerdetails/${id}">${n}</a>`;
    const seite = `<section class="cc_sp_humans" id="content_besetzung"><div class="cc_partleft"><div class="cc_sp_personal">
        ${zeile('Musikalische Leitung', `${a(1, 'Kens Lui')} (03.12. / 06.12. / 22.12.2026) <br>${a(2, 'Maximilian Otto')} (16.12.2026) <br>`)}
        ${zeile('Inszenierung', `${a(3, 'Steffen Piontek')}<br>`)}
        ${zeile('Bühne und Kostüme', `${a(4, 'Ralf Winkler')}<br>`)}
      </div></div><div class="cc_partright"><div class="cc_sp_actors"><div class="cc_datapart" data-index="1">
        ${zeile('Gretel', `${a(5, 'Tea Trifković')} (06.12., 18:00 / 22.12.2026) <br>${a(6, 'Akiho Tsujii')} (16.12.2026) <br>${a(7, 'Rosha Fitzhowle')} (06.12., 14:00) <br>`)}
        ${zeile('Gertrud, sein Weib', `${a(8, 'Maraike Schröter')}<br>`)}
        ${zeile('Graf Almaviva', `${a(9, 'Thomas Essl')}<br>${a(10, 'Bernhard Hansky')}<br>`)}
        ${zeile('Il Commendatore', ' N. N. (16.12.2026) <br>')}
        ${zeile('Vier Edelknaben', ' Mitglieder des Kinder- und Jugendchores <br>')}
        ${zeile('Ein Tänzer', `${a(11, 'David Pallant')}<br>`)}
        ${zeile('', ' Opernchor der Theater Chemnitz <br>')}
      </div></div></div></section>`;
    assert.deepEqual(chemnitzAbende(seite, ['2026-12-06', '2026-12-16'], { '2026-12-06': '14:00', '2026-12-16': '10:00' }), [
        { datum: '2026-12-06', abend: { dirigent: 'Kens Lui', regie: 'Steffen Piontek', besetzung: [
            { rolle: 'Gretel', name: 'Rosha Fitzhowle' }, { rolle: 'Gertrud, sein Weib', name: 'Maraike Schröter' }] } },
        // Im Wechsel ohne Daten (Graf Almaviva), N. N., Kinder, Tänzer und Chor: nichts.
        { datum: '2026-12-16', abend: { dirigent: 'Maximilian Otto', regie: 'Steffen Piontek', besetzung: [
            { rolle: 'Gretel', name: 'Akiho Tsujii' }, { rolle: 'Gertrud, sein Weib', name: 'Maraike Schröter' }] } },
    ]);
    // Die 18-Uhr-Vorstellung am selben Tag hat eine andere Gretel.
    assert.equal(chemnitzAbende(seite, ['2026-12-06'], { '2026-12-06': '18:00' })[0].abend.besetzung[0].name, 'Tea Trifković');
});

test('Deutsche Oper am Rhein: Termine aus dem iCal-Link, Abendbesetzung aus der Schnittstelle, Kinder und Chor weg', () => {
    const termin = (id, datum, zeit) => `<div class="nextperformance "><div class="nextperformance__date"><a href="/spielplan/kalender/la-boheme/${id}/">Fr 11.12.2026</a></div>
        <div class="nextperformance__time">${zeit}</div>
        <a href="/kalender-eintrag/${id}/ical-${datum}-${id}.ics" class="ticketbutton__ical">iCal herunterladen</a></div>`;
    assert.deepEqual(rheinTermine(`<main>${termin(3597, '2026-12-11', '19:30 - 22:00')}${termin(3599, '2027-01-09', '9:30 - 12:00')}</main>`), [
        { id: '3597', datum: '2026-12-11', zeit: '19:30' }, { id: '3599', datum: '2027-01-09', zeit: '09:30' },
    ]);

    const zeile = (art, rolle, name, n) => `<div class="${art}__item">
        <div class="${art}__role">${rolle}</div>                <div class="${art}__name"><a href="/spielplan/produktionen/la-boheme/x/" class="ci-${n}-0">${name}</a></div>
    </div>`;
    const antwort = {
        ResultCode: 'Ok',
        CrewHtml: `<div data-performance="3597"><div class="crew"><div class="crew__items">
            ${zeile('crew', 'Musikalische Leitung', 'Vitali Alekseenok', 1)}${zeile('crew', 'Inszenierung', 'Philipp Westerbarkei', 2)}${zeile('crew', 'Licht', 'Volker Weinhart', 3)}</div></div></div>`,
        CastHtml: `<div data-performance="3597"><div class="cast__section"><div class="cast__items">
            ${zeile('cast', 'Mimi', 'Luiza Fatyol', 4)}${zeile('cast', 'Benoit / Alcindoro / Dottore', 'G&#252;nes G&#252;rle', 5)}
            ${zeile('cast', 'Ein Junge', 'Noah Szabo', 6)}${zeile('cast', 'Chor', 'Chor der Deutschen Oper am Rhein', 7)}
            ${zeile('cast', 'Kinderchor', 'Kinderchor am Rhein', 8)}${zeile('cast', 'Orchester', 'Duisburger Philharmoniker', 9)}</div></div></div>`,
    };
    const b = rheinBesetzung(antwort);
    assert.deepEqual(b.rollen.map(r => r.rolle), ['Mimi', 'Benoit / Alcindoro / Dottore', 'Chor', 'Kinderchor', 'Orchester']);
    assert.deepEqual(komischeAbende([{ datum: '2026-12-11', zeit: '19:30', ...b }]), [
        { datum: '2026-12-11', abend: { zeit: '19:30', dirigent: 'Vitali Alekseenok', regie: 'Philipp Westerbarkei', besetzung: [
            { rolle: 'Mimi', name: 'Luiza Fatyol' }, { rolle: 'Benoit / Alcindoro / Dottore', name: 'Günes Gürle' }] } },
    ]);
    assert.ok(LESER['deutsche-oper-am-rhein'] && HAEUSER_MIT_BESETZUNG.includes('deutsche-oper-am-rhein'));
});

test('Theater Dortmund: Tagesbesetzung je Abend, Doppelabend nach Werken getrennt, abgesagte Abende fallen weg', () => {
    const paar = (rolle, ...namen) => `<span><strong>${rolle}&nbsp;</strong>${namen.map(n => ` <a title="${n}" href="/ueber-uns/x/">${n}</a>`).join(',')}</span><br>`;
    const kopf = (titel) => `<span><strong>${titel}&nbsp;</strong></span><br>`;
    // 5.12.2026, 19:30 Berliner Zeit = 18:30 UTC; 18.12. abgesagt; 27.12., 16:00.
    const abend = (id, start, zustand, tag, inhalt) => `<div class="dates-tile-column" id="event-${id}" data-event-status="2" data-button-state="${zustand}" data-start="${start}">
        <a href="#eventcast-${id}" class="dates-tile__cast-toggle">Tagesbesetzung</a></div>
        <div id="eventcast-${id}"><div class="h4-style">Tagesaktuelle Besetzung am ${tag}</div><p>${inhalt}</p></div>`;
    const seite = `<div class="dates">
        ${abend(1, Date.UTC(2026, 11, 5, 18, 30) / 1000, 'available', '05. Dezember 2026',
            kopf('Cavalleria rusticana') + paar('Santuzza', 'Bianca Mărgean') + kopf('Gianni Schicchi') + paar('Gianni Schicchi', 'Ks. Morgan Moody')
            + paar('Gherardino', 'Kind A', 'Kind B') + paar('Musikalische Leitung', 'Vito Cristofaro'))}
        ${abend(2, Date.UTC(2026, 11, 18, 18, 30) / 1000, 'cancelled', '18. Dezember 2026', paar('Santuzza', 'Jemand'))}
        ${abend(3, Date.UTC(2026, 11, 27, 15, 0) / 1000, 'available', '27. Dezember 2026',
            kopf('Cavalleria rusticana') + paar('Santuzza', 'Bianca Mărgean') + kopf('Gianni Schicchi') + paar('Lauretta', 'Sooyeon Lee')
            + paar('Musikalische Leitung', 'Vito Cristofaro', 'Olivia Lee-Gundermann'))}
        </div>
        <div class="section section--white"><p>${paar('Santuzza', 'Bianca Mărgean', 'Zweite Besetzung')}</p></div>
        <div class="section"><p><strong>Musikalische Leitung </strong> <a>Vito Cristofaro</a>, <a>Olivia Lee-Gundermann</a> <br> <strong>Inszenierung </strong> <a title="Gil Mehmert">Gil Mehmert</a> <br> <strong>Bühne </strong> <a>Frank Philipp Schlößmann</a></p></div>`;
    assert.deepEqual(dortmundAbende(seite, ['cavalleria-rusticana', 'gianni-schicchi']), [
        { datum: '2026-12-05', zeit: '19:30', werke: {
            'cavalleria-rusticana': { dirigent: 'Vito Cristofaro', regie: 'Gil Mehmert', besetzung: [{ rolle: 'Santuzza', name: 'Bianca Mărgean' }] },
            // Mehrere Namen in einer Partie (Kinder aus dem Knabenchor): leer.
            'gianni-schicchi': { dirigent: 'Vito Cristofaro', regie: 'Gil Mehmert', besetzung: [{ rolle: 'Gianni Schicchi', name: 'Ks. Morgan Moody' }] },
        } },
        // Zwei Namen am Dirigentenpult: offen, also kein Dirigat.
        { datum: '2026-12-27', zeit: '16:00', werke: {
            'cavalleria-rusticana': { regie: 'Gil Mehmert', besetzung: [{ rolle: 'Santuzza', name: 'Bianca Mărgean' }] },
            'gianni-schicchi': { regie: 'Gil Mehmert', besetzung: [{ rolle: 'Lauretta', name: 'Sooyeon Lee' }] },
        } },
    ]);
    // Ein Werk allein braucht keinen Titel vor der Besetzung.
    const einzeln = dortmundAbende(abend(9, Date.UTC(2026, 11, 6, 15, 0) / 1000, 'available', '06. Dezember 2026', paar('Hänsel', 'Ruth Katharina Peeck')), ['haensel-gretel']);
    assert.deepEqual(einzeln, [{ datum: '2026-12-06', zeit: '16:00', werke: { 'haensel-gretel': { besetzung: [{ rolle: 'Hänsel', name: 'Ruth Katharina Peeck' }] } } }]);
    assert.ok(LESER['oper-dortmund'] && HAEUSER_MIT_BESETZUNG.includes('oper-dortmund'));
});

test('Wuppertaler Bühnen: Mitwirkende aus der Schnittstelle, Team ohne Bühne und Kostüm, Partien im Wechsel bleiben leer', () => {
    const p = (firstName, lastName) => ({ firstName, lastName });
    const rollen = [
        { title: 'Musikalische Leitung', isLeading: true, ensembles: [p('Yorgos', 'Ziavras')] },
        { title: 'Inszenierung', isLeading: true, ensembles: [p('Katharina', 'Kastening')] },
        { title: 'Bühne', isLeading: true, ensembles: [p('Matthias', 'Kronfuss')] },
        { title: 'Otello', isLeading: false, ensembles: [p('Charne', 'Rochford, a. G.')] },
        { title: 'Cassio', isLeading: false, ensembles: [p('Milan', 'de Korte'), p('Zicong', 'Han*')] },
        { title: 'Mercédès', isLeading: false, ensembles: [p('Rosamond', 'Thomas*')] },
        // Chor und Orchester stehen ohne Partie und ohne Vornamen da.
        { title: null, isLeading: false, ensembles: [{ lastName: 'Opernchor der Wuppertaler Bühnen' }] },
        { title: '* Mitglied im Opernstudio NRW', isLeading: false, ensembles: [] },
    ];
    assert.deepEqual(wuppertalAbend(rollen), {
        dirigent: 'Yorgos Ziavras', regie: 'Katharina Kastening',
        besetzung: [{ rolle: 'Otello', name: 'Charne Rochford' }, { rolle: 'Mercédès', name: 'Rosamond Thomas' }],
    });
    // Zwei Dirigenten ohne Daten: offen.
    assert.deepEqual(wuppertalAbend([{ title: 'Musikalische Leitung', isLeading: true, ensembles: [p('A', 'B'), p('C', 'D')] }]), null);
    assert.equal(wuppertalAbend(null), null);
    assert.deepEqual(wuppertalTermin('2026-12-11T19:30:00+01:00'), { datum: '2026-12-11', zeit: '19:30' });
    assert.equal(wuppertalTermin(''), null);
    assert.ok(LESER['theater-wuppertal'] && HAEUSER_MIT_BESETZUNG.includes('theater-wuppertal'));
});

test('Musiktheater Linz: Abend aus der GraphQL-Schnittstelle, Nachdirigat zählt nicht, Kinder und Ensembles fallen weg', () => {
    const p = (givenName, familyName) => ({ givenName, familyName });
    const abend = {
        identifier: 165379, startDate: '2026-12-29T18:00:00+01:00', cancelled: false,
        contributor: [
            { namedPosition: 'Musikalische Leitung', actor: [p('Marc', 'Reibel')] },
            { namedPosition: 'Inszenierung', actor: [p('Michael', 'Schulz')] },
            { namedPosition: 'Bühne', actor: [p('Dirk', 'Becker')] },
            { namedPosition: 'Nachdirigat', actor: [p('Christoph', 'Koncz')] },
        ],
        performer: [
            { roleName: 'Lohengrin', actor: [p('Marco', 'Jentzsch')] },
            { roleName: 'Elsa von Brabant', actor: [p('Erica', 'Eloff'), p('Dorothea', 'Herbert')] },
            { roleName: 'Erster Edelknabe', actor: [p('Antonia', 'Beteag')] },
            { roleName: 'Herzog Gottfried', actor: [p('Elias', 'Kobyakov')] },
            { roleName: 'Der Schwan', actor: [p('Patrick', 'Meixner')] },
            { roleName: 'Chor', actor: [p('', 'Chor des Landestheaters Linz')] },
        ],
    };
    assert.deepEqual(linzAbend(abend), {
        datum: '2026-12-29', zeit: '18:00',
        abend: {
            dirigent: 'Marc Reibel', regie: 'Michael Schulz',
            besetzung: [{ rolle: 'Lohengrin', name: 'Marco Jentzsch' }, { rolle: 'Erster Edelknabe', name: 'Antonia Beteag' }],
        },
    });
    assert.equal(linzAbend({ ...abend, cancelled: true }), null);
    assert.equal(linzAbend({ startDate: '2026-12-29T18:00:00+01:00', contributor: [], performer: [] }), null);
    assert.equal(linzAbend(null), null);
    assert.ok(LESER['musiktheater-linz'] && HAEUSER_MIT_BESETZUNG.includes('musiktheater-linz'));
});

test('Staatstheater Darmstadt: Namen je Zeitstempel, zwei Vorstellungen an einem Tag, Doppelabend teilt die Rollen', () => {
    const ts = (tag, stunde, minute = 0) => String(Date.UTC(2026, 11, tag, stunde - 1, minute) / 1000);
    const nachmittag = ts(31, 15), abends = ts(31, 19, 30), vorher = ts(12, 19, 30);
    const name = (n, termine, liste = '') => `<div class="js-kuenstler" data-termine='${JSON.stringify(termine)}'><a href="/kuenstler/1/"><span>${n}</span></a>${liste}</div>`;
    const liste = '<details-utils><details><summary><span><span>2 Termine mit X anzeigen</span><span>spielt am</span></span></summary><div><p>31.12.2026</p></div></details></details-utils>';
    const zeile = (aufgabe, ...namen) => `<dt class="o-grid__col">${aufgabe}</dt><dd class="o-grid__col">${namen.join('')}</dd>`;
    const alle = [vorher, nachmittag, abends];
    const seite = (rollen, team) => `<nav><a href="#section-title-besetzung">Besetzung</a></nav>
        <section aria-labelledby="section-title-besetzung"><h2 id="section-title-besetzung">Besetzung</h2>
        <dl class="o-grid">${rollen}</dl></div><div><hr><dl class="o-grid">${team}</dl></section><section>Presse</section>`;
    const fledermaus = seite(
        zeile('Gabriel von Eisenstein', name('David Pichlmaier', alle))
        + zeile('Prinz Orlofsky', name('Teresa Sales Rebordão', [abends], liste), name('Lena Sutor-Wernich', [vorher, nachmittag], liste))
        + zeile('Drei Knaben', name('Kinderchor', alle))
        + zeile('Mit', `<div data-termine='${JSON.stringify(alle)}'><span> Opernchor des Staatstheaters Darmstadt</span></div>`),
        zeile('Musikalische Leitung', name('Nicolas Kierdorf', [nachmittag, abends], liste), name('Johannes Zahn', [vorher], liste))
        + zeile('Regie und Kostümbild', name('Laurent Pelly', alle))
        + zeile('Bühnenbild', name('Chantal Thomas', alle)),
    );
    const ergebnis = darmstadtAbende(fledermaus, ['fledermaus'], { '2026-12-31': '15:00' });
    assert.deepEqual(ergebnis.map(a => [a.datum, a.zeit]), [['2026-12-12', '19:30'], ['2026-12-31', '15:00']]);
    assert.deepEqual(ergebnis[1].werke.fledermaus, {
        dirigent: 'Nicolas Kierdorf', regie: 'Laurent Pelly',
        besetzung: [{ rolle: 'Gabriel von Eisenstein', name: 'David Pichlmaier' }, { rolle: 'Prinz Orlofsky', name: 'Lena Sutor-Wernich' }],
    });
    assert.equal(ergebnis[0].werke.fledermaus.dirigent, 'Johannes Zahn');
    // Ohne Uhrzeit aus der App bleibt der Doppeltag offen.
    assert.deepEqual(darmstadtAbende(fledermaus, ['fledermaus']).map(a => a.datum), ['2026-12-12']);

    const t = [ts(30, 19, 30)];
    const doppel = seite(
        zeile('Santuzza', name('Réka Kristóf', t)) + zeile('Turiddu / Canio', name('Matthew Vickers', t))
        + zeile('Nedda', name('Megan Marie Hart', t)) + zeile('Live-Kamera', name('Jemand', t)),
        zeile('Musikalische Leitung', name('Alessandro Palumbo', t)) + zeile('Regie &amp; Bühne', name('Karsten Wiegand', t)),
    );
    const [abend] = darmstadtAbende(doppel, ['cavalleria-rusticana', 'pagliacci']);
    assert.deepEqual(abend.werke['cavalleria-rusticana'].besetzung, [{ rolle: 'Santuzza', name: 'Réka Kristóf' }, { rolle: 'Turiddu', name: 'Matthew Vickers' }]);
    assert.deepEqual(abend.werke.pagliacci.besetzung, [{ rolle: 'Canio', name: 'Matthew Vickers' }, { rolle: 'Nedda', name: 'Megan Marie Hart' }]);
    assert.equal(abend.werke.pagliacci.regie, 'Karsten Wiegand');

    // Vor der Premiere gibt es nur das Team.
    const nurTeam = `<section aria-labelledby="section-title-besetzung"><dl>${zeile('Musikalische Leitung', name('Daniel Cohen', t))}${zeile('Regie / Bühne', name('Karsten Wiegand', t))}</dl></section>`;
    assert.deepEqual(darmstadtAbende(nurTeam, ['peter-grimes'])[0].werke, { 'peter-grimes': { dirigent: 'Daniel Cohen', regie: 'Karsten Wiegand' } });
    assert.deepEqual(darmstadtAbende('<p>keine Besetzung</p>', ['salome']), []);
    assert.ok(LESER['staatstheater-darmstadt'] && HAEUSER_MIT_BESETZUNG.includes('staatstheater-darmstadt'));
});

// Staatstheater Nürnberg: die Seite eines Abends, gekürzt (Stand 24.12.2026).
const NBG_TEAM = (aufgabe, ...namen) => `<section class="col-xs-12 row">
    <p class="col-xs-12 col-sm-3">${aufgabe}</p>
    <p class="col-xs-12 col-sm-9 link">${namen.map(n => `<a href="kuenstler/x" target="_blank">${n}</a>`).join(', ')}</p></section>`;
const NBG_ZEILE = (rolle, ...namen) => `<section class="flex-columns flex-columns-2">
    <p class="link">
        ${namen.map(n => `<a href="kuenstler/x" target="_blank">${n}</a>`).join(', ')}
    </p>
    <p>${rolle}</p></section>`;
const nbgSeite = (datum, zeilen, leitung = ['Jan Croonenbroeck']) => `<p>Regie: Andreas Baesler</p><section class="cp_stueck_stammbesetzung row">
    ${NBG_TEAM('Musikalische Leitung', ...leitung)}${NBG_TEAM('Regie', 'Andreas Baesler')}${NBG_TEAM('Dramaturgie', 'Kai Weßler', 'Wiebke Hetmanek')}</section>
    <!-- Tagesaktuelle Besetzung --><section class="section-large besetzung"><h4 class="h4">
        Besetzung am ${datum}           </h4><div class="textcolumns">${zeilen}</div></section>
    <!-- Weitere Termine --><section class="section-large dates margin-top-large">${NBG_ZEILE('Gretel', 'Falsche Gretel')}</section>`;

test('Staatstheater Nürnberg: Abendbesetzung mit Tagesdirigat, Regie aus dem Team, Stern, Chor und Kinder weg', () => {
    const seite = nbgSeite('19.12.2026', NBG_ZEILE('Tagesaktuelle Dirigat', 'Björn Huestege') + NBG_ZEILE('Peter', 'Jochen Kupfer')
        + NBG_ZEILE('Hänsel', 'Corinna Scheurle', 'Sara Šetar') + NBG_ZEILE('Sandmännchen / Taumännchen', 'Gaja Napast*')
        + NBG_ZEILE('Orchester', ' Staatsphilharmonie Nürnberg') + NBG_ZEILE('Kinderchor', ' Kinderopernchor des Staatstheater Nürnberg')
        + NBG_ZEILE('Kinderstatisterie', ' Kinderstatisterie') + NBG_ZEILE('Ein Hirt', 'Ein Kind'));
    assert.deepEqual(nuernbergAbend(seite), { datum: '2026-12-19', abend: {
        // Das Dirigat dieses Abends, nicht die Musikalische Leitung der Produktion.
        dirigent: 'Björn Huestege', regie: 'Andreas Baesler',
        // Zwei Namen für eine Partie: noch offen.
        besetzung: [{ rolle: 'Peter', name: 'Jochen Kupfer' }, { rolle: 'Sandmännchen / Taumännchen', name: 'Gaja Napast' }],
    } });
    // Ohne Zeile fürs Dirigat gilt die Musikalische Leitung der Produktion, wenn sie eindeutig ist.
    const peter = NBG_ZEILE('Peter', 'Jochen Kupfer');
    assert.equal(nuernbergAbend(nbgSeite('16.01.2027', peter)).abend.dirigent, 'Jan Croonenbroeck');
    assert.equal(nuernbergAbend(nbgSeite('16.01.2027', peter, ['Jan Croonenbroeck', 'Björn Huestege'])).abend.dirigent, undefined);
    // Steht die Zeile da, aber mit zwei Namen, bleibt der Abend offen.
    assert.equal(nuernbergAbend(nbgSeite('16.01.2027', peter + NBG_ZEILE('Tagesaktuelle Dirigat', 'A B', 'C D'))).abend.dirigent, undefined);
    // Noch keine Abendbesetzung: kein Abend, auch wenn das Team schon dasteht.
    assert.equal(nuernbergAbend(NBG_TEAM('Musikalische Leitung', 'Jan Croonenbroeck')), null);
    assert.equal(nuernbergAbend(nbgSeite('19.12.2026', '')), null);
});

const NBG_PLAN = [
    { werk: 'haensel-gretel', haus: 'staatstheater-nuernberg', url: 'https://example.org/spielplan-26-27/haensel-und-gretel/19-12-2026/1800', termine: ['2026-12-19', '2026-12-28', '2026-12-30'], zeiten: { '2026-12-19': '18:00-20:20', '2026-12-28': '18:00-20:20', '2026-12-30': '15:00-17:20' } },
    { werk: 'tosca', haus: 'staatstheater-nuernberg', url: 'https://example.org/spielplan-26-27/tosca/19-06-2027/1900', termine: ['2027-06-19', '2027-06-27', '2027-07-03'], zeiten: { '2027-06-19': '19:00-21:30', '2027-06-27': '19:00' } },
];

test('Staatstheater Nürnberg: wenige Seiten je Lauf – nahe Abende immer, ferne nur bis sie vollständig sind', () => {
    const adressen = (alt, optionen) => nuernbergZiele(NBG_PLAN, alt, '2026-12-28', optionen).map(z => z.url.split('/spielplan-26-27/')[1]);
    // Vergangenes und Abende ohne bekannten Beginn (3.7.) haben keine Adresse.
    assert.deepEqual(adressen({}), ['haensel-und-gretel/28-12-2026/1800', 'haensel-und-gretel/30-12-2026/1500', 'tosca/19-06-2027/1900', 'tosca/27-06-2027/1900']);
    assert.deepEqual(adressen({ 'haensel-gretel|2026-12-28': { dirigent: 'A' }, 'tosca|2027-06-19': { dirigent: 'A' } }), ['haensel-und-gretel/28-12-2026/1800', 'haensel-und-gretel/30-12-2026/1500', 'tosca/27-06-2027/1900']);
    // Schon gelesen, aber noch ohne Dirigat: nach den ungelesenen noch einmal.
    assert.deepEqual(adressen({ 'tosca|2027-06-19': { regie: 'B' } }).slice(2), ['tosca/27-06-2027/1900', 'tosca/19-06-2027/1900']);
    assert.equal(adressen({}, { hoechstens: 2 }).length, 2);
});

test('Staatstheater Nürnberg: nur auf GitHub, mit langen Pausen, und bei der ersten Sperre ist Schluss', async () => {
    const antwort = (status, text = '') => ({ ok: status === 200, status, text: async () => text });
    const lauf = async (seiten, robots = antwort(404)) => {
        const gefragt = [], pausen = [];
        const ergebnis = await nuernbergLesen({
            heute: '2026-12-28', eintraege: NBG_PLAN, github: 'true', warten: async ms => { pausen.push(ms); },
            abruf: async url => {
                if (url.endsWith('/robots.txt')) return robots;
                gefragt.push(url);
                const s = seiten[gefragt.length - 1];
                if (s instanceof Error) throw s;
                return s;
            },
        }).catch(e => e);
        return { ergebnis, gefragt, pausen };
    };
    const abend = (datum) => antwort(200, nbgSeite(datum, NBG_ZEILE('Peter', 'Jochen Kupfer')));

    // 404 überspringt nur den Abend; eine Seite mit anderem Datum zählt nicht.
    const gut = await lauf([abend('28.12.2026'), antwort(404), abend('18.06.2027'), abend('27.06.2027')]);
    assert.deepEqual(Object.keys(gut.ergebnis.abende), ['haensel-gretel|2026-12-28', 'tosca|2027-06-27']);
    assert.equal(gut.ergebnis.abende['haensel-gretel|2026-12-28'].zeit, '18:00');
    assert.ok(gut.pausen.length === 4 && gut.pausen.every(ms => ms >= 10000));

    // Gesperrt nach dem ersten Abend: aufhören, das Gelesene behalten.
    for (const sperre of [antwort(403), antwort(429), new Error('ECONNRESET')]) {
        const { ergebnis, gefragt } = await lauf([abend('28.12.2026'), sperre, abend('19.06.2027')]);
        assert.deepEqual(Object.keys(ergebnis.abende), ['haensel-gretel|2026-12-28']);
        assert.equal(gefragt.length, 2);
    }
    // Von Anfang an gesperrt: ein Fehler, damit das Haus seine alte Datei behält.
    const zu = await lauf([new Error('ECONNRESET')]);
    assert.ok(zu.ergebnis instanceof Error);
    assert.equal(zu.gefragt.length, 1);
    // Robots.txt verbietet es, oder antwortet nicht: keine einzige Seite.
    assert.equal((await lauf([], antwort(200, 'User-agent: *\nDisallow: /spielplan'))).gefragt.length, 0);
    assert.ok((await lauf([], antwort(503))).ergebnis instanceof Error);

    await assert.rejects(nuernbergLesen({ heute: '2026-12-28', eintraege: NBG_PLAN, github: '', abruf: async () => assert.fail('kein Abruf') }), /nur auf GitHub/);
});

test('robots.txt: Regeln für alle, der längste Eintrag gilt, Pause aus Crawl-delay', () => {
    const text = 'User-agent: AndererBot\nDisallow: /\n\nUser-agent: *\nCrawl-delay: 20\nDisallow: /intern/ # Kommentar\nDisallow: /*?sparte=\nAllow: /intern/offen\nDisallow:';
    assert.deepEqual(robotsRegel(text, '/spielplan-26-27/tosca'), { erlaubt: true, pause: 20 });
    assert.equal(robotsRegel(text, '/intern/x').erlaubt, false);
    assert.equal(robotsRegel(text, '/intern/offen/x').erlaubt, true);
    assert.equal(robotsRegel(text, '/spielplan?sparte=1').erlaubt, false);
    assert.equal(robotsRegel('User-agent: *\nDisallow: /', '/x').erlaubt, false);
    assert.deepEqual(robotsRegel('', '/x'), { erlaubt: true, pause: 0 });
});

// ── Häuser mit einer Besetzung je Produktion (24.12.2026) ───────────────

const kurz = (abende) => Object.fromEntries(abende.map(({ datum, abend }) => [datum, [abend.dirigent, ...(abend.besetzung || []).map(b => `${b.rolle}: ${b.name}`)]]));

test('Besetzung je Produktion: wer Termine hat, geht vor; ohne Termine nur, wer allein übrig ist', () => {
    assert.deepEqual(mitwirkende('Anna Muster (6.11., 21.11.2026) / Eva Beispiel'), [
        { name: 'Anna Muster', daten: ['11-06', '2026-11-21'], offen: false },
        { name: 'Eva Beispiel', daten: [], offen: false },
    ]);
    const abende = serienAbende({
        team: [{ aufgabe: 'Musikalische Leitung', text: 'Erste Hand' }, { aufgabe: 'Dirigat', text: 'Zweite Hand (3.1.2027)' }, { aufgabe: 'Regie', text: 'A B' }, { aufgabe: 'Regieassistenz', text: 'C D' }],
        rollen: [
            { aufgabe: 'Mimì', text: 'Anna Muster (3.1.) / Eva Beispiel' },
            { aufgabe: 'Musetta', text: 'Ina Eins / Uta Zwei' },
            { aufgabe: 'Rodolfo', text: 'Max Eins (3.1.) / Udo Zwei (3.1.)' },
            { aufgabe: 'Marcello', text: 'Jan Eins (ab 5.1.) / Kai Zwei' },
            { aufgabe: 'ein Zöllner', text: 'Tom Drei' },
            { aufgabe: 'Ein Kind', text: 'Lea Klein' }, { aufgabe: 'Zweiter Knabe', text: 'Leo Klein' },
            { aufgabe: 'Musikalische Assistenz', text: 'E F' }, { aufgabe: 'Opernchor', text: '' }, { aufgabe: '', text: 'Statisterie' },
        ],
    }, ['2027-01-03', '2027-01-09'], { '2027-01-03': '18:00-20:30' });
    assert.deepEqual(abende, [
        { datum: '2027-01-03', abend: { zeit: '18:00', dirigent: 'Zweite Hand', regie: 'A B', besetzung: [{ rolle: 'Mimì', name: 'Anna Muster' }, { rolle: 'Ein Zöllner', name: 'Tom Drei' }] } },
        { datum: '2027-01-09', abend: { dirigent: 'Erste Hand', regie: 'A B', besetzung: [{ rolle: 'Mimì', name: 'Eva Beispiel' }, { rolle: 'Ein Zöllner', name: 'Tom Drei' }] } },
    ]);
    // Nur eine Regie ist noch kein Abend.
    assert.deepEqual(serienAbende({ team: [{ aufgabe: 'Regie', text: 'A B' }] }, ['2027-01-03']), []);
});

test('Besetzung je Produktion: ein gespielter Abend behält, was damals dastand', async () => {
    const eintraege = [{ werk: 'tosca', haus: 'x', url: 'https://example.org/tosca', termine: ['2026-12-01', '2026-12-02', '2027-01-05'] }, { werk: 'aida', haus: 'x', url: 'https://example.org/aida', termine: ['2027-01-06'] }];
    const lesen = serienLeser('x', () => ({ team: [{ aufgabe: 'Dirigat', text: 'Neue Hand' }] }));
    const pausen = [];
    const { abende, seiten } = await lesen({
        eintraege, heute: '2026-12-24', warten: async ms => { pausen.push(ms); }, alt: { 'tosca|2026-12-01': { dirigent: 'Alte Hand' }, 'tosca|2027-01-05': { dirigent: 'Alte Hand' } },
        abruf: async url => ({ ok: !url.endsWith('aida'), status: 404, text: async () => '' }),
    });
    assert.deepEqual(Object.keys(abende), ['tosca|2026-12-02', 'tosca|2027-01-05']);
    assert.equal(seiten, 2);
    assert.deepEqual(pausen, [1500]);
});

test('Theater Ulm: Nachdirigat ohne Termine lässt das Pult offen, zwei Namen in einer Rolle auch', () => {
    const team = (aufgabe, ...namen) => namen.map((n, i) => `<div data-v-1><p class="m-0 text-lg font-thin leading-[1.4]" data-v-1>${i ? '' : aufgabe}</p><a href="/x" class="text-lg font-bold">${n}</a></div>`).join('');
    const rolle = (name, ...namen) => `<div class="grid grid-cols-1 gap-1 border-b" data-v-1><span class="pt-4 text-lg">${name}</span><div class="flex flex-col"><!--[-->${namen.map(n => `<div class="flex flex-col gap-1 py-4"><a href="/x">${n}</a><!----></div>`).join('')}<!--]--></div></div>`;
    const seite = (nach) => `${team('Musikalische Leitung', 'GMD Felix Bender')}${team('Regie', 'David Bösch')}${nach}${team('Musikalische Einstudierung', 'A B', 'C D')}
        <h2 class="section-heading">Besetzung</h2><div class="border-t-2">${rolle('Fiordiligi', 'Iida Antola')}${rolle('Tenor', 'Joshua Spink', 'Markus Francke')}</div><div class="flex py-4"><p>Opernchor des Theaters Ulm</p></div></section><h2>Termine</h2>`;
    assert.deepEqual(kurz(serienAbende(ulmProduktion(seite('')), ['2027-01-02'])), { '2027-01-02': ['GMD Felix Bender', 'Fiordiligi: Iida Antola'] });
    assert.deepEqual(kurz(serienAbende(ulmProduktion(seite(team('Nachtdirigat', 'Nikolai Petersen'))), ['2027-01-02'])), { '2027-01-02': [undefined, 'Fiordiligi: Iida Antola'] });
    assert.equal(ulmProduktion(seite('')).team.at(-1).text, 'A B / C D');
});

test('Flensburg: Termine aus dem Hinweisfeld; ohne Termine neben Namen mit Terminen heißt: an keinem davon', () => {
    const name = (n, ...daten) => `<span class="text-nowrap">${n}</span>${daten.length ? `<span> <a tabindex="0" class="fw-bold text-secondary" data-bs-content="\n ${daten.join('\n | ')}\n">(Termine)</a></span>` : ''}`;
    const zeile = (rolle, ...namen) => `<div class=" "><span class="fw-bold">${rolle}</span>\n<span>\n${namen.join(' /\n')}\n</span>\n</div>`;
    const html = `<h2>Besetzung</h2><h3 class="fs-3 mb-4">Leitung</h3>${zeile('Musikalische Leitung:', name('Harish Shankar', '16.01.', '06.02.'), name('Sergi Roca Bru', '26.12.', '06.02.'))}${zeile('Inszenierung:', name('Clara Kalus'))}
        <h3 class="fs-3 mb-4">Mit</h3>${zeile('Rodolfo, Dichter:', name('Dritan Angoni'))}${zeile('Mimi:', name('Małgorzata Rocławska', '26.12.'), name('Frühere Mimi'))}${zeile('', '<span class="text-nowrap">Opernchor</span>, <span class="text-nowrap">Statisterie</span>')}`;
    assert.deepEqual(kurz(serienAbende(flensburgProduktion(html), ['2026-12-18', '2026-12-26', '2027-01-16', '2027-02-06'])), {
        '2026-12-18': [undefined, 'Rodolfo, Dichter: Dritan Angoni'],
        '2026-12-26': ['Sergi Roca Bru', 'Rodolfo, Dichter: Dritan Angoni', 'Mimi: Małgorzata Rocławska'],
        '2027-01-16': ['Harish Shankar', 'Rodolfo, Dichter: Dritan Angoni'],
        '2027-02-06': [undefined, 'Rodolfo, Dichter: Dritan Angoni'],   // beide genannt: offen
    });
});

test('Nordharzer Städtebundtheater: Team und Rollen je Produktion, Orchester und Chor fallen weg', () => {
    const zeile = (art, rolle, ...namen) => `<p><span class="play-detail__${art}-role">${rolle}</span><br/><span class="play-detail__${art}-persons">${namen.map(n => `<strong><a href="/x">${n} </a></strong>`).join('')}</span></p>`;
    const html = zeile('credit', 'Musikalische Leitung', 'Harutyun Muradyan') + zeile('credit', 'Inszenierung', 'Stephanie Schimmer') + zeile('credit', 'Ausstattung', 'Davide Raiola')
        + zeile('cast', 'Berta', 'KS Bettina Pierags') + zeile('cast', 'Samiel', 'N.N.') + zeile('cast', 'Figaro', 'A B', 'C D') + zeile('cast', 'Orchester', 'Harzer Sinfoniker') + zeile('cast', 'Vier Brautjungfern', '');
    const [{ datum, abend }] = serienAbende(harzProduktion(html), ['2027-01-08']);
    assert.deepEqual(abendeOhnePlatzhalter({ [datum]: abend }), { '2027-01-08': { dirigent: 'Harutyun Muradyan', regie: 'Stephanie Schimmer', besetzung: [{ rolle: 'Berta', name: 'Bettina Pierags' }] } });
});

test('Theater Hagen: Cavalleria und Pagliacci teilen eine Seite, jedes Werk bekommt seine Rollen', () => {
    const zeile = (rolle, name = '') => `<li><span class="role">${rolle}</span><span class="actor">${name}<span class="isActor"></span></span></li>`;
    const html = `<ul class="actors">${zeile('Musikalische Leitung', 'Sebastian Lang-Lessing')}${zeile('Inszenierung', 'Pamela Recinella')}${zeile('Kinderchor', 'Caroline Piffka')}${zeile('Mitarbeit Regie', 'Mareike Teichgräber')}</ul>
        <ul class="actors">${zeile('Mit (Cavalleria Rusticana)')}${zeile('Santuzza', 'Serenad Uyar')}${zeile('__________')}${zeile('Mit (I Pagliacci)')}${zeile('Nedda', 'Serenad Uyar')}${zeile('Artist*innen', 'A B')}${zeile('', 'C D')}${zeile('__________', 'Chor des Theaters Hagen')}</ul>`;
    const abende = (werk) => serienAbende(hagenProduktion(html, werk), ['2026-12-27']);
    assert.deepEqual(kurz(abende('cavalleria-rusticana')), { '2026-12-27': ['Sebastian Lang-Lessing', 'Santuzza: Serenad Uyar'] });
    assert.deepEqual(kurz(abende('pagliacci')), { '2026-12-27': ['Sebastian Lang-Lessing', 'Nedda: Serenad Uyar'] });
    assert.equal(abende('pagliacci')[0].abend.regie, 'Pamela Recinella');
});

test('Theater Heidelberg: jeder Name mit seinen Abenden, das Vorstellungsdirigat geht vor', () => {
    const name = (n, ...daten) => `<span class="preview-pople-list__name"><a href="/x">${n}</a>${daten.length ? ` <span class="preview-person-playtimes"><span>(${daten.length} Termine)</span><div class="tooltip"><p>Am</p>${daten.map(d => `<p>${d}</p>`).join('')}</div></span>` : ''}</span>`;
    const zeile = (rolle, ...namen) => `<div class="preview-pople-list"><div class="preview-pople-list__role js-uppercase">\n${rolle} </div><div class="preview-pople-list__names">${namen.join('\n/\n')}\n</div>\n</div>`;
    const html = `<h3>Besetzung</h3>${zeile('Tosca', name('Signe Heiberg', '24.10.2026', '6.12.2026'), name('Indrė Pelakauskaitė', '25.12.2026'))}${zeile('Mesner', name('Jasper Lampe'))}${zeile('Ein Hirtenknabe', name('Lykka Bork'))}
        <h3>Team</h3>${zeile('Musikalische Leitung', name('Mino Marani'))}${zeile('Regie', name('Paul-Georg Dittrich'))}${zeile('Vorstellungsdirigat', name('Mino Marani', '24.10.2026'), name('Dietger Holm', '25.12.2026'))}<footer>Theaterstraße 10, 69117 Heidelberg</footer>`;
    assert.deepEqual(kurz(serienAbende(heidelbergProduktion(html), ['2026-10-24', '2026-12-25', '2027-04-04'])), {
        '2026-10-24': ['Mino Marani', 'Tosca: Signe Heiberg', 'Mesner: Jasper Lampe'],
        '2026-12-25': ['Dietger Holm', 'Tosca: Indrė Pelakauskaitė', 'Mesner: Jasper Lampe'],
        '2027-04-04': [undefined, 'Mesner: Jasper Lampe'],
    });
});

test('Landestheater Coburg: erst der Name, dann die Aufgabe, dann die Termine', () => {
    const li = (inhalt) => `<li class="text-table-entry">\n${inhalt}\n</li>`;
    const kachel = (name, rolle) => `<div>\n<div class="teaser-text b1">${name}</div>\n<div class="margin-top-5 b3">${rolle}</div>\n</div>`;
    const html = `<ul>${li('<p><a href="/x">Tommaso Turchetta</a> <br>(Musikalische Leitung)<br><br><a href="/y">David Preil</a><br>(Dirigat)<br>25.12.2026 und 05.02.2027</p><p></p>')}${li('<p>Philipp Kochheim</p>\n<p>(Inszenierung)</p>')}${li('<p>Chor des Landestheaters Coburg</p>')}</ul></section>
        <section id="section-ensemble"><h2>Ensemble</h2></section><section>${kachel('Maryna Zubko', 'Violetta Valery')}${kachel('Kora Pavelić', 'Annina')}${kachel('Adriana Mileto', 'Annina')}</section>`;
    const abende = serienAbende(coburgProduktion(html), ['2026-12-11', '2026-12-25', '2027-02-05']);
    assert.deepEqual(kurz(abende), {
        '2026-12-11': ['Tommaso Turchetta', 'Violetta Valery: Maryna Zubko'],
        '2026-12-25': ['David Preil', 'Violetta Valery: Maryna Zubko'],
        '2027-02-05': ['David Preil', 'Violetta Valery: Maryna Zubko'],
    });
    assert.equal(abende[0].abend.regie, 'Philipp Kochheim');
});

test('Besetzung je Abend: die Seite des Abends geht vor, sonst die Serie ohne alles, was wechselt', async () => {
    const seiten = {
        'https://example.org/tosca': 'serie',
        'https://example.org/tosca?1': '2027-01-05',
        'https://example.org/tosca?2': 'anderer Abend',
        'https://example.org/tosca?4': '2027-01-08', 'https://example.org/tosca?5': '2027-01-08',
    };
    const geholt = [];
    const lesen = tagesLeser('x', {
        stueck: url => url.replace('/alt/', '/'),
        links: (html, url) => [['2027-01-05', 1], ['2027-01-06', 2], ['2027-01-07', 3], ['2027-01-08', 4], ['2027-01-08', 5]].map(([datum, n]) => ({ datum, url: `${url}?${n}` })),
        tag: (html, { datum }) => (html === datum ? { team: [{ aufgabe: 'Dirigat', text: 'Zweite Hand' }], rollen: [{ aufgabe: 'Tosca', text: 'Anna Eins' }, { aufgabe: 'Mario', text: 'Udo Zwei' }] } : null),
        lesen: () => ({ team: [{ aufgabe: 'Dirigat', text: 'Erste Hand' }], rollen: [{ aufgabe: 'Tosca', text: 'Anna Eins' }, { aufgabe: 'Mario', text: 'Max Eins / Udo Zwei' }] }),
    });
    const { abende, seiten: zahl } = await lesen({
        heute: '2026-12-25', warten: async () => {}, alt: { 'tosca|2026-12-01': { dirigent: 'Alte Hand' } },
        eintraege: [{ werk: 'tosca', haus: 'x', url: 'https://example.org/alt/tosca', termine: ['2026-12-01', '2026-12-02', '2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08'] }],
        abruf: async url => { geholt.push(url); return { ok: url in seiten, status: 404, text: async () => seiten[url] }; },
    });
    const serie = { besetzung: [{ rolle: 'Tosca', name: 'Anna Eins' }] };
    assert.deepEqual(abende, {
        'tosca|2027-01-05': { dirigent: 'Zweite Hand', besetzung: [{ rolle: 'Tosca', name: 'Anna Eins' }, { rolle: 'Mario', name: 'Udo Zwei' }] },
        'tosca|2026-12-02': serie,   // gespielt, keine eigene Seite
        'tosca|2027-01-06': serie,   // die Seite meint einen anderen Abend
        'tosca|2027-01-07': serie,   // HTTP 404
        'tosca|2027-01-08': serie,   // zwei Vorstellungen: offen, welche
    });
    assert.deepEqual(geholt, ['https://example.org/tosca', 'https://example.org/tosca?1', 'https://example.org/tosca?2', 'https://example.org/tosca?3']);
    assert.equal(zahl, 4);
});

test('Koblenz: Namen und Abende in Zeilen ohne Rolle, abgekürzte Termine, zwei Stücke an einem Abend', () => {
    const wer = n => (/^\+/.test(n) ? `<a class="s-cast__role-person" href="/x" aria-label="x">\n${n.slice(1)} </a>` : `<p class="s-cast__role-person">${n}</p>`);
    const zeile = (rolle, ...namen) => `<div class="s-cast__role"><p class="s-cast__role-label">\n${rolle || '&nbsp;'} </p>\n<div class="s-cast__role-persons">${namen.map(wer).join('')}</div></div>`;
    const seite = inhalt => `<p>Besetzung</p><section class="s-cast u-spacing-top--sm"><h2>Besetzung</h2>${inhalt}</section><p>Kontakt</p>`;
    const team = zeile('Musikalische Leitung', 'Sejoon Park') + zeile('Inszenierung', '+Anja Nicklich') + zeile('Puppenbau', 'P B');
    const html = seite(zeile('Hoffmann', '+Tobias Haaks') + zeile('Hermann / Schlémil', '+Christoph Plessers') + zeile('', '08. & 18.10.2026, 02.|08. &  22.11.2026') + zeile('', '+Peter Rembold') + zeile('', '04.|14. & 20.10.2026')
        + zeile('Ein Sänger', 'Piotr Gryniewicki') + zeile('', '+Ingyu Hwang') + zeile('und', '+Melvin Boschat') + zeile('Stimmen von Matrosen', 'alle Beteiligten') + team
        + zeile('Vorstellungsdirigate', 'Sejoon Park') + zeile('', '+Marcus Merkel', '(02. & 04.11.2026)'));
    assert.deepEqual(kurz(serienAbende(koblenzProduktion(html, 'hoffmanns-erzaehlungen'), ['2026-10-08', '2026-10-14', '2026-11-02', '2026-11-30'])), {
        '2026-10-08': ['Sejoon Park', 'Hoffmann: Tobias Haaks', 'Hermann / Schlémil: Christoph Plessers'],
        '2026-10-14': ['Sejoon Park', 'Hoffmann: Tobias Haaks', 'Hermann / Schlémil: Peter Rembold'],
        '2026-11-02': ['Marcus Merkel', 'Hoffmann: Tobias Haaks', 'Hermann / Schlémil: Christoph Plessers'],
        '2026-11-30': ['Sejoon Park', 'Hoffmann: Tobias Haaks'],
    });
    const doppel = seite(`<h3>Dido and Aeneas</h3>${zeile('Dido', '+Danielle Rohr')}${team}<h3>Waiting for you</h3>${zeile('mit', '+Hannah Beutler')}${zeile('Klavier', 'J K')}${zeile('Musikalische Leitung', 'Andere Hand')}`);
    assert.deepEqual(kurz(serienAbende(koblenzProduktion(doppel, 'dido-aeneas'), ['2027-02-13'])), { '2027-02-13': ['Sejoon Park', 'Dido: Danielle Rohr'] });
    // Noch keine Rollen: nur das Team.
    assert.deepEqual(kurz(serienAbende(koblenzProduktion(seite(team), 'macbeth'), ['2027-07-03'])), { '2027-07-03': ['Sejoon Park'] });
});

test('Luzern: Namen mit ihren Abenden; wer daneben ohne Abende steht, ist noch nicht eingeteilt', () => {
    const wer = (n, ...daten) => `<div class="role-persons${daten.length ? ' tooltip' : ''}"><a class="person" href="/x">\n${n.replace(' ', '\n')}</a><button type="button"><span class="sr-only">Show activity dates of ${n}</span></button></div>${daten.length ? `<span class="numeric date-detail"><span>(</span>${daten.map(d => `<span class="person-activity-date in-future">${d}</span>`).join('<span> / </span>')}<span>)</span></span>` : ''}`;
    const zeile = (rolle, ...namen) => `<li class="cast-row">\n${rolle} –\n${namen.join(' / ')}</li>`;
    const html = `<ul class="production-crew-list">${zeile('Musikalische Leitung', wer('Jonathan Bloxham', '28.02.2027', '04.03.2027'), wer('Paul-Boris Kertsman'))}${zeile('Regie', wer('Philipp Rosendahl'))}</ul>
        <ul class="production-cast-list">${zeile('Holländer', wer('André Baleiro', '04.03.2027'), wer('Egils Siliņš', '28.02.2027', '12.03.2027'))}${zeile('Daland, norwegischer Seefahrer', wer('Rueben Mbonambi'))}<li class="cast-row">Opernchor Luzerner Theater</li></ul>`;
    const abende = serienAbende(luzernProduktion(html), ['2027-02-28', '2027-03-04', '2027-03-12']);
    assert.deepEqual(kurz(abende), {
        '2027-02-28': ['Jonathan Bloxham', 'Holländer: Egils Siliņš', 'Daland, norwegischer Seefahrer: Rueben Mbonambi'],
        '2027-03-04': ['Jonathan Bloxham', 'Holländer: André Baleiro', 'Daland, norwegischer Seefahrer: Rueben Mbonambi'],
        '2027-03-12': [undefined, 'Holländer: Egils Siliņš', 'Daland, norwegischer Seefahrer: Rueben Mbonambi'],
    });
    assert.equal(abende[0].abend.regie, 'Philipp Rosendahl');
});

// Aachen, Trier und Meiningen: der Leser des Hauses mit nachgebauten Seiten.
const einAbend = (haus, url, seiten, termine) => LESER[haus].lesen({
    heute: '2026-12-25', warten: async () => {}, eintraege: [{ werk: 'w', haus, url, termine }],
    abruf: async u => ({ ok: u in seiten, status: 404, text: async () => seiten[u] }),
}).then(({ abende }) => abende);

test('Aachen: Team und Rollen durch eine leere Zeile getrennt; die Seite des Abends nennt den anderen Dirigenten', async () => {
    const zeile = (rolle, name) => `<div class="border-bottom py-1">\n<span class="fw-semibold">${rolle}</span>\n${name}</div>`;
    const seite = (dirigent, wann = '') => `<base href="https://www.theateraachen.de/de/" /><div class="border-bottom py-1"><span class="fw-semibold">Ort</span> Großes Haus</div>
        <h2 class="fs-4"><span class="text-uppercase">Besetzung</span>${wann}</h2>${zeile('Musikalische Leitung', `<a href="x">${dirigent}</a>`)}${zeile('Regie und Bühne', 'Michiel Dijkema')}<div class="border-bottom py-1"><br /></div>
        ${zeile('Chor', 'Opernchor Aachen')}</div><div class="border-top">${zeile('Sylva Varescu', 'Larisa Akbari')}${zeile('Notar', 'A B / C D')}
        <h2 class="fs-4">Termine</h2><a href="./produktionen/x.html?ID_Vorstellung=1426" class="x">\nSa, 09.01.27</a><a href="./produktionen/x.html?ID_Vorstellung=1426">19:00</a><a href="./produktionen/anderes.html?ID_Vorstellung=9">So, 10.01.27</a>`;
    const url = 'https://www.theateraachen.de/de/produktionen/x.html';
    assert.deepEqual(vorstellungsLinks(seite('A B'), url), [{ datum: '2027-01-09', url: `${url}?ID_Vorstellung=1426` }]);
    const besetzung = [{ rolle: 'Sylva Varescu', name: 'Larisa Akbari' }];
    assert.deepEqual(await einAbend('theater-aachen', url, { [url]: seite('Levente Török'), [`${url}?ID_Vorstellung=1426`]: seite('Mateo Peñaloza Cecconi', ' <span class="fs-6">am 09.01.27, 19:00&nbsp;Uhr</span>') }, ['2026-12-01', '2027-01-09']), {
        'w|2027-01-09': { dirigent: 'Mateo Peñaloza Cecconi', regie: 'Michiel Dijkema', besetzung },
        'w|2026-12-01': { regie: 'Michiel Dijkema', besetzung },   // zwei Dirigenten: offen
    });
    assert.deepEqual(aachenProduktion('<p>Die tagesaktuelle Besetzung</p>'), { team: [], rollen: [] });
});

test('Trier: Datum im aria-label und in der Überschrift, „a. G.“ gehört nicht zum Namen', async () => {
    const zeile = (rolle, ...namen) => `<div class="function_person mb-2">\n<span class="function ">${rolle}</span>\n<span class="person">${namen.map(n => `<span class="fw-bold">${n}</a></a>`).join(' / ')}</span></div>`;
    const seite = (wann, haensel) => `<base href="https://www.theater-trier.de/" /><h2 class="mb-3">Leitung ${wann}</h2>${zeile('Musikalische Leitung', 'GMD Jochem Hochstenbach')}${zeile('Inszenierung/Choreografie/Raum', 'Fernando Melo')}
        <h2 class="mb-3 fs-5">Besetzung ${wann}\n</h2>${zeile('Hänsel', haensel)}${zeile('Gretel', 'Lara Rieken')}<div class="function_person">Opernchor</div><h2 class="fs-5">Die nächsten Termine</h2>
        <a class="b" href="./produktionen/x.html?ID_Vorstellung=17" aria-label="Mehr Infos zu L'Orfeo (29.12.26)">Infos</a>`;
    const url = 'https://www.theater-trier.de/produktionen/x.html';
    const am = '<span class="fs-8"> am Di <span class="nowrap">29.12.<span class="d-none">2026</span><span class="d-xxl-none">26</span></span></span>';
    assert.deepEqual(abendeOhnePlatzhalter(await einAbend('theater-trier', url, { [url]: seite('', 'A B / C D'), [`${url}?ID_Vorstellung=17`]: seite(am, 'Zuzana Petrasová a. G.') }, ['2026-12-29'])), {
        'w|2026-12-29': { dirigent: 'Jochem Hochstenbach', regie: 'Fernando Melo', besetzung: [{ rolle: 'Hänsel', name: 'Zuzana Petrasová' }, { rolle: 'Gretel', name: 'Lara Rieken' }] },
    });
    assert.deepEqual(trierProduktion('').rollen, []);
});

test('Meiningen: Tagesbesetzung mit Dirigent; ohne sie bleibt das Dirigat offen', async () => {
    const zeile = (rolle, namen) => `<p>\n<span class="function">${rolle}: </span>\n<span class="person">${namen}</span>\n</p>`;
    const seite = (kopf, dirigent, fasolt) => `<base href="https://www.staatstheater-meiningen.de/" />${zeile('Musikalische Leitung', 'Eric Staiger')}${zeile('Regie, Bühne, Kostüme', 'Markus Lüpertz')}
        <div class="pageContainerWrapper besetzung "><h2 class="inline">${kopf}<div>${dirigent}${zeile('Anhilte, <span class="fw-normal">seine Frau</span>', 'Elke  Büchner')}${zeile('Fasolt', fasolt)}${zeile('Es spielt die', 'Meininger Hofkapelle')}</div>
        <h2>Termine</h2><a href="./produktionen/x.html?ID_Vorstellung=11486&amp;m=615"><div class="day">\n14.02.27\n</div></a><a href="./produktionen/x.html?ID_Vorstellung=11487&amp;m=615"><div class="day">29.03.27</div></a>`;
    const url = 'https://www.staatstheater-meiningen.de/produktionen/x.html?m=615';
    const tag = 'https://www.staatstheater-meiningen.de/produktionen/x.html?ID_Vorstellung=11486&m=615';
    const wechsel = '<a href="x">Keith Klein</a>/<a href="y">Mark Hightower</a>';
    const abende = await einAbend('staatstheater-meiningen', url, {
        [url]: seite('Besetzung</h2> <span class="besetzungsDate">(Um die Besetzung eines bestimmten Tages …)</span>', '', wechsel),
        [tag]: seite('Tagesbesetzung</h2> <span class="besetzungsDate">(14.02.2027, 18:00)</span>', zeile('Musikalische Leitung der Vorstellung', 'Killian Farrell'), '<a href="x">Keith Klein</a>'),
    }, ['2027-02-14', '2027-03-29']);
    const frau = { rolle: 'Anhilte, seine Frau', name: 'Elke Büchner' };
    assert.deepEqual(abende, {
        'w|2027-02-14': { dirigent: 'Killian Farrell', regie: 'Markus Lüpertz', besetzung: [frau, { rolle: 'Fasolt', name: 'Keith Klein' }] },
        'w|2027-03-29': { regie: 'Markus Lüpertz', besetzung: [frau] },
    });
    assert.deepEqual(meiningenProduktion('').team, []);
});

test('St. Gallen: Standardbesetzung und Auswahl der Abende, die Seite eines Abends nennt nur, wer singt', async () => {
    const zeile = text => `<div class="productioncastandcrew__item">${text}</div>`;
    const seite = (id, ramiro) => `<div class="productioncastandcrew__dayselector js-marker-cast-selector" data-production="434" data-performance="${id}" data-baselink="/programm/a-z/cenerentola/"><select>
        <option value="0">Standardbesetzung</option><option value="3781">27.12.2026 19:00 - 22:10</option></select></div>
        <div class="productioncastandcrew__header">Leitung</div>${zeile('Musikalische Leitung: <a href="x">Pietro Rizzo</a>')}${zeile('Inszenierung: Anna Bernreitner')}
        <div class="productioncastandcrew__header">Besetzung</div>${zeile(`Don Ramiro: ${ramiro}`)}${zeile('Desdemona: Sylvia D&#39;Eramo')}${zeile('Hammerklavier: Roberto Forno')}${zeile('Herrenchor des Theaters St.Gallen, Sinfonieorchester')}`;
    const beide = '<a href="x">Omar Mancini</a>/<a href="y">Patrick Kabongo</a>';
    assert.deepEqual(stGallenAbende(seite(0, beide)), [{ datum: '2026-12-27', id: '3781', url: 'https://www.konzertundtheater.ch/programm/kalender/cenerentola/3781/' }]);
    assert.equal(stGallenTag(seite(0, beide), { id: '3781' }), null);
    assert.equal(stGallenProduktion(seite(0, beide)).rollen[0].text, 'Omar Mancini / Patrick Kabongo');
    const basis = 'https://www.konzertundtheater.ch/programm/';
    assert.deepEqual(await einAbend('theater-st-gallen', `${basis}kalender/cenerentola/3770/`, { [`${basis}a-z/cenerentola/`]: seite(0, beide), [`${basis}kalender/cenerentola/3781/`]: seite(3781, 'Patrick Kabongo') }, ['2026-12-05', '2026-12-27']), {
        'w|2026-12-27': { dirigent: 'Pietro Rizzo', regie: 'Anna Bernreitner', besetzung: [{ rolle: 'Don Ramiro', name: 'Patrick Kabongo' }, { rolle: 'Desdemona', name: "Sylvia D'Eramo" }] },
        'w|2026-12-05': { dirigent: 'Pietro Rizzo', regie: 'Anna Bernreitner', besetzung: [{ rolle: 'Desdemona', name: "Sylvia D'Eramo" }] },
    });
});
