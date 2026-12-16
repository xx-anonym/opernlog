// Erzeugt von tests/werkzeug/mailvorlagen.mjs aus src/data/operas.js und
// src/data/operaHouses.js – NICHT von Hand bearbeiten, sondern neu erzeugen.
// Für Saisonrückblick und Monatsmail (felder.js, monat.js): die Datenbank
// kennt nur Kennungen.

export const KATALOG = {
 "werke": {
  "adriana-lecouvreur": "Adriana Lecouvreur",
  "aida": "Aida",
  "akhnaten": "Akhnaten",
  "alcina": "Alcina",
  "andrea-chenier": "Andrea Chénier",
  "arabella": "Arabella",
  "ariadne-naxos": "Ariadne auf Naxos",
  "barbiere": "Il barbiere di Siviglia",
  "bassariden": "Die Bassariden",
  "blaubart": "Herzog Blaubarts Burg",
  "boris-godunow": "Boris Godunow",
  "capriccio": "Capriccio",
  "carmen": "Carmen",
  "cavalleria-rusticana": "Cavalleria rusticana",
  "cenerentola": "La Cenerentola",
  "clemenza-di-tito": "La clemenza di Tito",
  "cosi-fan-tutte": "Così fan tutte",
  "csardasfuerstin": "Die Csárdásfürstin",
  "daphne": "Daphne",
  "dialogues-carmelites": "Dialogues des Carmélites",
  "dido-aeneas": "Dido and Aeneas",
  "doctor-atomic": "Doctor Atomic",
  "don-carlos": "Don Carlos",
  "don-giovanni": "Don Giovanni",
  "don-pasquale": "Don Pasquale",
  "einstein-on-the-beach": "Einstein on the Beach",
  "elektra": "Elektra",
  "elisir": "L'elisir d'amore",
  "entfuehrung": "Die Entführung aus dem Serail",
  "eugen-onegin": "Eugen Onegin",
  "falstaff": "Falstaff",
  "fanciulla-del-west": "La fanciulla del West",
  "faust": "Faust",
  "fidelio": "Fidelio",
  "fledermaus": "Die Fledermaus",
  "fliegender-hollaender": "Der fliegende Holländer",
  "forza-del-destino": "La forza del destino",
  "frau-ohne-schatten": "Die Frau ohne Schatten",
  "freischuetz": "Der Freischütz",
  "fuerst-igor": "Fürst Igor",
  "gianni-schicchi": "Gianni Schicchi",
  "giulio-cesare": "Giulio Cesare in Egitto",
  "guglielmo-tell": "Guillaume Tell",
  "haensel-gretel": "Hänsel und Gretel",
  "hoffmanns-erzaehlungen": "Hoffmanns Erzählungen",
  "i-puritani": "I puritani",
  "idomeneo": "Idomeneo",
  "il-tabarro": "Il tabarro",
  "il-trovatore": "Il Trovatore",
  "intermezzo": "Intermezzo",
  "iphigenie-tauride": "Iphigénie en Tauride",
  "jenufa": "Jenůfa",
  "katja-kabanova": "Katja Kabanová",
  "la-boheme": "La Bohème",
  "la-gioconda": "La Gioconda",
  "la-sonnambula": "La sonnambula",
  "la-traviata": "La Traviata",
  "lady-macbeth": "Lady Macbeth von Mzensk",
  "land-des-laechelns": "Das Land des Lächelns",
  "les-troyens": "Les Troyens",
  "liebe-drei-orangen": "Die Liebe zu den drei Orangen",
  "lohengrin": "Lohengrin",
  "lucia": "Lucia di Lammermoor",
  "lulu": "Lulu",
  "lustige-witwe": "Die lustige Witwe",
  "macbeth": "Macbeth",
  "madama-butterfly": "Madama Butterfly",
  "mahagonny": "Aufstieg und Fall der Stadt Mahagonny",
  "manon": "Manon",
  "manon-lescaut": "Manon Lescaut",
  "marnie": "Marnie",
  "martha": "Martha",
  "mefistofele": "Mefistofele",
  "meistersinger": "Die Meistersinger von Nürnberg",
  "midsummer-nights-dream": "A Midsummer Night's Dream",
  "nabucco": "Nabucco",
  "nixon-in-china": "Nixon in China",
  "norma": "Norma",
  "nozze-di-figaro": "Le nozze di Figaro",
  "oberon": "Oberon",
  "orfeo": "L'Orfeo",
  "orfeo-euridice": "Orfeo ed Euridice",
  "otello": "Otello",
  "pagliacci": "Pagliacci",
  "parsifal": "Parsifal",
  "pelleas": "Pelléas et Mélisande",
  "perlenfischer": "Les pêcheurs de perles",
  "peter-grimes": "Peter Grimes",
  "pique-dame": "Pique Dame",
  "poppea": "L'incoronazione di Poppea",
  "porgy-bess": "Porgy and Bess",
  "rake-progress": "The Rake's Progress",
  "rigoletto": "Rigoletto",
  "rinaldo": "Rinaldo",
  "ring-goetterdaemmerung": "Götterdämmerung",
  "ring-rheingold": "Das Rheingold",
  "ring-siegfried": "Siegfried",
  "ring-walkuere": "Die Walküre",
  "rosenkavalier": "Der Rosenkavalier",
  "rusalka": "Rusalka",
  "salome": "Salome",
  "samson-dalila": "Samson et Dalila",
  "satyagraha": "Satyagraha",
  "schlaue-fuechslein": "Das schlaue Füchslein",
  "simon-boccanegra": "Simon Boccanegra",
  "soldaten": "Die Soldaten",
  "suor-angelica": "Suor Angelica",
  "tannhaeuser": "Tannhäuser",
  "tosca": "Tosca",
  "tote-stadt": "Die tote Stadt",
  "tristan": "Tristan und Isolde",
  "turandot": "Turandot",
  "turn-of-screw": "The Turn of the Screw",
  "un-ballo-in-maschera": "Un ballo in maschera",
  "undine": "Undine",
  "verkaufte-braut": "Die verkaufte Braut",
  "werther": "Werther",
  "wildschuetz": "Der Wildschütz",
  "wozzeck": "Wozzeck",
  "written-on-skin": "Written on Skin",
  "zar-zimmermann": "Zar und Zimmermann",
  "zauberflote": "Die Zauberflöte"
 },
 "haeuser": {
  "anhaltisches-theater": "Anhaltisches Theater",
  "badisches-staatstheater": "Badisches Staatstheater",
  "bayerische-staatsoper": "Bayerische Staatsoper",
  "buehne-baden": "Bühne Baden",
  "buehnen-bern": "Bühnen Bern",
  "deutsche-oper-am-rhein": "Deutsche Oper am Rhein",
  "deutsche-oper-berlin": "Deutsche Oper Berlin",
  "dnt-weimar": "Deutsches Nationaltheater Weimar",
  "felsenreitschule": "Felsenreitschule",
  "festspielhaus-baden-baden": "Festspielhaus Baden-Baden",
  "festspielhaus-bayreuth": "Bayreuther Festspielhaus",
  "festspielhaus-bregenz": "Festspielhaus Bregenz",
  "festspielhaus-erl": "Festspielhaus Erl",
  "gaertnerplatztheater": "Staatstheater am Gärtnerplatz",
  "grand-theatre-geneve": "Grand Théâtre de Genève",
  "grosses-festspielhaus": "Großes Festspielhaus",
  "hamburgische-staatsoper": "Hamburgische Staatsoper",
  "haus-fuer-mozart": "Haus für Mozart",
  "komische-oper-berlin": "Komische Oper Berlin",
  "landesbuehnen-sachsen": "Landesbühnen Sachsen",
  "landestheater-coburg": "Landestheater Coburg",
  "landestheater-detmold": "Landestheater Detmold",
  "lehar-festival-bad-ischl": "Lehár Festival Bad Ischl",
  "mecklenburgisches-staatstheater": "Mecklenburgisches Staatstheater",
  "musiktheater-im-revier": "Musiktheater im Revier",
  "musiktheater-linz": "Musiktheater Linz",
  "nationaltheater-mannheim": "Nationaltheater Mannheim",
  "niedersaechsische-staatsoper": "Staatsoper Hannover",
  "nordharzer-staedtebundtheater": "Nordharzer Städtebundtheater",
  "oldenburgisches-staatstheater": "Oldenburgisches Staatstheater",
  "oper-burg-gars": "Oper Burg Gars",
  "oper-chemnitz": "Oper Chemnitz",
  "oper-dortmund": "Oper Dortmund",
  "oper-frankfurt": "Oper Frankfurt",
  "oper-graz": "Oper Graz",
  "oper-halle": "Oper Halle",
  "oper-im-steinbruch-st-margarethen": "Oper im Steinbruch St. Margarethen",
  "oper-klosterneuburg": "Oper Klosterneuburg",
  "oper-koeln": "Oper Köln",
  "oper-leipzig": "Oper Leipzig",
  "opera-de-lausanne": "Opéra de Lausanne",
  "opernhaus-zuerich": "Opernhaus Zürich",
  "passionsspielhaus-erl": "Passionsspielhaus Erl",
  "pfalztheater": "Pfalztheater Kaiserslautern",
  "saarlaendisches-staatstheater": "Saarländisches Staatstheater",
  "salzburger-landestheater": "Salzburger Landestheater",
  "schlosstheater-schoenbrunn": "Schlosstheater Schönbrunn",
  "seebuehne-bregenz": "Seebühne Bregenz",
  "seefestspiele-moerbisch": "Seefestspiele Mörbisch",
  "semperoper": "Semperoper",
  "staatsoper-berlin": "Staatsoper Unter den Linden",
  "staatstheater-braunschweig": "Staatstheater Braunschweig",
  "staatstheater-cottbus": "Staatstheater Cottbus",
  "staatstheater-darmstadt": "Staatstheater Darmstadt",
  "staatstheater-kassel": "Staatstheater Kassel",
  "staatstheater-mainz": "Staatstheater Mainz",
  "staatstheater-nuernberg": "Staatstheater Nürnberg",
  "staatstheater-stuttgart": "Staatsoper Stuttgart",
  "stadttheater-klagenfurt": "Stadttheater Klagenfurt",
  "theater-aachen": "Theater Aachen",
  "theater-an-der-wien": "Theater an der Wien",
  "theater-augsburg": "Staatstheater Augsburg",
  "theater-basel": "Theater Basel",
  "theater-bonn": "Theater Bonn",
  "theater-bremen": "Theater Bremen",
  "theater-bremerhaven": "Stadttheater Bremerhaven",
  "theater-erfurt": "Theater Erfurt",
  "theater-essen": "Aalto-Theater",
  "theater-flensburg": "Schleswig-Holsteinisches Landestheater",
  "theater-freiburg": "Theater Freiburg",
  "theater-gera-altenburg": "Theater Altenburg Gera",
  "theater-giessen": "Stadttheater Gießen",
  "theater-hagen": "Theater Hagen",
  "theater-heidelberg": "Theater Heidelberg",
  "theater-kiel": "Theater Kiel",
  "theater-krefeld-mg": "Theater Krefeld und Mönchengladbach",
  "theater-luebeck": "Theater Lübeck",
  "theater-magdeburg": "Theater Magdeburg",
  "theater-nordhausen": "Theater Nordhausen / Loh-Orchester Sondershausen",
  "theater-osnabrueck": "Theater Osnabrück",
  "theater-passau": "Landestheater Niederbayern",
  "theater-regensburg": "Theater Regensburg",
  "theater-rostock": "Volkstheater Rostock",
  "theater-st-gallen": "Theater St. Gallen",
  "theater-trier": "Theater Trier",
  "theater-ulm": "Theater Ulm",
  "theater-vorpommern": "Theater Vorpommern",
  "theater-wuppertal": "Oper Wuppertal",
  "tiroler-landestheater": "Tiroler Landestheater",
  "volksoper-wien": "Volksoper Wien",
  "wiener-kammeroper": "Wiener Kammeroper",
  "wiener-staatsoper": "Wiener Staatsoper",
  "wuerttembergische-staatstheater": "Staatstheater Wiesbaden"
 },
 "komponisten": {
  "adriana-lecouvreur": "Francesco Cilea",
  "aida": "Giuseppe Verdi",
  "akhnaten": "Philip Glass",
  "alcina": "Georg Friedrich Händel",
  "andrea-chenier": "Umberto Giordano",
  "arabella": "Richard Strauss",
  "ariadne-naxos": "Richard Strauss",
  "barbiere": "Gioachino Rossini",
  "bassariden": "Hans Werner Henze",
  "blaubart": "Béla Bartók",
  "boris-godunow": "Modest Mussorgsky",
  "capriccio": "Richard Strauss",
  "carmen": "Georges Bizet",
  "cavalleria-rusticana": "Pietro Mascagni",
  "cenerentola": "Gioachino Rossini",
  "clemenza-di-tito": "Wolfgang Amadeus Mozart",
  "cosi-fan-tutte": "Wolfgang Amadeus Mozart",
  "csardasfuerstin": "Emmerich Kálmán",
  "daphne": "Richard Strauss",
  "dialogues-carmelites": "Francis Poulenc",
  "dido-aeneas": "Henry Purcell",
  "doctor-atomic": "John Adams",
  "don-carlos": "Giuseppe Verdi",
  "don-giovanni": "Wolfgang Amadeus Mozart",
  "don-pasquale": "Gaetano Donizetti",
  "einstein-on-the-beach": "Philip Glass",
  "elektra": "Richard Strauss",
  "elisir": "Gaetano Donizetti",
  "entfuehrung": "Wolfgang Amadeus Mozart",
  "eugen-onegin": "Pjotr Iljitsch Tschaikowsky",
  "falstaff": "Giuseppe Verdi",
  "fanciulla-del-west": "Giacomo Puccini",
  "faust": "Charles Gounod",
  "fidelio": "Ludwig van Beethoven",
  "fledermaus": "Johann Strauss II",
  "fliegender-hollaender": "Richard Wagner",
  "forza-del-destino": "Giuseppe Verdi",
  "frau-ohne-schatten": "Richard Strauss",
  "freischuetz": "Carl Maria von Weber",
  "fuerst-igor": "Alexander Borodin",
  "gianni-schicchi": "Giacomo Puccini",
  "giulio-cesare": "Georg Friedrich Händel",
  "guglielmo-tell": "Gioachino Rossini",
  "haensel-gretel": "Engelbert Humperdinck",
  "hoffmanns-erzaehlungen": "Jacques Offenbach",
  "i-puritani": "Vincenzo Bellini",
  "idomeneo": "Wolfgang Amadeus Mozart",
  "il-tabarro": "Giacomo Puccini",
  "il-trovatore": "Giuseppe Verdi",
  "intermezzo": "Richard Strauss",
  "iphigenie-tauride": "Christoph Willibald Gluck",
  "jenufa": "Leoš Janáček",
  "katja-kabanova": "Leoš Janáček",
  "la-boheme": "Giacomo Puccini",
  "la-gioconda": "Amilcare Ponchielli",
  "la-sonnambula": "Vincenzo Bellini",
  "la-traviata": "Giuseppe Verdi",
  "lady-macbeth": "Dmitri Schostakowitsch",
  "land-des-laechelns": "Franz Lehár",
  "les-troyens": "Hector Berlioz",
  "liebe-drei-orangen": "Sergej Prokofjew",
  "lohengrin": "Richard Wagner",
  "lucia": "Gaetano Donizetti",
  "lulu": "Alban Berg",
  "lustige-witwe": "Franz Lehár",
  "macbeth": "Giuseppe Verdi",
  "madama-butterfly": "Giacomo Puccini",
  "mahagonny": "Kurt Weill",
  "manon": "Jules Massenet",
  "manon-lescaut": "Giacomo Puccini",
  "marnie": "Nico Muhly",
  "martha": "Friedrich von Flotow",
  "mefistofele": "Arrigo Boito",
  "meistersinger": "Richard Wagner",
  "midsummer-nights-dream": "Benjamin Britten",
  "nabucco": "Giuseppe Verdi",
  "nixon-in-china": "John Adams",
  "norma": "Vincenzo Bellini",
  "nozze-di-figaro": "Wolfgang Amadeus Mozart",
  "oberon": "Carl Maria von Weber",
  "orfeo": "Claudio Monteverdi",
  "orfeo-euridice": "Christoph Willibald Gluck",
  "otello": "Giuseppe Verdi",
  "pagliacci": "Ruggero Leoncavallo",
  "parsifal": "Richard Wagner",
  "pelleas": "Claude Debussy",
  "perlenfischer": "Georges Bizet",
  "peter-grimes": "Benjamin Britten",
  "pique-dame": "Pjotr Iljitsch Tschaikowsky",
  "poppea": "Claudio Monteverdi",
  "porgy-bess": "George Gershwin",
  "rake-progress": "Igor Strawinsky",
  "rigoletto": "Giuseppe Verdi",
  "rinaldo": "Georg Friedrich Händel",
  "ring-goetterdaemmerung": "Richard Wagner",
  "ring-rheingold": "Richard Wagner",
  "ring-siegfried": "Richard Wagner",
  "ring-walkuere": "Richard Wagner",
  "rosenkavalier": "Richard Strauss",
  "rusalka": "Antonín Dvořák",
  "salome": "Richard Strauss",
  "samson-dalila": "Camille Saint-Saëns",
  "satyagraha": "Philip Glass",
  "schlaue-fuechslein": "Leoš Janáček",
  "simon-boccanegra": "Giuseppe Verdi",
  "soldaten": "Bernd Alois Zimmermann",
  "suor-angelica": "Giacomo Puccini",
  "tannhaeuser": "Richard Wagner",
  "tosca": "Giacomo Puccini",
  "tote-stadt": "Erich Wolfgang Korngold",
  "tristan": "Richard Wagner",
  "turandot": "Giacomo Puccini",
  "turn-of-screw": "Benjamin Britten",
  "un-ballo-in-maschera": "Giuseppe Verdi",
  "undine": "Albert Lortzing",
  "verkaufte-braut": "Bedřich Smetana",
  "werther": "Jules Massenet",
  "wildschuetz": "Albert Lortzing",
  "wozzeck": "Alban Berg",
  "written-on-skin": "George Benjamin",
  "zar-zimmermann": "Albert Lortzing",
  "zauberflote": "Wolfgang Amadeus Mozart"
 },
 "orte": {
  "anhaltisches-theater": [
   51.836,
   12.235,
   "Dessau"
  ],
  "badisches-staatstheater": [
   48.9975,
   8.4045,
   "Karlsruhe"
  ],
  "bayerische-staatsoper": [
   48.1397,
   11.5794,
   "München"
  ],
  "buehne-baden": [
   48.0073,
   16.233,
   "Baden bei Wien"
  ],
  "buehnen-bern": [
   46.949,
   7.447,
   "Bern"
  ],
  "deutsche-oper-am-rhein": [
   51.227,
   6.776,
   "Düsseldorf / Duisburg"
  ],
  "deutsche-oper-berlin": [
   52.5121,
   13.3092,
   "Berlin"
  ],
  "dnt-weimar": [
   50.98,
   11.327,
   "Weimar"
  ],
  "felsenreitschule": [
   47.8006,
   13.0424,
   "Salzburg"
  ],
  "festspielhaus-baden-baden": [
   48.7669,
   8.2323,
   "Baden-Baden"
  ],
  "festspielhaus-bayreuth": [
   49.9578,
   11.5803,
   "Bayreuth"
  ],
  "festspielhaus-bregenz": [
   47.5063,
   9.7428,
   "Bregenz"
  ],
  "festspielhaus-erl": [
   47.6866,
   12.1812,
   "Erl"
  ],
  "gaertnerplatztheater": [
   48.13,
   11.5751,
   "München"
  ],
  "grand-theatre-geneve": [
   46.201,
   6.143,
   "Genf"
  ],
  "grosses-festspielhaus": [
   47.8003,
   13.0429,
   "Salzburg"
  ],
  "hamburgische-staatsoper": [
   53.5566,
   9.9887,
   "Hamburg"
  ],
  "haus-fuer-mozart": [
   47.8,
   13.0435,
   "Salzburg"
  ],
  "komische-oper-berlin": [
   52.5158,
   13.3865,
   "Berlin"
  ],
  "landesbuehnen-sachsen": [
   51.105,
   13.642,
   "Radebeul"
  ],
  "landestheater-coburg": [
   50.2588,
   10.966,
   "Coburg"
  ],
  "landestheater-detmold": [
   51.937,
   8.879,
   "Detmold"
  ],
  "lehar-festival-bad-ischl": [
   47.7124,
   13.6232,
   "Bad Ischl"
  ],
  "mecklenburgisches-staatstheater": [
   53.627,
   11.4152,
   "Schwerin"
  ],
  "musiktheater-im-revier": [
   51.51,
   7.098,
   "Gelsenkirchen"
  ],
  "musiktheater-linz": [
   48.2965,
   14.2931,
   "Linz"
  ],
  "nationaltheater-mannheim": [
   49.4894,
   8.4795,
   "Mannheim"
  ],
  "niedersaechsische-staatsoper": [
   52.376,
   9.7405,
   "Hannover"
  ],
  "nordharzer-staedtebundtheater": [
   51.896,
   11.048,
   "Halberstadt / Quedlinburg"
  ],
  "oldenburgisches-staatstheater": [
   53.14,
   8.213,
   "Oldenburg"
  ],
  "oper-burg-gars": [
   48.5985,
   15.654,
   "Gars am Kamp"
  ],
  "oper-chemnitz": [
   50.836,
   12.928,
   "Chemnitz"
  ],
  "oper-dortmund": [
   51.517,
   7.46,
   "Dortmund"
  ],
  "oper-frankfurt": [
   50.1078,
   8.6725,
   "Frankfurt am Main"
  ],
  "oper-graz": [
   47.0716,
   15.4445,
   "Graz"
  ],
  "oper-halle": [
   51.483,
   11.972,
   "Halle (Saale)"
  ],
  "oper-im-steinbruch-st-margarethen": [
   47.7767,
   16.6197,
   "St. Margarethen im Burgenland"
  ],
  "oper-klosterneuburg": [
   48.3055,
   16.3253,
   "Klosterneuburg"
  ],
  "oper-koeln": [
   50.9384,
   6.9497,
   "Köln"
  ],
  "oper-leipzig": [
   51.339,
   12.3805,
   "Leipzig"
  ],
  "opera-de-lausanne": [
   46.521,
   6.634,
   "Lausanne"
  ],
  "opernhaus-zuerich": [
   47.365,
   8.546,
   "Zürich"
  ],
  "passionsspielhaus-erl": [
   47.6873,
   12.1826,
   "Erl"
  ],
  "pfalztheater": [
   49.443,
   7.769,
   "Kaiserslautern"
  ],
  "saarlaendisches-staatstheater": [
   49.233,
   6.997,
   "Saarbrücken"
  ],
  "salzburger-landestheater": [
   47.8046,
   13.0448,
   "Salzburg"
  ],
  "schlosstheater-schoenbrunn": [
   48.1846,
   16.3122,
   "Wien"
  ],
  "seebuehne-bregenz": [
   47.507,
   9.7444,
   "Bregenz"
  ],
  "seefestspiele-moerbisch": [
   47.738,
   16.6595,
   "Mörbisch am See"
  ],
  "semperoper": [
   51.0543,
   13.7351,
   "Dresden"
  ],
  "staatsoper-berlin": [
   52.517,
   13.3958,
   "Berlin"
  ],
  "staatstheater-braunschweig": [
   52.264,
   10.531,
   "Braunschweig"
  ],
  "staatstheater-cottbus": [
   51.7565,
   14.3268,
   "Cottbus"
  ],
  "staatstheater-darmstadt": [
   49.8697,
   8.6435,
   "Darmstadt"
  ],
  "staatstheater-kassel": [
   51.3123,
   9.4948,
   "Kassel"
  ],
  "staatstheater-mainz": [
   50,
   8.272,
   "Mainz"
  ],
  "staatstheater-nuernberg": [
   49.4472,
   11.0797,
   "Nürnberg"
  ],
  "staatstheater-stuttgart": [
   48.7808,
   9.1837,
   "Stuttgart"
  ],
  "stadttheater-klagenfurt": [
   46.6262,
   14.3115,
   "Klagenfurt"
  ],
  "theater-aachen": [
   50.774,
   6.09,
   "Aachen"
  ],
  "theater-an-der-wien": [
   48.1983,
   16.363,
   "Wien"
  ],
  "theater-augsburg": [
   48.3707,
   10.8983,
   "Augsburg"
  ],
  "theater-basel": [
   47.554,
   7.59,
   "Basel"
  ],
  "theater-bonn": [
   50.741,
   7.103,
   "Bonn"
  ],
  "theater-bremen": [
   53.074,
   8.814,
   "Bremen"
  ],
  "theater-bremerhaven": [
   53.544,
   8.582,
   "Bremerhaven"
  ],
  "theater-erfurt": [
   50.98,
   11.018,
   "Erfurt"
  ],
  "theater-essen": [
   51.452,
   7.009,
   "Essen"
  ],
  "theater-flensburg": [
   54.783,
   9.434,
   "Flensburg / Rendsburg"
  ],
  "theater-freiburg": [
   47.997,
   7.848,
   "Freiburg"
  ],
  "theater-gera-altenburg": [
   50.879,
   12.08,
   "Gera / Altenburg"
  ],
  "theater-giessen": [
   50.586,
   8.679,
   "Gießen"
  ],
  "theater-hagen": [
   51.36,
   7.47,
   "Hagen"
  ],
  "theater-heidelberg": [
   49.411,
   8.705,
   "Heidelberg"
  ],
  "theater-kiel": [
   54.322,
   10.135,
   "Kiel"
  ],
  "theater-krefeld-mg": [
   51.335,
   6.567,
   "Krefeld / Mönchengladbach"
  ],
  "theater-luebeck": [
   53.869,
   10.683,
   "Lübeck"
  ],
  "theater-magdeburg": [
   52.133,
   11.628,
   "Magdeburg"
  ],
  "theater-nordhausen": [
   51.503,
   10.793,
   "Nordhausen"
  ],
  "theater-osnabrueck": [
   52.279,
   8.043,
   "Osnabrück"
  ],
  "theater-passau": [
   48.5745,
   13.4655,
   "Passau / Landshut"
  ],
  "theater-regensburg": [
   49.0195,
   12.0917,
   "Regensburg"
  ],
  "theater-rostock": [
   54.089,
   12.123,
   "Rostock"
  ],
  "theater-st-gallen": [
   47.429,
   9.381,
   "St. Gallen"
  ],
  "theater-trier": [
   49.756,
   6.642,
   "Trier"
  ],
  "theater-ulm": [
   48.3966,
   9.9925,
   "Ulm"
  ],
  "theater-vorpommern": [
   54.311,
   13.087,
   "Stralsund / Greifswald"
  ],
  "theater-wuppertal": [
   51.27,
   7.198,
   "Wuppertal"
  ],
  "tiroler-landestheater": [
   47.2703,
   11.3958,
   "Innsbruck"
  ],
  "volksoper-wien": [
   48.2258,
   16.3494,
   "Wien"
  ],
  "wiener-kammeroper": [
   48.2102,
   16.3767,
   "Wien"
  ],
  "wiener-staatsoper": [
   48.2029,
   16.369,
   "Wien"
  ],
  "wuerttembergische-staatstheater": [
   50.0857,
   8.2478,
   "Wiesbaden"
  ]
 }
};
