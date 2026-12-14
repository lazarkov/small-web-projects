// Paris's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs paris [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - the Seine, the Marne and the canals (with the years they were dug), parks kept by name,
// railway lines with their opening years (the Métro by segment, the 19th-century railways under the RER
// and Transilien, the trams of 1992-2023), the lost lines (the Petite Ceinture, the Auteuil and Bastille
// lines) with their closing years, the motorways and the boulevards with the years they were cut, the
// landmarks the landmark layers model themselves, and the years built of towers OSM does not date.
// See scripts/cities/README.md.
//
// Opening years are from general history: the Métro's segment openings (line 1, 19 July 1900, to
// line 14's extensions of 2024), the railway companies' first trains (Paris-Saint-Germain 1837, the two
// Versailles lines 1839-40, Paris-Orléans 1840, Paris-Rouen 1843, the Nord and the Sceaux line 1846,
// the Est and the Paris-Lyon 1849, the Vincennes line 1859, the Petite Ceinture 1852-69, the Grande
// Ceinture 1877-86), the RER (A 1969-77, B 1977-81, C 1979, D 1987-95, E 1999 and 2024), the trams
// (T1 1992 ... T13 2022), the motorways (the Autoroute de l'Ouest 1946, the A6 1960, the A1 1965,
// the périphérique 1960-73, the A86 1969-2011) and the boulevards (the Grands Boulevards on Louis XIV's
// wall 1670-1705, the Fermiers généraux boulevards after 1860, Haussmann's cuttings 1853-1870 and their
// completions to 1927).

/** Same as src/cities/paris/config.ts: [west, south, east, north] and the frame origin [lon, lat] (Notre-Dame, on the Île de la Cité). */
export const bounds = [1.94, 48.58, 2.76, 49.12];
export const origin = [2.3488, 48.8534];
/** The inner area: Paris and the petite couronne, from Versailles and Saint-Germain to Créteil and Saint-Denis. */
export const core = [2.1, 48.74, 2.55, 48.96];
/** Tall-building queries: the core in 4 x 3 tiles. */
export const tallTiles = [4, 3];
/** building:part queries over La Défense, the west and the centre of Paris. */
export const partTiles = { from: [2.22, 48.82], size: [0.08, 0.06], n: [2, 2] };
/** Parks fetched by name wherever they are tagged. */
export const parkNames = ['Bois de Boulogne', 'Bois de Vincennes', 'Jardin des Tuileries', 'Jardin du Luxembourg', 'Champ-de-Mars', 'Jardin des Plantes', 'Esplanade des Invalides', 'Domaine national de Saint-Cloud', 'Parc du Château de Versailles', 'Jardins du Trocadéro'];

// ---------------------------------------------------------------- land

/**
 * Rivers drawn as lines: OSM name -> English name, width in metres (a little under the real width: the
 * water areas show the true banks), and the year a canal was dug. The Seine is narrowed further where it
 * splits around the islands (post() below), and the canals' vaulted stretches are left out.
 */
export const RIVERS = {
  'La Seine': ['Seine', 130],
  'La Seine - Bras de la Monnaie': ['Seine', 40],
  'La Seine - Bras Marie': ['Seine', 55],
  'La Seine - Bras de Marly': ['Seine', 70],
  'Petit Bras de la Seine': ['Seine', 45],
  'La Marne': ['Marne', 85],
  "L'Oise": ['Oise', 90],
  // Napoleon's canals: the Ourcq canal brought drinking water to the Bassin de la Villette (1808; the canal opened 1822),
  // the Saint-Denis canal (1821) and the Saint-Martin canal (1825) took boats round the city to the Seine.
  // The Saint-Martin canal was vaulted over from the Temple to the Bastille in 1860-62 (the boulevard Richard-Lenoir).
  "Canal de l'Ourcq": ["Canal de l'Ourcq", 22, 1822],
  'Canal Saint-Denis': ['Canal Saint-Denis', 26, 1821],
  'Canal Saint-Martin': ['Canal Saint-Martin', 24, 1825],
  'Canal de Chelles': ['Canal de Chelles', 18, 1865],
  "L'Yerres": ['Yerres', 18],
  "L'Orge": ['Orge', 12],
  "L'Essonne": ['Essonne', 15],
};

/** The canals' water areas (and the Villette basins) are left out of the land's holes, so their lines date them. */
export const young = /^(Canal Saint-Martin|Canal de l'Ourcq|Canal Saint-Denis|Canal de Chelles|Bassin de la Villette|Bassin Louis Blanc|Bassin de l'Arsenal)$/;

/** Parks to keep regardless of size: OSM name -> English name. */
export const PARKS = {
  'Bois de Boulogne': 'Bois de Boulogne',
  'Bois de Vincennes': 'Bois de Vincennes',
  'Jardin des Tuileries': 'Tuileries Garden',
  'Jardin du Luxembourg': 'Luxembourg Garden',
  'Champ-de-Mars': 'Champ de Mars',
  'Jardin des Plantes': 'Jardin des Plantes',
  'Esplanade des Invalides': 'Esplanade des Invalides',
  'Jardins du Trocadéro': 'Trocadéro Gardens',
  'Jardin du Palais Royal': 'Palais-Royal Garden',
  'Place des Vosges': 'Place des Vosges',
  'Jardin du Ranelagh': 'Ranelagh Gardens',
  'Parc des Buttes-Chaumont': 'Buttes-Chaumont Park',
  'Parc Monceau': 'Parc Monceau',
  'Parc Montsouris': 'Parc Montsouris',
  'Parc de la Villette': 'Parc de la Villette',
  'Parc André Citroën': 'Parc André-Citroën',
  'Parc André-Citroën': 'Parc André-Citroën',
  'Parc de Bercy': 'Parc de Bercy',
  'Parc de Belleville': 'Parc de Belleville',
  'Parc Floral de Paris': 'Parc Floral',
  'Parc de Bagatelle': 'Bagatelle',
  'Jardin d’Acclimatation': "Jardin d'Acclimatation",
  "Jardin d'Acclimatation": "Jardin d'Acclimatation",
  'Parc de Versailles': 'Gardens of Versailles',
  'Le jardin de Versailles': 'Gardens of Versailles',
  'Domaine de Trianon': 'Trianon',
  'Domaine national de Saint-Cloud': 'Parc de Saint-Cloud',
  'Domaine national de Saint-Germain-en-Laye': 'Saint-Germain-en-Laye',
  'Parc de Sceaux': 'Parc de Sceaux',
  'Parc départemental Georges-Valbon': 'Parc de La Courneuve',
  'Parc de Maisons Laffitte': 'Parc de Maisons-Laffitte',
  'Parc départemental du Sausset': 'Parc du Sausset',
  'Île de Loisirs de Créteil': 'Créteil lake',
};

// ---------------------------------------------------------------- rail

// Métro colours (RATP), RER and Transilien colours (Île-de-France Mobilités).
const M = { 1: '#ffcd00', 2: '#003ca6', 3: '#837902', '3b': '#6ec4e8', 4: '#cf009e', 5: '#ff7e2e', 6: '#6eca97', 7: '#fa9aba', '7b': '#6eca97', 8: '#e19bdf', 9: '#b6bd00', 10: '#c9910d', 11: '#704b1c', 12: '#007852', 13: '#6ec4e8', 14: '#62259d' };
const RER = { A: '#e2231a', B: '#5291ce', C: '#f3d311', D: '#00814f', E: '#c04191' };
const TN = { H: '#8d5e2a', J: '#cec92b', K: '#9b9842', L: '#c4a4cc', N: '#00a88f', P: '#f28e42', R: '#e4b4d1', U: '#b6134c', T: '#5f6a8a' };
const TRAM = '#4a6fa5';
const GREY = '#7d7468';

/**
 * Lines kept, in priority order (a track claimed by an earlier line is not drawn again). The Métro first
 * (it claims only subway tracks), then the trams (before the old railways some of them were laid on), then
 * the railways by their OSM infrastructure relations ("Ligne de Paris-Saint-Lazare à Saint-Germain-en-Laye"...),
 * dated by the railway's first trains, and last the RER and Transilien services for what is left.
 * opened: a year, or a function of a track's midpoint [lon, lat] for lines built in stages.
 */
export const LINES = [
  // ------------------------------------------------ the Métro (underground but for lines 2 and 6's viaducts and a few bridges)
  {
    name: 'Métro 1', match: /^Ligne 1 ?:/, kind: 'subway', color: M[1], key: true,
    // Porte de Vincennes-Porte Maillot 19 July 1900; Château de Vincennes 1934; Pont de Neuilly 1937; La Défense 1992.
    opened: ([x]) => (x < 2.248 ? 1992 : x < 2.279 ? 1937 : x > 2.416 ? 1934 : 1900),
  },
  {
    name: 'Métro 2', match: /^Ligne 2 ?:/, kind: 'subway', color: M[2], key: true,
    // Étoile-Porte Dauphine Dec 1900; Anvers 1902; Nation 1903 (the Barbès-Jaurès viaduct).
    opened: ([x]) => (x < 2.293 ? 1900 : x < 2.344 ? 1902 : 1903),
  },
  {
    name: 'Métro 3', match: /^Ligne 3 ?:/, kind: 'subway', color: M[3], key: true,
    // Villiers-Père Lachaise 1904; Gambetta 1905; Pereire 1910-11; Porte de Champerret 1911; Pont de Levallois 1937; Gallieni 1971.
    opened: ([x]) => (x < 2.287 ? 1937 : x < 2.315 ? 1910 : x < 2.388 ? 1904 : x < 2.4 ? 1905 : 1971),
  },
  { name: 'Métro 3bis', match: /^Ligne 3 ?bis/, kind: 'subway', color: M['3b'], opened: 1921 }, // Gambetta-Porte des Lilas, part of line 3 until 1971
  {
    name: 'Métro 4', match: /^Ligne 4 ?:/, kind: 'subway', color: M[4], key: true,
    // Porte de Clignancourt-Châtelet 1908; Porte d'Orléans-Raspail 1909; under the Seine 1910; Mairie de Montrouge 2013; Bagneux 2022.
    opened: ([, y]) => (y > 48.858 ? 1908 : y > 48.8395 ? 1910 : y > 48.8215 ? 1909 : y > 48.812 ? 2013 : 2022),
  },
  {
    name: 'Métro 5', match: /^Ligne 5 ?:/, kind: 'subway', color: M[5],
    // Place d'Italie-Gare de Lyon 1906; Gare du Nord 1907; Église de Pantin 1942; Bobigny 1985.
    opened: ([x, y]) => (x > 2.415 ? 1985 : x > 2.362 && y > 48.882 ? 1942 : y > 48.85 ? 1907 : 1906),
  },
  {
    name: 'Métro 6', match: /^Ligne 6 ?:/, kind: 'subway', color: M[6], key: true,
    // Étoile-Trocadéro 1900, Passy 1903 (both as line 2 Sud); the Passy-Place d'Italie viaduct 1906; Nation 1909.
    opened: ([x, y]) => (x < 2.292 && y > 48.861 ? 1900 : x < 2.29 ? 1903 : x > 2.357 ? 1909 : 1906),
  },
  {
    name: 'Métro 7', match: /^Ligne 7 ?:/, kind: 'subway', color: M[7],
    // Opéra-Porte de la Villette 1910; Palais Royal 1916; Pont Marie 1926; Place Monge-Porte de Choisy 1930; Porte d'Ivry 1931;
    // Mairie d'Ivry 1946; Fort d'Aubervilliers 1979; Le Kremlin-Bicêtre 1982; Villejuif 1985; La Courneuve 1987.
    opened: ([x, y]) =>
      y > 48.9 ? (y > 48.916 ? 1987 : 1979) : y > 48.87 ? 1910 : y > 48.862 ? 1916 : y > 48.852 ? 1926 : y > 48.8205 ? (x > 2.365 && y < 48.824 ? 1931 : 1930)
        : x > 2.37 ? 1946 : y > 48.8 ? 1982 : 1985,
  },
  { name: 'Métro 7bis', match: /^Ligne 7 ?bis/, kind: 'subway', color: M['7b'], opened: 1911 }, // Louis Blanc-Pré-Saint-Gervais
  {
    name: 'Métro 8', match: /^Ligne 8 ?:/, kind: 'subway', color: M[8],
    // Beaugrenelle-Opéra 1913; Richelieu-Drouot 1928; Porte de Charenton 1931; Charenton-Écoles 1942; Maisons-Alfort 1970-72;
    // Créteil 1973-74; Pointe du Lac 2011.
    opened: ([x, y]) => (y < 48.775 ? 2011 : y < 48.795 ? 1974 : y < 48.814 ? 1971 : x > 2.405 && y < 48.83 ? 1942 : x > 2.34 ? 1931 : x > 2.333 ? 1928 : 1913),
  },
  {
    name: 'Métro 9', match: /^Ligne 9 ?:/, kind: 'subway', color: M[9],
    // Trocadéro-Exelmans 1922; Porte de Saint-Cloud, Saint-Augustin, Chaussée d'Antin 1923; Richelieu-Drouot 1928;
    // Porte de Montreuil 1933; Pont de Sèvres 1934; Mairie de Montreuil 1937.
    opened: ([x]) => (x < 2.252 ? 1934 : x < 2.334 ? 1923 : x < 2.34 ? 1928 : x < 2.412 ? 1933 : 1937),
  },
  {
    name: 'Métro 10', match: /^Ligne 10 ?:/, kind: 'subway', color: M[10],
    // Porte d'Auteuil-Invalides 1913 (as line 8); Croix-Rouge 1923; Odéon 1925; Place Monge 1930; Jussieu 1931;
    // Gare d'Austerlitz 1939; Boulogne-Jean Jaurès 1980; Pont de Saint-Cloud 1981.
    opened: ([x]) => (x < 2.234 ? 1981 : x < 2.252 ? 1980 : x < 2.312 ? 1913 : x < 2.336 ? 1923 : x < 2.345 ? 1925 : x < 2.353 ? 1930 : x < 2.358 ? 1931 : 1939),
  },
  {
    name: 'Métro 11', match: /^Ligne 11 ?:/, kind: 'subway', color: M[11],
    // Châtelet-Porte des Lilas 1935; Mairie des Lilas 1937; Rosny-Bois-Perrier 2024.
    opened: ([x]) => (x > 2.42 ? 2024 : x > 2.409 ? 1937 : 1935),
  },
  {
    name: 'Métro 12', match: /^Ligne 12 ?:/, kind: 'subway', color: M[12],
    // Porte de Versailles-Notre-Dame-de-Lorette 1910 (the Nord-Sud); Pigalle 1911; Jules Joffrin 1912; Porte de la Chapelle 1916;
    // Mairie d'Issy 1934; Front Populaire 2012; Mairie d'Aubervilliers 2022.
    opened: ([, y]) => (y > 48.9 ? (y > 48.908 ? 2022 : 2012) : y > 48.893 ? 1916 : y > 48.883 ? 1912 : y > 48.877 ? 1911 : y > 48.829 ? 1910 : 1934),
  },
  {
    name: 'Métro 13', match: /^Ligne 13 ?:/, kind: 'subway', color: M[13],
    // North of Saint-Lazare the Nord-Sud's line B: Porte de Saint-Ouen 1911, Porte de Clichy 1912; Carrefour Pleyel 1952;
    // Saint-Denis Basilique 1976, Université 1998; Gabriel Péri 1980, Les Courtilles 2008. South: Duroc-Invalides 1923 and
    // Montparnasse-Porte de Vanves 1937 (the old line 14), Miromesnil 1973, Champs-Élysées 1975, Châtillon 1976.
    opened: ([x, y]) =>
      y > 48.875
        ? (x < 2.31 && y > 48.898 ? (y > 48.925 ? 2008 : 1980) : y > 48.94 ? 1998 : y > 48.925 ? 1976 : y > 48.9 && x > 2.33 ? 1952 : 1911)
        : y > 48.869 ? 1973 : y > 48.862 ? 1975 : y > 48.845 ? 1923 : y > 48.826 ? 1937 : 1976,
  },
  {
    name: 'Métro 14', match: /^Ligne 14 ?:/, kind: 'subway', color: M[14], key: true,
    // Madeleine-Bibliothèque 1998; Saint-Lazare 2003; Olympiades 2007; Mairie de Saint-Ouen 2020; Saint-Denis-Pleyel and Orly 2024.
    opened: ([x, y]) => (y > 48.9145 ? 2024 : y > 48.876 ? 2020 : y > 48.8715 ? 2003 : y > 48.829 && x > 2.33 ? 1998 : y > 48.8255 && x > 2.36 ? 2007 : 2024),
  },
  { name: 'Orlyval', match: /^Orlyval/, kind: 'subway', color: '#5a6f8e', opened: 1991 }, // the automatic shuttle on its viaduct, Antony-Orly
  { name: 'CDGVAL', match: /^CDGVAL|^LISA/, kind: 'subway', color: '#5a6f8e', opened: 2007 },

  // ------------------------------------------------ trams (Paris's first trams ran 1855-1937; these are the new lines)
  { name: 'Tram T1', match: /^Tram T1 ?:/, kind: 'tram', color: TRAM, opened: ([x, y]) => (x < 2.29 ? 2019 : x < 2.345 ? 2012 : x > 2.448 && y < 48.905 ? 2003 : 1992) },
  { name: 'Tram T2', match: /^Tram T2 ?:/, kind: 'tram', color: TRAM, opened: ([x, y]) => (y > 48.896 ? 2012 : x > 2.266 && y < 48.836 ? 2009 : 1997) }, // on the Moulineaux railway of 1889
  { name: 'Tram T3a', match: /^Tram T3a/, kind: 'tram', color: TRAM, opened: ([x]) => (x > 2.371 ? 2012 : 2006) },
  { name: 'Tram T3b', match: /^Tram T3b/, kind: 'tram', color: TRAM, opened: ([x]) => (x < 2.357 ? 2018 : 2012) },
  { name: 'Tram T4', match: /^Tram T4 ?:/, kind: 'tram', color: TRAM, opened: ([x]) => (x > 2.514 ? 2019 : 2006) }, // tram-train on the Coquetiers line (1875)
  { name: 'Tram T5', match: /^Tram T5 ?:/, kind: 'tram', color: TRAM, opened: 2013 },
  { name: 'Tram T6', match: /^Tram T6 ?:/, kind: 'tram', color: TRAM, opened: ([x]) => (x < 2.19 ? 2016 : 2014) },
  { name: 'Tram T7', match: /^Tram T7 ?:/, kind: 'tram', color: TRAM, opened: 2013 },
  { name: 'Tram T8', match: /^Tram T8 ?:/, kind: 'tram', color: TRAM, opened: 2014 },
  { name: 'Tram T9', match: /^Tram T9 ?:/, kind: 'tram', color: TRAM, opened: 2021 },
  { name: 'Tram T10', match: /^Tram T10 ?:/, kind: 'tram', color: TRAM, opened: 2023 },
  { name: 'Tram T11', match: /T11 Express|Tangentielle Légère Nord/, kind: 'tram', color: TRAM, opened: 2017 },
  { name: 'Tram T12', match: /T12/, kind: 'tram', color: TRAM, opened: 2024 },
  { name: 'Tram T13', match: /T13 Express/, kind: 'tram', color: TRAM, opened: 2022 },

  // ------------------------------------------------ the railways (their infrastructure relations), by the first trains
  // Paris's first railway: Saint-Lazare (then Embarcadère de l'Europe)-Le Pecq, 24 Aug 1837; up the hill to Saint-Germain 1847.
  { name: 'Paris-Saint-Germain railway', match: /Ligne de Paris-Saint-Lazare à Saint-Germain/, kind: 'commuter', color: TN.L, opened: ([x]) => (x < 2.105 ? 1847 : 1837) },
  // The right-bank Versailles line, Aug 1839 (shares the 1837 tracks to Asnières).
  { name: 'Versailles Rive Droite line', match: /(St|Saint)[- ]Lazare à Versailles-Rive-Droite/, kind: 'commuter', color: TN.L, opened: ([x, y]) => (y > 48.885 && x > 2.27 ? 1837 : 1839) },
  // Paris-Rouen 1843 (on the 1837 tracks to Colombes), the Argenteuil line 1851 (Ermont 1863), Conflans and Mantes 1892.
  { name: 'Paris-Le Havre line', match: /(St|Saint)[- ]Lazare au Havre/, kind: 'mainline', color: TN.J, opened: ([x, y]) => (y < 48.905 && x > 2.255 ? 1837 : 1843) },
  { name: 'Argenteuil line', match: /(St|Saint)[- ]Lazare à Ermont/, kind: 'commuter', color: TN.J, opened: ([x, y]) => (y < 48.905 && x > 2.255 ? 1837 : y > 48.955 ? 1863 : 1851) },
  { name: 'Mantes line via Conflans', match: /Mantes-Station par Conflans/, kind: 'commuter', color: TN.J, opened: ([x, y]) => (y < 48.905 && x > 2.255 ? 1837 : y < 48.95 ? 1851 : 1892) },
  { name: 'Saint-Nom-la-Bretèche line', match: /Saint-Cloud à Saint-Nom/, kind: 'commuter', color: TN.L, opened: 1884 },
  // The left-bank Versailles line from Montparnasse, Sept 1840 (Chartres 1849); TGV Atlantique 1989 beyond Malakoff.
  { name: 'Versailles Rive Gauche line', match: /Ouest-Ceinture à Chartres/, kind: 'mainline', color: TN.N, opened: ([x]) => (x < 2.13 ? 1849 : 1840) },
  { name: 'Montparnasse-TGV Atlantique', match: /Paris-Montparnasse à Monts|LGV Atlantique/, kind: 'mainline', color: TN.N, opened: ([x, y]) => (y > 48.815 || x < 2.17 ? 1840 : 1989) },
  { name: 'Massy-Chartres line', match: /Chartres par Gallardon/, kind: 'mainline', color: TN.N, opened: ([, y]) => (y > 48.815 ? 1840 : 1930) },
  // The Moulineaux line along the left bank (Champ de Mars-Issy 1889), extended to the Invalides for the 1900 Exposition,
  // to Versailles 1902; the Orléans company's line along the quays to the Gare d'Orsay 1900; the Orsay-Invalides link 1979 (RER C).
  { name: 'Invalides-Versailles line', match: /Invalides à Versailles-Rive-Gauche/, kind: 'commuter', color: RER.C, opened: ([x]) => (x > 2.3 ? 1900 : x > 2.26 ? 1889 : 1902) },
  { name: 'Invalides-Orsay link', match: /Invalides à Quai-d'Orsay/, kind: 'commuter', color: RER.C, opened: 1979 },
  { name: 'Orsay-Austerlitz line', match: /Quai-d'Orsay à Paris-Austerlitz/, kind: 'commuter', color: RER.C, opened: 1900 },
  { name: 'Puteaux-Issy line', match: /Puteaux à Issy-Plaine/, kind: 'commuter', color: RER.C, opened: 1889 },
  // The VMI (RER C to Pontoise): the Auteuil line's tracks of 1854 north of Boulainvilliers, a new tunnel to the Champ de Mars
  // 1988; the docks line through Saint-Ouen and Gennevilliers 1908.
  { name: 'RER C (VMI)', match: /Ermont - Eaubonne à Champ-de-Mars/, kind: 'commuter', color: RER.C, opened: ([x, y]) => (y > 48.9 ? 1908 : y > 48.862 && x < 2.29 ? 1854 : 1988) },
  { name: 'La Plaine-Ermont line', match: /La Plaine à Ermont/, kind: 'commuter', color: RER.C, opened: 1908 },
  // The Sceaux line, 1846 (Denfert-Sceaux), Orsay 1854, Limours 1867, Luxembourg 1895; Châtelet 1977 (RER B).
  { name: 'Sceaux line', match: /^Ligne de Sceaux/, kind: 'commuter', color: RER.B, opened: ([x, y]) => (y > 48.836 ? 1895 : y < 48.776 && x > 2.2 ? 1854 : y < 48.776 ? 1867 : 1846) },
  // The RER's cross-city tunnels: A Étoile-La Défense 1970, Auber 1971, Nation-Boissy 1969, Auber-Nation 1977, La Défense-Nanterre 1972;
  // B/D Châtelet-Gare du Nord 1981, D Châtelet-Gare de Lyon 1995; E (EOLE) Haussmann-Magenta 1999, Nanterre-La Folie 2024.
  { name: 'RER A', match: /^RER A \(Gare de Lyon - Nanterre\)/, kind: 'commuter', color: RER.A, key: true, opened: ([x]) => (x > 2.395 ? 1969 : x > 2.33 ? 1977 : x > 2.296 ? 1971 : x > 2.235 ? 1970 : 1972) },
  { name: 'RER B/D', match: /Gare du Nord à Gare de Lyon/, kind: 'commuter', color: RER.D, key: true, opened: ([, y]) => (y < 48.857 ? 1995 : 1981) },
  { name: 'RER E', match: /Magenta à Bezons|EOLE à la ligne Paris-Mulhouse/, kind: 'commuter', color: RER.E, key: true, opened: ([x]) => (x < 2.33 ? 2024 : x > 2.37 ? 1849 : 1999) },
  { name: 'RER A (Cergy)', match: /Nanterre-Université à Sartrouville/, kind: 'commuter', color: RER.A, opened: 1988 },
  { name: 'RER A (Cergy-Préfecture)', match: /Neuville à Cergy-Préfecture/, kind: 'commuter', color: RER.A, opened: 1979 },
  // The Vincennes line from the Bastille, 1859 (Boissy-Saint-Léger 1875); RER A since 1969.
  { name: 'Vincennes line', match: /Paris-Bastille à Marles-en-Brie/, kind: 'commuter', color: RER.A, opened: ([x]) => (x > 2.52 ? 1875 : 1859) },
  // The Marne-la-Vallée branch: Noisy-le-Grand 1977, Torcy 1980, Bussy 1992.
  { name: 'RER A (Marne-la-Vallée)', match: /Fontenay-Sous-Bois à Marne-la-Vallée|^RER A4$/, kind: 'commuter', color: RER.A, opened: ([x]) => (x > 2.665 ? 1992 : x > 2.575 ? 1980 : 1977) },
  // The Nord: Paris-Saint-Denis-Pontoise (and on to Lille) 1846; Saint-Denis-Chantilly direct 1859; Soissons line via Le Bourget 1860-61;
  // Roissy 1976 (RER B), TGV and RER at Roissy 2 1994; Épinay-Montsoult-Persan 1877; Ermont-Valmondois 1876.
  { name: 'Paris-Nord-Saint-Denis line', match: /Gare du Nord à Saint-Denis/, kind: 'mainline', color: RER.D, opened: 1846 },
  { name: 'Paris-Lille line', match: /Paris-Nord à Lille/, kind: 'mainline', color: RER.D, opened: ([, y]) => (y > 48.94 ? 1859 : 1846) },
  { name: 'Pontoise line', match: /Saint-Denis à Dieppe|Pierrelaye à Creil/, kind: 'commuter', color: TN.H, opened: 1846 },
  { name: 'Ermont-Valmondois line', match: /Ermont à Valmondois/, kind: 'commuter', color: TN.H, opened: 1876 },
  { name: 'Montsoult-Persan line', match: /Épinay-Villetaneuse au Tréport|Ligne 325|Montsoult/, kind: 'commuter', color: TN.H, opened: 1877 },
  { name: 'Roissy line', match: /Aulnay-sous-Bois à Roissy|^RER B, sens Sud/, kind: 'commuter', color: RER.B, opened: ([x, y]) => (y - 48.932 > (x - 2.497) * 0.7 && x > 2.497 ? 1976 : 1861) },
  { name: 'Soissons line', match: /La Plaine à Hirson/, kind: 'commuter', color: TN.K, opened: 1861 },
  { name: 'Roissy TGV link', match: /Mitry-le-Neuf à Aéroport-Charles-de-Gaulle/, kind: 'highspeed', color: '#9b2335', opened: 1994 },
  // The Est: Paris-Meaux 1849 (the Strasbourg line); the Mulhouse line through Nogent and its viaduct 1856.
  { name: 'Paris-Strasbourg line', match: /Paris-Est à Strasbourg|Noisy-le-Sec à Strasbourg|Paris-Est$|Noisy-le-Sec à Thorigny|Chelles-Gournay|Gagny|Paris à Noisy-le-Sec|Noisy-le-Sec$/, kind: 'mainline', color: TN.P, opened: 1849 },
  { name: 'Paris-Mulhouse line', match: /Paris-Est à Mulhouse|Noisy-le-Sec à Nogent|Pontault-Combault|Villiers-sur-Marne/, kind: 'commuter', color: RER.E, opened: 1856 },
  // Paris-Lyon to Melun and beyond 1849; the Orléans line to Juvisy and Corbeil 1840 (Orléans 1843); Brétigny-Dourdan 1867.
  { name: 'Paris-Lyon line', match: /Paris à Marseille|Gare de Lyon voies SNCF/, kind: 'mainline', color: RER.D, opened: 1849 },
  { name: 'Villeneuve-Montargis line', match: /Villeneuve-Saint-Georges à Montargis/, kind: 'commuter', color: RER.D, opened: 1865 },
  { name: 'Évry line', match: /Grigny à Corbeil/, kind: 'commuter', color: RER.D, opened: 1974 },
  { name: 'Corbeil-Montereau line', match: /Corbeil-Essonnes à Montereau/, kind: 'commuter', color: RER.D, opened: 1897 },
  { name: 'Paris-Orléans line', match: /Paris à Bordeaux|Austerlitz à Bordeaux/, kind: 'mainline', color: RER.C, opened: ([, y]) => (y < 48.69 ? 1843 : 1840) },
  { name: 'Dourdan line', match: /Brétigny à La Membrolle/, kind: 'commuter', color: RER.C, opened: 1867 },
  { name: 'Orly line', match: /Choisy-le-Roi à Massy|Cor de chasse/, kind: 'commuter', color: RER.C, opened: 1969 },
  // The rings: the Petite Ceinture's live stubs (1852-67) and the Grande Ceinture (1877-86; complementary line 1929).
  { name: 'Petite Ceinture', match: /^Ligne de Petite Ceinture|Évangile/, kind: 'commuter', color: GREY, opened: ([x, y]) => (y < 48.845 || x < 2.28 ? 1867 : 1854) },
  { name: 'Grande Ceinture complementary line', match: /Grande ceinture complémentaire|Bobigny à Sucy/, kind: 'mainline', color: GREY, opened: 1929 },
  { name: 'Grande Ceinture', match: /grande ceinture|Grande Ceinture/i, kind: 'mainline', color: GREY, opened: ([x, y]) => (y > 48.88 ? 1877 : x < 2.12 ? 1882 : 1883) },
  { name: 'Achères-Pontoise line', match: /Achères à Pontoise|Conflans-Sainte-Honorine à Éragny|Epluches/, kind: 'commuter', color: TN.J, opened: 1877 },
  { name: 'Le Bourget freight line', match: /desserte du Bourget/, kind: 'mainline', color: GREY, opened: 1860 },
  // The LGVs: Sud-Est 1981, Atlantique 1989, Nord 1993, Interconnexion Est 1994-96, Est 2007.
  { name: 'LGV Sud-Est', match: /LGV Sud-Est|Combs-la-Ville à Saint-Louis|Moisenay|Coubert/, kind: 'highspeed', color: '#9b2335', opened: 1981 },
  { name: 'LGV Nord', match: /LGV Nord|Gonesse à Lille|Vémars/, kind: 'highspeed', color: '#9b2335', opened: 1993 },
  { name: 'LGV Interconnexion', match: /interconnexion|Valenton|Vaires|Massy \(LGV\)/i, kind: 'highspeed', color: '#9b2335', opened: 1994 },
  { name: 'LGV Est', match: /LGV Est|Paris à Strasbourg \(LGV\)|Magistrale/, kind: 'highspeed', color: '#9b2335', opened: 2007 },
  { name: 'Viroflay link', match: /Raccordement de Viroflay|Versailles-Matelots/, kind: 'commuter', color: TN.N, opened: 1902 },
  { name: 'La Défense links', match: /Raccordement de (La Défense|Puteaux|la Folie)/, kind: 'commuter', color: TN.L, opened: 1972 },
  { name: 'Railway links', match: /^Raccordement|^voie|^Voie/, kind: 'commuter', color: GREY, opened: 1880 },

  // ------------------------------------------------ the services, for tracks no infrastructure relation holds
  { name: 'RER A', match: /^RER A/, kind: 'commuter', color: RER.A, opened: 1977 },
  { name: 'RER B', match: /^RER B/, kind: 'commuter', color: RER.B, opened: 1977 },
  { name: 'RER C', match: /^RER C/, kind: 'commuter', color: RER.C, opened: 1979 },
  { name: 'RER D', match: /^RER D/, kind: 'commuter', color: RER.D, opened: 1987 },
  { name: 'RER E', match: /^RER E/, kind: 'commuter', color: RER.E, opened: 1999 },
  { name: 'Transilien H', match: /^Transilien H/, kind: 'commuter', color: TN.H, opened: 1846 },
  { name: 'Transilien J', match: /^Transilien J/, kind: 'commuter', color: TN.J, opened: 1843 },
  { name: 'Transilien K', match: /^Transilien K/, kind: 'commuter', color: TN.K, opened: 1861 },
  { name: 'Transilien L', match: /^Transilien L/, kind: 'commuter', color: TN.L, opened: 1839 },
  { name: 'Transilien N', match: /^Transilien N/, kind: 'commuter', color: TN.N, opened: 1840 },
  { name: 'Transilien P', match: /^Transilien P/, kind: 'commuter', color: TN.P, opened: 1849 },
  { name: 'Transilien R', match: /^Transilien R/, kind: 'commuter', color: TN.R, opened: 1849 },
  { name: 'Transilien U', match: /^Transilien U/, kind: 'commuter', color: TN.U, opened: 1979 },
  { name: 'Transilien V', match: /^Transilien V/, kind: 'commuter', color: TN.T, opened: 1883 },
];

/**
 * The lost lines OSM keeps only as disused or abandoned track (post() below adds them to rail.json, from
 * data/raw/paris/lost-rail.json, fetched once):
 *   the Petite Ceinture - the ring railway inside the Thiers wall, right bank 1852-54, left bank 1867; passengers
 *     until 1934, freight until the 1990s (its track is still there, overgrown, part of it now a walk);
 *   the Auteuil line - Pont-Cardinet to Auteuil, 1854; closed 1985 (its southern half became RER C in 1988);
 *   the Bastille line - the Vincennes line's start, from the Bastille over the viaduct (now the Viaduc des Arts and
 *     the Promenade plantée), 1859-1969, replaced by the RER A.
 */
export const LOST = [
  { match: /La Râpée à Batignolles|Bifurcation des Batignolles/, name: 'Petite Ceinture', opened: 1854, closed: 1993 },
  { match: /Auteuil à La Râpée|^Petite Ceinture$|Sentier Nature/, name: 'Petite Ceinture', opened: 1867, closed: 1993 },
  { match: /Pont-Cardinet à Auteuil/, name: 'Auteuil line', opened: 1854, closed: 1985 },
  { match: /Paris-Bastille à Marles-en-Brie/, name: 'Bastille line', opened: 1859, closed: 1969 },
];

// ---------------------------------------------------------------- roads

/**
 * Motorways. OSM names few of them, so post() below dates each piece of motorway by the ref of the OSM way
 * under it (REFS); these EXPRESSWAYS catch the named ones.
 */
export const EXPRESSWAYS = [
  { match: /Autoroute du Nord/, name: 'A1 Autoroute du Nord', opened: 1965 },
  { match: /Autoroute du Soleil/, name: 'A6 Autoroute du Soleil', opened: 1960 },
  { match: /Autoroute de l’Est|Autoroute de l'Est/, name: "A4 Autoroute de l'Est", opened: 1975 },
  { match: /Autoroute de Normandie/, name: 'A13 Autoroute de Normandie', opened: ([x]) => (x > 2.21 ? 1974 : 1946) },
  { match: /L'Aquitaine/, name: "A10 L'Aquitaine", opened: 1960 },
  { match: /Francilienne/, name: 'A104 La Francilienne', opened: 1983 },
  { match: /Duplex A86/, name: 'A86 Duplex', opened: 2009 },
];

/**
 * Motorways by ref: [ref, English name, opened year | ([lon, lat]) => year]. The Autoroute de l'Ouest (A13) from the
 * Saint-Cloud tunnel to Orgeval, June 1946, was France's first; the Autoroute du Sud (A6) to Orly 1960; the A1 1965;
 * the A3 1969; the A4 1975-76; the A86 ring 1969-2011 (its western tunnels, the Duplex, 2009-11); the A14 1996.
 */
export const REFS = [
  ['A 1', 'A1 Autoroute du Nord', ([, y]) => (y < 48.905 ? 1965 : 1965)],
  ['A 3', 'A3', ([x]) => (x < 2.43 ? 1969 : 1973)],
  ['A 4', "A4 Autoroute de l'Est", ([x]) => (x < 2.47 ? 1975 : 1976)],
  ['A 5', 'A5', 1991], ['A 5a', 'A5', 1991], ['A 5b', 'A5', 1991],
  ['A 6', 'A6 Autoroute du Soleil', 1960], ['A 6a', 'A6a', 1960], ['A 6b', 'A6b', 1969],
  ['A 10', "A10 L'Aquitaine", 1960],
  ['A 12', 'A12', 1970],
  ['A 13', 'A13 Autoroute de Normandie', ([x]) => (x > 2.21 ? 1974 : 1946)],
  ['A 14', 'A14', 1996],
  ['A 15', 'A15', ([, y]) => (y < 48.94 ? 1976 : 1970)],
  ['A 16', 'A16', 1994],
  ['A 86', 'A86', ([x, y]) => (x < 2.2 && y < 48.87 ? 2009 : x < 2.25 ? 1995 : y > 48.88 ? 1992 : x > 2.43 ? 1976 : 1980)],
  ['A 103', 'A103', 1976], ['A 104', 'A104 La Francilienne', 1983], ['A 106', 'A106', 1967], ['A 115', 'A115', 1997], ['A 126', 'A126', 1976],
  ['N 1014', 'Tunnel de la Défense', 1992], ['N 118', 'N118', 1975],
];

/** The périphérique (tagged trunk): Porte de la Plaine-Porte d'Italie 1960, west 1966-70, north 1968-72, closed at the Porte Maillot 25 April 1973. */
const PERIPH = { name: 'Boulevard Périphérique', opened: ([x, y]) => (y < 48.84 ? (x < 2.33 ? 1960 : 1964) : x < 2.29 ? (y > 48.872 ? 1973 : 1968) : y > 48.885 ? 1970 : 1972) };
/** Expressways tagged as trunk roads: the périphérique and the riverside expressway (Voie Georges-Pompidou, 1967). */
export const trunkExpressways = [
  { test: /^Boulevard Périphérique/, road: PERIPH },
];

/**
 * Arterials by OSM name: English name (the French) and the year the modern street was cut or the boulevard laid out
 * (null = an old road, there from the start). Louis XIV's Grands Boulevards replaced the Charles V wall 1670-1705;
 * the southern boulevards were planted 1704-61; the Fermiers généraux wall came down in 1860 and its roads became
 * boulevards; the Boulevards des Maréchaux follow the Thiers wall's military road (1840s, named 1864). Haussmann's
 * cuttings 1853-70, some finished in the Third Republic (the Boulevard Haussmann only in 1927).
 */
const GB = 1680, FG = 1864, MAR = 1864;
/** [year | null, street names...]: each street becomes an ARTERIALS entry under its own name. */
const STREETS = [
  // The Grands Boulevards (on Louis XIV's demolished wall) and the southern boulevards (1704-61).
  [GB, 'Boulevard des Capucines', 'Boulevard des Italiens', 'Boulevard Montmartre', 'Boulevard Poissonnière', 'Boulevard de Bonne-Nouvelle',
    'Boulevard Saint-Denis', 'Boulevard Saint-Martin', 'Boulevard du Temple', 'Boulevard des Filles-du-Calvaire', 'Boulevard Beaumarchais', 'Boulevard de la Madeleine'],
  [1761, 'Boulevard du Montparnasse', 'Boulevard des Invalides', "Boulevard de l'Hôpital"],
  // The Fermiers généraux boulevards (the wall came down in 1860).
  [FG, 'Boulevard de Clichy', 'Boulevard de Rochechouart', 'Boulevard de la Chapelle', 'Boulevard de la Villette', 'Boulevard de Belleville',
    'Boulevard de Ménilmontant', 'Boulevard de Charonne', 'Boulevard de Courcelles', 'Boulevard des Batignolles', 'Boulevard Saint-Jacques',
    'Boulevard Auguste Blanqui', 'Boulevard Auguste-Blanqui', 'Boulevard de Grenelle', 'Boulevard Garibaldi', 'Boulevard Pasteur', 'Boulevard de Vaugirard',
    'Boulevard Vincent Auriol', 'Boulevard Vincent-Auriol', 'Boulevard de Picpus', 'Boulevard de Reuilly', 'Boulevard de Bercy', 'Boulevard Raspail',
    'Place de la Bataille de Stalingrad', 'Place Denfert-Rochereau', 'Avenue du Trône', 'Cours de Vincennes'],
  // The Boulevards des Maréchaux, on the Thiers wall's military road.
  [MAR, 'Boulevard Ney', 'Boulevard Berthier', 'Boulevard Gouvion-Saint-Cyr', 'Boulevard Pereire', "Boulevard de l'Amiral Bruix", 'Boulevard Lannes',
    'Boulevard Suchet', 'Boulevard Murat', 'Boulevard Exelmans', 'Boulevard Victor', 'Boulevard Lefebvre', 'Boulevard Brune', 'Boulevard Jourdan',
    'Boulevard Kellermann', 'Boulevard Masséna', 'Boulevard Poniatowski', 'Boulevard Soult', 'Boulevard Davout', 'Boulevard Mortier',
    'Boulevard Sérurier', 'Boulevard Macdonald', 'Boulevard Bessières'],
  // Napoleon's and the July Monarchy's streets.
  [1835, 'Rue de Rivoli'], [1772, 'Place de la Concorde'], [1670, 'Avenue des Champs-Élysées'], [1854, 'Place Charles de Gaulle', "Place de l'Étoile"],
  // Haussmann (1853-70) and the Third Republic's completions.
  [1853, 'Boulevard de Strasbourg'], [1855, 'Avenue Victoria'], [1857, 'Boulevard Arago', 'Boulevard Saint-Marcel'],
  [1858, 'Boulevard de Sébastopol', 'Boulevard du Palais'], [1859, 'Boulevard Saint-Michel', 'Boulevard de Magenta', 'Rue La Fayette', 'Avenue Daumesnil'],
  [1854, 'Avenue Foch'], [1857, 'Avenue Kléber', "Avenue d'Iéna", 'Avenue Marceau', 'Avenue Hoche', 'Avenue de Friedland', 'Avenue de Wagram',
    'Avenue Mac-Mahon', 'Avenue Carnot', 'Avenue Victor Hugo', 'Avenue Victor-Hugo'],
  [1862, 'Boulevard Voltaire', 'Boulevard Richard-Lenoir', 'Boulevard Richard Lenoir', 'Place de la République'], [1863, 'Boulevard Malesherbes'],
  [1866, 'Boulevard Diderot'], [1867, 'Boulevard Barbès', 'Boulevard de Port-Royal', 'Rue de Turbigo'], [1868, 'Rue de Rennes'],
  [1869, 'Avenue des Gobelins'], [1876, "Avenue de l'Opéra"], [1877, 'Boulevard Saint-Germain', 'Boulevard Henri IV', 'Boulevard Henri-IV'],
  [1880, 'Avenue Ledru-Rollin', 'Rue du Louvre'], [1889, 'Avenue de la République'], [1897, 'Rue Réaumur'], [1927, 'Boulevard Haussmann'],
  // The 20th century: the riverside expressway (1967), La Défense's ring.
  [1967, 'Voie Georges-Pompidou'], [1970, 'Boulevard de la Défense', 'Boulevard Circulaire'],
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const ARTERIALS = STREETS.flatMap(([opened, ...names]) => names.map((name) => ({ match: new RegExp(`^${esc(name)}$`), name, opened })));

// ---------------------------------------------------------------- towers

/**
 * Towers the landmark layers model themselves: kept but flagged so the towers layer skips them. Keep in step with the
 * RESERVED lists of src/cities/paris/landmarks-*.ts.
 */
export const LANDMARKS = /^(Tour Eiffel|Eiffel Tower|Tour Montparnasse|Tour Maine-Montparnasse|Grande Arche|La Grande Arche|Grande Arche de la Défense|Arche de la Défense|Cathédrale Notre-Dame de Paris|Notre-Dame de Paris|Basilique du Sacré-C(œ|oe)ur|Sacré-C(œ|oe)ur|Arc de Triomphe|Arc de Triomphe de l'Étoile|Panthéon|Dôme des Invalides|Hôtel des Invalides|Église du Dôme|Palais Garnier|Opéra Garnier|Centre Georges Pompidou|Centre Pompidou|Grand Palais|Stade de France|Sainte-Chapelle|Tour Saint-Jacques|Musée du Louvre|Palais du Louvre|Pyramide du Louvre|Hôtel de Ville)$/i;
/** Names LANDMARKS would wrongly catch. */
export const NOT_LANDMARK = /Résidence|Annexe|^Tour Trinity$/i;
/** [[lon, lat], radius m, min height]: any tall footprint here belongs to a modelled landmark. */
export const LANDMARK_SITES = [
  [[2.29448, 48.85826], 90, 30], // Eiffel Tower
  [[2.32170, 48.84211], 45, 40], // Tour Montparnasse
  [[2.23593, 48.89262], 75, 40], // Grande Arche
  [[2.34992, 48.85297], 80, 30], // Notre-Dame
  [[2.34306, 48.88672], 60, 30], // Sacré-Cœur
  [[2.29504, 48.87378], 40, 30], // Arc de Triomphe
  [[2.34617, 48.84622], 60, 30], // Panthéon
  [[2.31252, 48.85502], 60, 30], // Dôme des Invalides
  [[2.33164, 48.87196], 70, 30], // Palais Garnier
  [[2.35222, 48.86064], 70, 30], // Centre Pompidou
  [[2.31257, 48.86613], 120, 30], // Grand Palais
  [[2.36043, 48.92452], 160, 30], // Stade de France
];
/** Towers often mapped only as parts: [[lon, lat], radius m, name, year]. */
export const SITES = [];

/**
 * Years built for well-known towers lacking a start_date: [regexp on name, year]. La Défense from the CNIT (1958)
 * and the first generation (1966-75), the second (1985-2001) and the third (2008-24); Paris's own towers of
 * 1959-77 (the Front de Seine, the Olympiades and the Italie 13 towers, Montparnasse) before the 1977 limit, and
 * those of the 2010s (the Duo towers, the Tribunal).
 */
export const KNOWN = [
  // La Défense
  [/^Tour Nobel$|^Tour Initiale$/, 1966], [/^Tour Europlaza$|^Europlaza$/, 1972], [/^Tour Areva$|^Tour Fiat$|^Tour Framatome$|^Tour Orange$/, 1974],
  [/^Tour CB21$|^Tour Gan$/, 1974], [/^Tour Manhattan$/, 1975], [/^Tour Ariane$/, 1975], [/^Tour Défense 2000$/, 1974],
  [/^Tour (Total|Coupole|Elf|Total Coupole)$/, 1985], [/^Tour Pascal/, 1983], [/^Tour Descartes$|^Tour Eqho$/, 1988],
  [/^Tour Chassagne$|^Tour Alicante$|^Tours Société Générale/, 1995], [/^Tour [ÉE]g[ée]e$/, 1999], [/^Cœur Défense|^Coeur Défense/, 2001],
  [/^Tour EDF$|^Tour PB6$|^Tour Légende$/, 2001], [/^Tour Adria$/, 2002], [/^Tour Granite$/, 2008], [/^Tour T1$|^Tour Engie/, 2008],
  [/^Tour Carpe Diem$/, 2013], [/^Tour D2$/, 2014], [/^Tour Majunga$/, 2014], [/^Tour Saint[- ]Gobain$|^Tour M2$/, 2019],
  [/^Tour Trinity$/, 2020], [/^Tour Alto$/, 2020], [/^Tour Hekla$/, 2022], [/^Tour Sisters/, 2028], [/^Tour Ariane$/, 1975],
  [/^Tour Franklin$/, 1972], [/^Tour Atlantique$/, 1970], [/^Tour Aurore$/, 1970], [/^Tour Kupka/, 1985], [/^Tour Michelet$/, 1985],
  [/^Tour Opus 12$/, 1973], [/^Tour Ève$/, 1975], [/^Tour Aillaud|^Tours Aillaud|^Tours Nuages/, 1977], [/^Tour Areva$/, 1974],
  [/^Tour Pacific$/, 1992], [/^Tour Égée$/, 1999], [/^Tour Dexia$|^Tour CBX$/, 2005], [/^Tour Cristal$/, 1990],
  [/^Tour S[ée]quoia$/, 1990], [/^Tour Neptune$|^Allianz-Neptune$/, 1972], [/^Tour Voltaire$/, 1990],
  [/^Tour W$/, 1974], [/^Tour First$/, 2011], [/^Tour Les Saisons$/, 2023], [/^Tour Alto$/, 2020],
  [/^CNIT$|Centre des nouvelles industries et technologies/, 1958], [/^Tour Arago$/, 1992], [/^Tour Equateur$/, 1973],
  [/^Tour Exaltis$/, 2006], [/^Tour Eria$/, 2003], [/^Tour Défense Ouest$/, 2003],
  // Paris
  [/^Tour Duo/, 2021], [/^Tribunal de Paris|^Palais de justice de Paris/, 2018], [/^Tour Zamansky$/, 1971],
  [/^Tour Totem$/, 1979], [/^Tour Mirabeau$/, 1972], [/^Tour Cristal$/, 1990], [/^Tour Keller$/, 1970], [/^Tour Perspective/, 1970],
  [/^Tour Super-Italie$/, 1974], [/^Tour Apogée$/, 1975], [/^Tour Antoine et Cléopâtre$/, 1975], [/^Tour Montréal$/, 1975],
  [/^Tours? Olympiades|^Tour (Athènes|Mexico|Tokyo|Helsinki|Sapporo|Londres|Rome|Cortina|Grenoble|Anvers|Mélèzes|Squaw Valley|Commodore|Mexico)$/, 1974],
  [/^Hyatt Regency Paris Étoile|^Hôtel Concorde Lafayette|^Hyatt Regency/, 1974], [/^Pullman Paris Montparnasse|^Hôtel Pullman Montparnasse/, 1974],
  [/^Pullman Paris Tour Eiffel|^Novotel Paris Tour Eiffel/, 1976], [/^Tour Maine-Montparnasse$/, 1973], [/^Tour Pleyel$/, 1973], [/^Tour Les Poissons/, 1970], [/^Tour Gambetta$/, 2011], [/^Tour Manhattan$/, 1975],
  [/^Tour Mercuriale|^Les Mercuriales|^Tour Levant$|^Tour Ponant$/, 1975], [/^Tour Albert$/, 1960], [/^Tour Croulebarbe$/, 1960],
  [/^Tour Montparnasse$/, 1973], [/^Tour Bois-le-Prêtre$/, 1961], [/^Tour Avance$/, 2019], [/^Tour Bercy|^Tour Gamma/, 1973],
  [/^Tour Sequana$/, 2010], [/^Tour Sisley$/, 1975], [/^Jussieu/, 1971], [/^Maison de la Radio|^Maison de Radio France/, 1963],
  [/^Tour Eiffel$/, 1889], [/^Palais des Congrès/, 1974],
];

/** District boxes [w, s, e, n] -> year range for undated towers there: tall (h >= split) / shorter. First match wins. */
export const DISTRICTS = [
  { box: [2.225, 48.883, 2.258, 48.898], name: 'La Défense', tall: [1985, 2022], short: [1966, 2015], split: 120 },
  { box: [2.19, 48.88, 2.225, 48.9], name: 'Nanterre (Préfecture, Aillaud towers)', tall: [1972, 1990], short: [1970, 2015], split: 100 },
  { box: [2.276, 48.843, 2.292, 48.855], name: 'Front de Seine (Beaugrenelle)', tall: [1970, 1981], short: [1967, 1981], split: 80 },
  { box: [2.35, 48.817, 2.375, 48.832], name: 'Italie 13 and the Olympiades', tall: [1970, 1978], short: [1962, 1980], split: 80 },
  { box: [2.365, 48.826, 2.385, 48.84], name: 'Paris Rive Gauche', tall: [2005, 2024], short: [1995, 2023], split: 100 },
  { box: [2.313, 48.835, 2.33, 48.847], name: 'Maine-Montparnasse', tall: [1966, 1976], short: [1964, 1976], split: 80 },
  { box: [2.333, 48.905, 2.37, 48.93], name: 'Saint-Denis Pleyel', tall: [1972, 2024], short: [1970, 2024], split: 100 },
  // Inside Paris the 1977 height limit (37 m) ended the tower era until the 2010s.
  { box: [2.25, 48.815, 2.415, 48.902], name: 'Paris intra-muros', tall: [1962, 1976], short: [1956, 1977], split: 90 },
];
/** Years for other undated towers, by height (first match): the suburbs' grands ensembles 1955-80, offices later. */
export const heightYears = [[150, 1985, 2022], [100, 1968, 2020], [60, 1960, 2020], [-Infinity, 1955, 2020]];
export const maxTowers = 5000;

// ---------------------------------------------------------------- after the build

/**
 * Applied to each output before it is written (build-city-geo.mjs does not call it yet: the shim at the end
 * of this file runs it on the written files at exit, as New York's does).
 *   land.json:   Paris has no coast - the land is the whole frame, with the Seine, the lakes and ponds as holes;
 *                the Seine's lines are narrowed in Paris and round the islands, and river lines are cut where
 *                they run in tunnels (the Saint-Martin canal's vault) or along a river's canalised side arms.
 *   rail.json:   the lost lines (LOST) are added, from their disused track.
 *   roads.json:  motorway pieces are named and dated by the ref of the OSM way beneath them (REFS).
 *   towers.json: buildings older than 1901 (churches, domes, stations - stone, not towers) and church towers are
 *                dropped unless flagged as landmarks; Tour First keeps its 1974 shape (Tour UAP, 159 m) under its
 *                2011 one.
 */
const posted = new Set();
const ROOT = new URL('../..', import.meta.url);
const RAW = new URL('data/raw/paris/', ROOT);
const M_LON = 111_320 * Math.cos((origin[1] * Math.PI) / 180), M_LAT = 110_950;
const toM = ([x, y]) => [x * M_LON, y * M_LAT];
const segDist = (p, a, b) => {
  const [px, py] = toM(p), [ax, ay] = toM(a), [bx, by] = toM(b);
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(ax + t * dx - px, ay + t * dy - py);
};
const inBox = ([x, y], [w, s, e, n]) => x >= w && x <= e && y >= s && y <= n;
const q6 = (v) => Math.round(v * 1e6) / 1e6;

async function readRaw(name) {
  const { readFile } = await import('node:fs/promises');
  return JSON.parse(await readFile(new URL(name, RAW), 'utf8'));
}

/** A grid index over polylines (each {pts, ...}) for nearest-segment queries within `r` metres. */
function lineIndex(lines, cell = 0.004) {
  const grid = new Map();
  const k = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const l of lines)
    for (let i = 1; i < l.pts.length; i++) {
      const a = l.pts[i - 1], b = l.pts[i];
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++)
        for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) {
          const kk = `${gx},${gy}`;
          if (!grid.has(kk)) grid.set(kk, []);
          grid.get(kk).push([l, a, b]);
        }
    }
  return (p, r) => {
    let best = null, bd = r;
    const gx = Math.floor(p[0] / cell), gy = Math.floor(p[1] / cell);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [l, a, b] of grid.get(`${gx + i},${gy + j}`) ?? []) {
          const d = segDist(p, a, b);
          if (d < bd) { bd = d; best = l; }
        }
    return best;
  };
}

/** Split a polyline into runs by a key of each point; runs share their joining points. Points with key null are dropped. */
function runsBy(line, key) {
  const runs = [];
  let cur = null;
  for (const p of line) {
    const k = key(p);
    if (k === null) { cur = null; continue; }
    if (cur && cur.k === k) cur.pts.push(p);
    else {
      const prev = cur;
      cur = { k, pts: prev ? [prev.pts[prev.pts.length - 1], p] : [p] };
      runs.push(cur);
    }
  }
  return runs.filter((r) => r.pts.length >= 2);
}

const ISLANDS = [2.333, 48.846, 2.368, 48.8595]; // the Île de la Cité and the Île Saint-Louis
const INNER = [2.25, 48.815, 2.42, 48.9]; // Paris inside the périphérique

async function postLand(data) {
  const [w, s, e, n] = bounds;
  data.land = [[[w, s], [e, s], [e, n], [w, n]]];
  // River pieces in tunnels and canalised side arms, from the raw waterways.
  const ww = await readRaw('waterways.json');
  const cut = [];
  for (const el of ww.elements) {
    const t = el.tags ?? {};
    const nm = t.name?.replace(/\s*[（(].*$/, '');
    if (!nm || !(nm in RIVERS)) continue;
    const tunnel = t.tunnel && t.tunnel !== 'no';
    const sideCanal = t.waterway === 'canal' && !/^Canal/.test(nm);
    if (tunnel || sideCanal) cut.push({ pts: el.geometry.map((p) => [p.lon, p.lat]) });
  }
  const near = lineIndex(cut);
  const rivers = [];
  let dropped = 0;
  for (const r of data.rivers) {
    const seine = r.ja === 'La Seine';
    for (const run of runsBy(r.line, (p) => {
      if (near(p, 4)) { dropped++; return null; }
      return seine ? (inBox(p, ISLANDS) ? 75 : inBox(p, INNER) ? 105 : r.width) : r.width;
    })) rivers.push({ ...r, width: run.k, line: run.pts });
  }
  console.log(`  post land: whole-frame land, ${rivers.length} river lines (${dropped} points in tunnels or side canals dropped)`);
  data.rivers = rivers;
  data.holes = await islandHoles(data.holes);
  return data;
}

const ringArea = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = toM(r[i]), [xj, yj] = toM(r[j]); a += (xj + xi) * (yj - yi); } return a / 2; };
const bboxOf = (r) => r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [180, 90, -180, -90]);
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/**
 * The script keeps only a water area's outer ring, so the Seine's islands (the Cité, Saint-Louis, the Île aux
 * Cygnes, the Marne's islands...) would be water. The mask fills each hole as one path (nonzero), so each such
 * hole becomes one keyhole ring: the outer ring with every island stitched in by a zero-width cut, wound the
 * other way - the islands stay land.
 */
async function islandHoles(holes) {
  const water = await readRaw('water.json');
  const rings = (ms) => chainLines(ms.map((m) => (m.geometry ?? []).map((p) => [p.lon, p.lat])).filter((g) => g.length > 1))
    .filter((r) => r.length > 3 && Math.hypot(...toM([r[0][0] - r[r.length - 1][0], r[0][1] - r[r.length - 1][1]])) < 1)
    .map((r) => thin(r.slice(0, -1), 4));
  const out = holes.slice();
  let n = 0, isl = 0;
  for (const el of water.elements) {
    if (el.type !== 'relation') continue;
    const inners = rings(el.members.filter((m) => m.type === 'way' && m.role === 'inner')).filter((r) => Math.abs(ringArea(r)) > 300);
    if (!inners.length) continue;
    for (const outer of rings(el.members.filter((m) => m.type === 'way' && m.role !== 'inner'))) {
      const ob = bboxOf(outer);
      // The hole the script made from this outer ring: the same box within ~40 m.
      const tol = 0.0005;
      const i = out.findIndex((h) => { const b = bboxOf(h); return Math.abs(b[0] - ob[0]) < tol && Math.abs(b[1] - ob[1]) < tol && Math.abs(b[2] - ob[2]) < tol && Math.abs(b[3] - ob[3]) < tol; });
      if (i < 0) continue;
      const mine = inners.filter((r) => inRing(r[0], outer));
      if (!mine.length) continue;
      let ring = outer.slice();
      const sign = Math.sign(ringArea(ring));
      for (let inner of mine) {
        if (Math.sign(ringArea(inner)) === sign) inner = inner.slice().reverse();
        // The closest pair of vertices joins them.
        let bi = 0, bk = 0, bd = Infinity;
        for (let a = 0; a < ring.length; a++)
          for (let k = 0; k < inner.length; k += 2) {
            const d = (ring[a][0] - inner[k][0]) ** 2 * 0.43 + (ring[a][1] - inner[k][1]) ** 2;
            if (d < bd) { bd = d; bi = a; bk = k; }
          }
        const loop = [...inner.slice(bk), ...inner.slice(0, bk), inner[bk]];
        ring = [...ring.slice(0, bi + 1), ...loop, ring[bi], ...ring.slice(bi + 1)];
        isl++;
      }
      out[i] = ring.map(([x, y]) => [q6(x), q6(y)]);
      n++;
    }
  }
  console.log(`  post land: ${isl} islands stitched into ${n} water areas`);
  return out;
}

async function lostRail() {
  const { writeFile } = await import('node:fs/promises');
  let raw = await readRaw('lost-rail.json').catch(() => null);
  if (!raw) {
    const q = '[out:json][timeout:120];way["railway"~"^(disused|abandoned|razed|rail)$"]["name"~"Ceinture|Auteuil|Bastille",i](48.80,2.22,48.91,2.43);out tags geom;';
    for (let i = 0; i < 20 && !raw; i++) {
      const api = i % 3 === 2 ? 'https://maps.mail.ru/osm/tools/overpass/api/interpreter' : 'https://overpass-api.de/api/interpreter';
      console.log(`fetch lost-rail (try ${i + 1})`);
      const res = await fetch(api, { method: 'POST', headers: { 'User-Agent': 'timelines-build', 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'data=' + encodeURIComponent(q) }).catch(() => null);
      if (res?.ok) {
        const text = await res.text();
        const j = JSON.parse(text);
        if (j.elements?.length) { await writeFile(new URL('lost-rail.json', RAW), text); raw = j; break; }
      }
      await new Promise((r) => setTimeout(r, 15_000));
    }
    if (!raw) { console.warn('  lost rail: no data'); return []; }
  }
  // Disused and abandoned track only (the live stubs are railway=rail and drawn as lines already).
  const pieces = new Map();
  for (const el of raw.elements) {
    const t = el.tags ?? {};
    if (!/^(disused|abandoned|razed)$/.test(t.railway ?? '')) continue;
    const L = LOST.find((l) => l.match.test(t.name ?? ''));
    if (!L) continue;
    const geom = el.geometry.map((p) => [p.lon, p.lat]);
    let len = 0;
    for (let i = 1; i < geom.length; i++) len += Math.hypot(...toM([geom[i][0] - geom[i - 1][0], geom[i][1] - geom[i - 1][1]]));
    // As the script reads live track: a viaduct, or a bridge longer than 120 m (not every street overpass).
    const bridge = !!t.bridge && t.bridge !== 'no' && (t.bridge === 'viaduct' || len > 120);
    const tunnel = !!t.tunnel && t.tunnel !== 'no';
    const k = `${L.name}|${L.opened}|${bridge}|${tunnel}`;
    if (!pieces.has(k)) pieces.set(k, { L, bridge, tunnel, lines: [] });
    pieces.get(k).lines.push(el.geometry.map((p) => [q6(p.lon), q6(p.lat)]));
  }
  // The Bastille line's first 1.3 km stood on the Viaduc Daumesnil (now the Viaduc des Arts under the Promenade plantée),
  // which OSM maps as a park: traced here along the avenue Daumesnil from the old Gare de la Bastille.
  const B = LOST.find((l) => l.name === 'Bastille line');
  pieces.set('viaduct', { L: B, bridge: true, tunnel: false, lines: [VIADUCT] });
  const out = [];
  for (const { L, bridge, tunnel, lines } of pieces.values())
    for (const line of chainLines(lines)) {
      if (line.length < 2) continue;
      const e = { name: L.name, kind: 'commuter', opened: L.opened, closed: L.closed, line: thin(line, 5), color: GREY, elevated: bridge, lost: true };
      if (tunnel) e.tunnel = true;
      out.push(e);
    }
  console.log(`  post rail: ${out.length} lost-line pieces (${[...new Set(out.map((e) => e.name))].join(', ')})`);
  return out;
}

const VIADUCT = [[2.3697, 48.8526], [2.3712, 48.8514], [2.3741, 48.8497], [2.377, 48.8478], [2.3795, 48.8461], [2.3817, 48.8445]];

/** Join polylines end to end where their ends meet (within ~1 m). */
function chainLines(lines) {
  const key = (p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`;
  const left = lines.map((l) => l.slice());
  const out = [];
  while (left.length) {
    let cur = left.pop();
    let grown = true;
    while (grown) {
      grown = false;
      for (let i = 0; i < left.length; i++) {
        const l = left[i];
        const a = key(cur[0]), b = key(cur[cur.length - 1]), c = key(l[0]), d = key(l[l.length - 1]);
        if (b === c) cur = cur.concat(l.slice(1));
        else if (b === d) cur = cur.concat(l.slice(0, -1).reverse());
        else if (a === d) cur = l.concat(cur.slice(1));
        else if (a === c) cur = l.slice().reverse().concat(cur.slice(1));
        else continue;
        left.splice(i, 1);
        grown = true;
        break;
      }
    }
    out.push(cur);
  }
  return out;
}
/** Drop points closer than `m` metres to the last kept one (ends kept). */
function thin(line, m) {
  const out = [line[0]];
  for (let i = 1; i < line.length - 1; i++) {
    const [ax, ay] = toM(out[out.length - 1]), [bx, by] = toM(line[i]);
    if (Math.hypot(ax - bx, ay - by) >= m) out.push(line[i]);
  }
  out.push(line[line.length - 1]);
  return out;
}

async function postRoads(data) {
  const mw = await readRaw('motorways.json');
  const ways = mw.elements.filter((e) => e.type === 'way' && e.tags?.highway === 'motorway' && e.tags?.ref)
    .map((e) => ({ ref: e.tags.ref.split(';')[0].trim(), pts: e.geometry.map((p) => [p.lon, p.lat]) }));
  const near = lineIndex(ways);
  const out = [];
  let dated = 0;
  for (const r of data) {
    if (r.kind !== 'expressway' || r.name === PERIPH.name) { out.push(r); continue; }
    for (const run of runsBy(r.line, (p) => {
      const w = near(p, 25);
      const R = w && REFS.find(([ref]) => ref === w.ref);
      if (!R) return `${r.name}|${r.opened}`;
      const y = typeof R[2] === 'function' ? R[2](p) : R[2];
      return `${R[1]}|${y}`;
    })) {
      const [name, y] = run.k.split('|');
      const opened = y === 'null' ? 1975 : +y;
      if (y !== 'null') dated++;
      const e = { ...r, name: name === 'Expressway' ? 'Motorway' : name, opened, line: run.pts };
      out.push(e);
    }
  }
  console.log(`  post roads: ${out.filter((e) => e.kind === 'expressway').length} expressway pieces, ${dated} dated by ref`);
  return out;
}

async function postTowers(data) {
  // Old stone buildings and churches: the fabric and the landmark layers draw these, not the towers layer.
  const old = [];
  for (const f of ['tall-0-0', 'tall-0-1', 'tall-0-2', 'tall-1-0', 'tall-1-1', 'tall-1-2', 'tall-2-0', 'tall-2-1', 'tall-2-2', 'tall-3-0', 'tall-3-1', 'tall-3-2']) {
    const raw = await readRaw(`${f}.json`).catch(() => ({ elements: [] }));
    for (const el of raw.elements) {
      const t = el.tags ?? {};
      const y = /(1[0-8]\d\d|19\d\d|20[0-4]\d)/.exec(t.start_date ?? '')?.[1];
      // ...and masts, chimneys and silos: not buildings.
      const church = /^(church|cathedral|chapel|basilica|religious|mosque|synagogue|temple|monastery|bell_tower|castle|palace|silo|chimney|water_tower)$/.test(t.building ?? '') || !!t.historic || t.amenity === 'place_of_worship' || !!t.man_made;
      if (!church && !(y && +y < 1901)) continue;
      const g = el.geometry ?? (el.members ?? []).flatMap((m) => m.geometry ?? []);
      if (!g.length) continue;
      let x = 0, yy = 0;
      for (const p of g) { x += p.lon; yy += p.lat; }
      old.push([x / g.length, yy / g.length]);
    }
  }
  const near = (c) => old.some((p) => Math.hypot((p[0] - c[0]) * M_LON, (p[1] - c[1]) * M_LAT) < 15);
  const cen = (fp) => { let x = 0, y = 0; for (const p of fp) { x += p[0]; y += p[1]; } return [x / fp.length, y / fp.length]; };
  const reserved = await reservedGround();
  let drop = 0, fixed = 0, held = 0;
  const out = [];
  for (const e of data) {
    // Ground the landmark layers hold (their RESERVED lists): what stands there is theirs.
    if (!e.landmark && !NOT_LANDMARK.test(e.name ?? '')) {
      const c = cen(e.fp);
      if (reserved.some(([lon, lat, r]) => Math.hypot((lon - c[0]) * M_LON, (lat - c[1]) * M_LAT) < r)) { e.landmark = true; held++; }
    }
    if (!e.landmark && (e.y < 1901 || near(cen(e.fp)))) { drop++; continue; }
    // OSM's start_date is sometimes a refurbishment's: the named list wins.
    const k = e.name && KNOWN.find(([re]) => re.test(e.name));
    if (k && !e.landmark && k[1] !== e.y) { e.y = k[1]; fixed++; }
    out.push(e);
    // Tour First was the Tour UAP (1974, 159 m) until its 2007-11 rebuilding to 231 m.
    if (/^Tour First$/.test(e.name ?? '') && e.h > 200) out.push({ ...e, h: 159, y: 1974, name: 'Tour UAP' });
  }
  console.log(`  post towers: ${drop} old stone buildings and churches dropped, ${fixed} years from the named list, ${held} on landmark ground, ${out.length} kept`);
  return out;
}

/**
 * The landmark layers' reserved ground, read from src/cities/paris/landmarks*.ts: every [lon, lat, radius m, ...]
 * tuple, literal or through a named site (`[SITES.eiffel.lon, SITES.eiffel.lat, 90, ...]` with
 * `eiffel: at(2.2945, 48.85826, ...)`), up to 200 m (wider ground is a square or a park, not a building).
 */
async function reservedGround() {
  const { readdir, readFile } = await import('node:fs/promises');
  const dir = new URL('src/cities/paris/', ROOT);
  const files = (await readdir(dir).catch(() => [])).filter((f) => /^landmarks.*\.ts$/.test(f));
  const texts = await Promise.all(files.map((f) => readFile(new URL(f, dir), 'utf8')));
  const sites = new Map();
  for (const text of texts)
    for (const m of text.matchAll(/(\w+)\s*:\s*(?:at\(|\{\s*lon:\s*|\[)\s*(2\.\d+)\s*,\s*(?:lat:\s*)?(48\.\d+)/g)) sites.set(m[1], [+m[2], +m[3]]);
  const out = [];
  for (const text of texts) {
    for (const m of text.matchAll(/\[\s*(2\.\d+)\s*,\s*(48\.\d+)\s*,\s*(\d+(?:\.\d+)?)\s*,\s*-?\d/g))
      if (+m[3] <= 200) out.push([+m[1], +m[2], +m[3]]);
    for (const m of text.matchAll(/\[\s*\w+\.(\w+)\.lon\s*,\s*\w+\.\1\.lat\s*,\s*(\d+(?:\.\d+)?)\s*,/g)) {
      const p = sites.get(m[1]);
      if (p && +m[2] <= 200) out.push([p[0], p[1], +m[2]]);
    }
  }
  console.log(`  post towers: ${out.length} reserved landmark sites read from ${files.length} landmark files`);
  return out;
}

export async function post(name, data) {
  posted.add(name);
  if (name === 'land.json') return postLand(data);
  if (name === 'rail.json') return [...data.filter((e) => !e.lost), ...(await lostRail())];
  if (name === 'roads.json') return postRoads(data);
  if (name === 'towers.json') return postTowers(data);
  return data;
}

// Shim until build-city-geo.mjs calls `S.post(name, data)` itself in save(): when this module was loaded by
// the build script for Paris, rewrite the outputs it wrote in this run, once, at exit.
if (process.argv[1]?.endsWith('build-city-geo.mjs') && process.argv[2] === 'paris') {
  const t0 = Date.now();
  process.once('beforeExit', async () => {
    const { readFile, writeFile, stat } = await import('node:fs/promises');
    for (const name of ['land.json', 'rail.json', 'roads.json', 'towers.json']) {
      if (posted.has(name)) continue;
      const file = new URL(`public/data/paris/${name}`, ROOT);
      const st = await stat(file).catch(() => null);
      if (!st || st.mtimeMs < t0) continue;
      const data = await post(name, JSON.parse(await readFile(file, 'utf8')));
      await writeFile(file, JSON.stringify(data));
      console.log(`post ${name}: ${(JSON.stringify(data).length / 1024).toFixed(0)} KB`);
    }
  });
}
