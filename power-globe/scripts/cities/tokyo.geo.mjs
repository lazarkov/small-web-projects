// Tokyo's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs tokyo [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - rivers' English names and widths (and the channels dug after Edo), parks kept by name,
// railway lines with their opening years, expressways and arterial roads, the landmarks the landmark
// layers model themselves, and the years built of towers OSM does not date. See scripts/cities/README.md.

/** Same as src/cities/tokyo/config.ts: [west, south, east, north] and the frame origin [lon, lat]. */
export const bounds = [139.45, 35.45, 140.1, 35.85];
export const origin = [139.7528, 35.6852];
/** The inner area (the 23 special wards, roughly): water, parks, arterials and tall buildings are fetched here. */
export const core = [139.56, 35.52, 139.92, 35.82];
/** Tall-building queries: the core split into nx x ny tiles (tall-i-j). */
export const tallTiles = [4, 3];
/** building:part queries (towers mapped as a podium plus parts): parts-i-j tiles of size [dlon, dlat] from [w, s]. */
export const partTiles = { from: [139.62, 35.57], size: [0.15, 0.12], n: [2, 2] };
/** Very tall buildings (80 m+ / 22+ levels) outside the core: the bay front. */
export const bigTiles = {
  // Yokohama/Kawasaki to the south-west, Urayasu/Makuhari to the east.
  yokohama: [139.6, 35.45, 139.8, 35.52],
  chiba: [139.92, 35.6, 140.1, 35.7],
};
/** Parks fetched by name wherever they are tagged (the palace grounds are not leisure=park). */
export const parkNames = ['皇居', '明治神宮', '赤坂御用地', '皇居外苑', '東御苑', '皇居東御苑'];
/** Water areas that are moats (kept down to 1500 m², simplified finer) besides water=moat. */
export const moat = /濠|堀|壕|淵$/;

/**
 * Rivers drawn as lines: OSM name -> English name, width in metres, and the
 * year a man-made channel was dug (floodways, canals) where it is younger than Edo.
 */
export const RIVERS = {
  隅田川: ['Sumida River', 180],
  荒川: ['Arakawa River', 450, null],
  江戸川: ['Edo River', 300],
  旧江戸川: ['Old Edo River', 200],
  多摩川: ['Tama River', 300],
  中川: ['Naka River', 130],
  新中川: ['Shin-Naka River', 90, 1963],
  旧中川: ['Old Naka River', 50],
  綾瀬川: ['Ayase River', 60],
  新河岸川: ['Shingashi River', 60],
  神田川: ['Kanda River', 20],
  日本橋川: ['Nihonbashi River', 35],
  目黒川: ['Meguro River', 20],
  渋谷川: ['Shibuya River', 12],
  古川: ['Furu River', 20],
  石神井川: ['Shakujii River', 15],
  呑川: ['Nomi River', 15],
  善福寺川: ['Zenpukuji River', 10],
  妙正寺川: ['Myoshoji River', 10],
  小名木川: ['Onagi Canal', 40],
  竪川: ['Tate River', 30],
  横十間川: ['Yokojukken River', 30],
  亀島川: ['Kameshima River', 25],
  朝潮運河: ['Asashio Canal', 60, 1930],
  京浜運河: ['Keihin Canal', 150, 1930],
  鶴見川: ['Tsurumi River', 120],
  大横川: ['Oyoko River', 30],
  北十間川: ['Kitajukken River', 25],
  仙台堀川: ['Sendaibori River', 30],
  汐留川: ['Shiodome River', 20],
  外濠: ['Outer Moat', 40],
};

/** 20th-century channels: their water areas are left out of holes (the river lines carry an `opened` year). */
export const young = /^(荒川|中川|新中川|江戸川放水路)$/;

/** Rivers split into an old and a new course: the Arakawa below Iwabuchi (~35.783 N) is the floodway dug 1913-1930. */
export const riverSplits = {
  荒川: { test: ([lon, lat]) => lat < 35.783 && lon > 139.71, name: 'Arakawa River (floodway)', opened: 1930 },
};

/** Parks to keep regardless of size: OSM name -> English name. */
export const PARKS = {
  皇居: 'Imperial Palace',
  皇居東御苑: 'Imperial Palace East Gardens',
  東御苑: 'Imperial Palace East Gardens',
  皇居外苑: 'Kokyo Gaien National Garden',
  北の丸公園: 'Kitanomaru Park',
  上野恩賜公園: 'Ueno Park',
  代々木公園: 'Yoyogi Park',
  明治神宮: 'Meiji Jingu',
  新宿御苑: 'Shinjuku Gyoen',
  日比谷公園: 'Hibiya Park',
  浜離宮恩賜庭園: 'Hama-rikyu Gardens',
  旧芝離宮恩賜庭園: 'Kyu-Shiba-rikyu Gardens',
  小石川後楽園: 'Koishikawa Korakuen',
  小石川植物園: 'Koishikawa Botanical Garden',
  六義園: 'Rikugien',
  芝公園: 'Shiba Park',
  隅田公園: 'Sumida Park',
  清澄庭園: 'Kiyosumi Gardens',
  赤坂御用地: 'Akasaka Estate',
  明治神宮外苑: 'Meiji Jingu Gaien',
  新宿中央公園: 'Shinjuku Central Park',
  有栖川宮記念公園: 'Arisugawa Park',
  戸山公園: 'Toyama Park',
  駒沢オリンピック公園: 'Komazawa Olympic Park',
  砧公園: 'Kinuta Park',
  葛西臨海公園: 'Kasai Rinkai Park',
  夢の島公園: 'Yumenoshima Park',
  水元公園: 'Mizumoto Park',
  舎人公園: 'Toneri Park',
  光が丘公園: 'Hikarigaoka Park',
  お台場海浜公園: 'Odaiba Seaside Park',
  猿江恩賜公園: 'Sarue Park',
  林試の森公園: 'Rinshi-no-mori Park',
  井の頭恩賜公園: 'Inokashira Park',
  東京都立木場公園: 'Kiba Park',
  木場公園: 'Kiba Park',
  旧古河庭園: 'Kyu-Furukawa Gardens',
  飛鳥山公園: 'Asukayama Park',
  洗足池公園: 'Senzokuike Park',
  東京港野鳥公園: 'Tokyo Port Wild Bird Park',
  シンボルプロムナード公園: 'Symbol Promenade Park',
  潮風公園: 'Shiokaze Park',
  豊洲ぐるり公園: 'Toyosu Gururi Park',
  若洲海浜公園: 'Wakasu Seaside Park',
  城南島海浜公園: 'Jonanjima Seaside Park',
  東京臨海広域防災公園: 'Tokyo Rinkai Disaster Prevention Park',
  海の森公園: 'Umi-no-Mori Park',
};

/**
 * Lines kept, in priority order (a track claimed by an earlier line is not
 * drawn again). match: regexp on the route relation's name. opened: a year, or
 * a function of a track's midpoint [lon, lat] for lines built in stages.
 */
export const LINES = [
  { name: 'Tōkaidō Shinkansen', match: /東海道新幹線/, kind: 'shinkansen', color: '#1e50a2', opened: 1964 },
  { name: 'Tōhoku Shinkansen', match: /東北新幹線/, kind: 'shinkansen', color: '#00a960', opened: ([, y]) => (y < 35.712 ? 1991 : 1985) },
  {
    name: 'Yamanote Line', match: /山手線/, kind: 'jr', color: '#9acd32',
    // Shinagawa-Shinjuku-Akabane 1885, Ikebukuro-Tabata 1903, Ueno-Tabata (Tōhoku line) 1883,
    // Shinbashi-Shinagawa (the 1872 railway), Yūrakuchō viaduct 1910, Tokyo-Kanda 1919, loop closed Kanda-Ueno 1925.
    opened: ([x, y]) =>
      x < 139.716 ? 1885 : y > 35.72 && x < 139.759 ? 1903 : y > 35.713 ? 1883 : y > 35.692 ? 1925 : y > 35.681 ? 1919
        : y > 35.665 ? 1910 : x < 139.735 ? 1885 : 1872,
  },
  { name: 'Keihin-Tōhoku Line', match: /京浜東北/, kind: 'jr', color: '#00b2e5', opened: ([, y]) => (y > 35.713 ? 1883 : 1914) },
  {
    name: 'Chūō Line (Rapid)', match: /中央線快速|中央本線|中央線\(快速\)|中央快速/, kind: 'jr', color: '#f15a22',
    // Shinjuku-Tachikawa 1889, Iidamachi 1895, Ochanomizu 1904, Manseibashi 1912, Tokyo 1919.
    opened: ([x, y]) => (x < 139.7 ? 1889 : x < 139.745 ? 1895 : x < 139.765 ? 1904 : y > 35.693 ? 1912 : 1919),
  },
  {
    name: 'Chūō-Sōbu Line', match: /中央・総武|中央総武|総武線各駅|中央・総武緩行/, kind: 'jr', color: '#ffd400',
    // Sōbu railway reached Honjo (Kinshichō) 1894 and Ryōgoku 1904; Ryōgoku-Ochanomizu viaduct 1932.
    opened: ([x]) => (x > 139.81 ? 1894 : x > 139.79 ? 1904 : x > 139.765 ? 1932 : x < 139.7 ? 1889 : x < 139.745 ? 1895 : 1904),
  },
  { name: 'Sōbu Line (Rapid)', match: /総武快速|総武本線|横須賀・総武/, kind: 'jr', color: '#0067c0', opened: ([x]) => (x < 139.815 ? 1972 : 1894) },
  { name: 'Tōkaidō Line', match: /東海道線|東海道本線|上野東京ライン/, kind: 'jr', color: '#f68b1e', opened: ([, y]) => (y > 35.666 ? 1914 : 1872) },
  { name: 'Yokosuka Line', match: /横須賀線/, kind: 'jr', color: '#0067c0', opened: ([, y]) => (y > 35.62 ? 1976 : 1889) },
  { name: 'Utsunomiya / Takasaki Line', match: /宇都宮線|高崎線|東北本線/, kind: 'jr', color: '#f68b1e', opened: 1883 },
  { name: 'Jōban Line', match: /常磐線/, kind: 'jr', color: '#00b261', opened: ([x]) => (x < 139.775 ? 1905 : 1896) },
  { name: 'Saikyō Line', match: /埼京線|りんかい線直通/, kind: 'jr', color: '#00ac9a', opened: ([, y]) => (y < 35.73 ? 1885 : 1985) },
  { name: 'Keiyō Line', match: /京葉線/, kind: 'jr', color: '#c9242f', opened: ([x]) => (x < 139.83 ? 1990 : 1988) },
  { name: 'Musashino Line', match: /武蔵野線/, kind: 'jr', color: '#eb5a28', opened: 1973 },
  { name: 'Nambu Line', match: /南武線/, kind: 'jr', color: '#ffd400', opened: 1927 },
  { name: 'Tokyo Monorail', match: /東京モノレール/, kind: 'monorail', color: '#005bac', opened: ([, y]) => (y < 35.555 ? 1993 : 1964) },
  { name: 'Yurikamome', match: /ゆりかもめ/, kind: 'monorail', color: '#1a5aa9', opened: ([x, y]) => (x > 139.786 && y > 35.642 ? 2006 : 1995) },
  { name: 'Rinkai Line', match: /りんかい線/, kind: 'private', color: '#00418e', opened: ([x]) => (x < 139.775 ? 2002 : 1996) },
  { name: 'Tsukuba Express', match: /つくばエクスプレス|首都圏新都市鉄道/, kind: 'private', color: '#c1272d', opened: 2005 },
  { name: 'Nippori-Toneri Liner', match: /日暮里・舎人/, kind: 'monorail', color: '#e85298', opened: 2008 },
  { name: 'Toden Arakawa Line', match: /都電荒川線|東京さくらトラム/, kind: 'tram', color: '#e85298', opened: ([x]) => (x < 139.72 ? 1930 : 1913) },
  { name: 'Tōkyū Setagaya Line', match: /世田谷線/, kind: 'tram', color: '#fcc800', opened: 1925 },
  { name: 'Tōkyū Tōyoko Line', match: /東横線/, kind: 'private', color: '#da0442', opened: 1927 },
  { name: 'Tōkyū Den-en-toshi Line', match: /田園都市線/, kind: 'private', color: '#20a288', opened: 1977 },
  { name: 'Tōkyū Meguro Line', match: /目黒線/, kind: 'private', color: '#009cd2', opened: 1923 },
  { name: 'Tōkyū Ikegami Line', match: /池上線/, kind: 'private', color: '#ee86a7', opened: 1927 },
  { name: 'Tōkyū Ōimachi Line', match: /大井町線/, kind: 'private', color: '#f18c43', opened: 1929 },
  { name: 'Tōkyū Tamagawa Line', match: /東急多摩川線/, kind: 'private', color: '#ae0378', opened: 1923 },
  { name: 'Keiō Line', match: /^京王線|京王電鉄京王線|京王京王線|京王線[（(]/, kind: 'private', color: '#dd0077', opened: 1915 },
  { name: 'Keiō Inokashira Line', match: /井の頭線/, kind: 'private', color: '#000088', opened: 1933 },
  { name: 'Odakyū Odawara Line', match: /小田原線/, kind: 'private', color: '#2288cc', opened: 1927 },
  { name: 'Seibu Ikebukuro Line', match: /西武池袋線/, kind: 'private', color: '#f39700', opened: 1915 },
  { name: 'Seibu Shinjuku Line', match: /西武新宿線/, kind: 'private', color: '#00a0de', opened: ([x]) => (x < 139.70 ? 1927 : 1952) },
  { name: 'Tōbu Tōjō Line', match: /東上線/, kind: 'private', color: '#004098', opened: 1914 },
  { name: 'Tōbu Skytree Line', match: /スカイツリーライン|伊勢崎線/, kind: 'private', color: '#0f6cc3', opened: ([, y]) => (y < 35.715 ? 1931 : 1902) },
  { name: 'Tōbu Kameido Line', match: /亀戸線/, kind: 'private', color: '#0f6cc3', opened: 1904 },
  { name: 'Keisei Main Line', match: /京成本線/, kind: 'private', color: '#005aaa', opened: ([x]) => (x < 139.79 ? 1933 : x < 139.85 ? 1931 : 1916) },
  { name: 'Keisei Oshiage Line', match: /押上線/, kind: 'private', color: '#005aaa', opened: 1912 },
  { name: 'Keikyū Main Line', match: /京急本線|京浜急行本線/, kind: 'private', color: '#e5171f', opened: ([, y]) => (y > 35.61 ? 1924 : 1905) },
  { name: 'Keikyū Airport Line', match: /空港線/, kind: 'private', color: '#e5171f', opened: ([x]) => (x > 139.75 ? 1998 : 1902) },
  // Subways - all underground; `key` marks the ones worth showing first.
  { name: 'Ginza Line', match: /銀座線/, kind: 'subway', color: '#ff9500', key: true, opened: ([x, y]) => (y > 35.70 ? 1927 : x > 139.756 ? 1934 : 1939) },
  { name: 'Marunouchi Line', match: /丸ノ内線/, kind: 'subway', color: '#f62e36', key: true, opened: ([x, y]) => (x > 139.72 && y > 35.70 ? 1954 : x > 139.74 ? 1957 : x > 139.695 ? 1959 : 1962) },
  { name: 'Hibiya Line', match: /日比谷線/, kind: 'subway', color: '#b5b5ac', key: true, opened: ([, y]) => (y > 35.70 ? 1962 : 1964) },
  { name: 'Tōzai Line', match: /東西線/, kind: 'subway', color: '#009bbf', key: true, opened: ([x]) => (x < 139.745 ? 1964 : x < 139.77 ? 1966 : x < 139.82 ? 1967 : 1969) },
  { name: 'Chiyoda Line', match: /千代田線/, kind: 'subway', color: '#00bb85', opened: 1971 },
  { name: 'Yūrakuchō Line', match: /有楽町線/, kind: 'subway', color: '#c1a470', opened: ([, y]) => (y > 35.70 ? 1974 : 1988) },
  { name: 'Hanzōmon Line', match: /半蔵門線/, kind: 'subway', color: '#8f76d6', opened: ([x]) => (x > 139.79 ? 2003 : x > 139.74 ? 1989 : 1978) },
  { name: 'Namboku Line', match: /南北線/, kind: 'subway', color: '#00ac9b', opened: ([, y]) => (y > 35.72 ? 1991 : 2000) },
  { name: 'Fukutoshin Line', match: /副都心線/, kind: 'subway', color: '#9c5e31', opened: 2008 },
  { name: 'Toei Asakusa Line', match: /浅草線/, kind: 'subway', color: '#e85298', key: true, opened: ([, y]) => (y > 35.69 ? 1960 : 1968) },
  { name: 'Toei Mita Line', match: /三田線/, kind: 'subway', color: '#0079c2', opened: ([, y]) => (y > 35.69 ? 1968 : 1973) },
  { name: 'Toei Shinjuku Line', match: /都営新宿線/, kind: 'subway', color: '#6cbb5a', opened: ([x]) => (x < 139.76 ? 1980 : 1978) },
  { name: 'Toei Ōedo Line', match: /大江戸線/, kind: 'subway', color: '#b6007a', key: true, opened: ([x, y]) => (x < 139.70 && y > 35.69 ? 1991 : 2000) },
];

/** Expressways by OSM way name: English name and opening year (or a function of a segment's midpoint). */
export const EXPRESSWAYS = [
  { match: /東京高速道路|KK線/, name: 'Tokyo Expressway (KK Line)', opened: 1959 },
  { match: /都心環状/, name: 'Shuto C1 Inner Circular', opened: ([x, y]) => (x > 139.755 && y < 35.676 ? 1962 : 1964) },
  { match: /羽田線/, name: 'Shuto Route 1 Haneda', opened: 1964 },
  { match: /上野線/, name: 'Shuto Route 1 Ueno', opened: 1969 },
  { match: /目黒線/, name: 'Shuto Route 2 Meguro', opened: 1967 },
  { match: /渋谷線/, name: 'Shuto Route 3 Shibuya', opened: ([x]) => (x > 139.69 ? 1964 : 1971) },
  { match: /新宿線/, name: 'Shuto Route 4 Shinjuku', opened: ([x]) => (x > 139.68 ? 1964 : 1976) },
  { match: /池袋線/, name: 'Shuto Route 5 Ikebukuro', opened: ([, y]) => (y < 35.74 ? 1969 : y < 35.78 ? 1977 : 1994) },
  { match: /向島線/, name: 'Shuto Route 6 Mukōjima', opened: 1971 },
  { match: /三郷線/, name: 'Shuto Route 6 Misato', opened: 1985 },
  { match: /小松川線/, name: 'Shuto Route 7 Komatsugawa', opened: 1971 },
  { match: /深川線/, name: 'Shuto Route 9 Fukagawa', opened: 1980 },
  { match: /晴海線/, name: 'Shuto Route 10 Harumi', opened: 2009 },
  { match: /台場線/, name: 'Shuto Route 11 Daiba', opened: 1993 },
  { match: /湾岸線/, name: 'Shuto Bayshore Route', opened: ([x]) => (x < 139.70 ? 2001 : x < 139.75 ? 1994 : 1978) },
  { match: /中央環状/, name: 'Shuto C2 Central Circular', opened: ([x, y]) => (x > 139.79 ? 1982 : y > 35.73 ? 1990 : y > 35.66 ? 2010 : 2015) },
  { match: /川口線/, name: 'Shuto S1 Kawaguchi', opened: 1987 },
  { match: /横羽線/, name: 'Shuto K1 Yokohane', opened: 1968 },
  { match: /三ツ沢線/, name: 'Shuto K2 Mitsuzawa', opened: 1978 },
  { match: /大黒線/, name: 'Shuto K5 Daikoku', opened: 1994 },
  { match: /川崎線/, name: 'Shuto K6 Kawasaki', opened: 2002 },
  { match: /横浜北西線/, name: 'Shuto K7 Yokohama-Hokusei', opened: 2020 },
  { match: /横浜北線/, name: 'Shuto K7 Yokohama-Hokusen', opened: 2017 },
  { match: /埼玉大宮線/, name: 'Shuto S2 Saitama-Ōmiya', opened: 1998 },
  { match: /首都高速|首都高/, name: 'Shuto Expressway', opened: 1990 },
  { match: /東名/, name: 'Tōmei Expressway', opened: 1968 },
  { match: /中央自動車道|中央道/, name: 'Chūō Expressway', opened: ([x]) => (x > 139.6 ? 1976 : 1967) },
  { match: /関越/, name: 'Kan-Etsu Expressway', opened: 1971 },
  { match: /東関東/, name: 'Higashi-Kantō Expressway', opened: 1971 },
  { match: /京葉道路/, name: 'Keiyō Road', opened: 1960 },
  { match: /第三京浜/, name: 'Daisan-Keihin Road', opened: 1965 },
  { match: /外環|外かく環状/, name: 'Tokyo Gaikan Expressway', opened: ([x]) => (x > 139.84 ? 2018 : 1992) },
  { match: /東京湾アクアライン|アクア/, name: 'Tokyo Bay Aqua-Line', opened: 1997 },
  { match: /常磐自動車道/, name: 'Jōban Expressway', opened: 1985 },
  { match: /保土ヶ谷バイパス/, name: 'Hodogaya Bypass', opened: 1973 },
  { match: /館山自動車道/, name: 'Tateyama Expressway', opened: 1985 },
  { match: /横浜横須賀道路/, name: 'Yokohama-Yokosuka Road', opened: 1985 },
];

/** Arterials by OSM name (or ref): English name and the year the modern road was cut (null = an old Edo-era route). */
export const ARTERIALS = [
  { match: /^中央通り$/, name: 'Chūō-dōri', opened: null },
  { match: /^靖国通り$/, name: 'Yasukuni-dōri', opened: 1930 },
  { match: /^外堀通り$/, name: 'Sotobori-dōri', opened: 1910 },
  { match: /^内堀通り$/, name: 'Uchibori-dōri', opened: null },
  { match: /^日比谷通り$/, name: 'Hibiya-dōri', opened: null },
  { match: /^晴海通り$/, name: 'Harumi-dōri', opened: 1930 },
  { match: /^昭和通り$/, name: 'Shōwa-dōri', opened: 1930 },
  { match: /^明治通り$/, name: 'Meiji-dōri', opened: 1935 },
  { match: /^山手通り$/, name: 'Yamate-dōri', opened: 1950 },
  { match: /^環状七号線$|^環七/, name: 'Kan-nana-dōri', opened: 1970 },
  { match: /^環状八号線$|^環八/, name: 'Kanpachi-dōri', opened: 1975 },
  { match: /^青山通り$/, name: 'Aoyama-dōri', opened: 1964 },
  { match: /^新宿通り$/, name: 'Shinjuku-dōri', opened: null },
  { match: /^甲州街道$/, name: 'Kōshū Kaidō', opened: null },
  { match: /^第一京浜$/, name: 'Daiichi Keihin', opened: null },
  { match: /^第二京浜$/, name: 'Daini Keihin', opened: 1940 },
  { match: /^中山道$/, name: 'Nakasendō', opened: null },
  { match: /^日光街道$/, name: 'Nikkō Kaidō', opened: null },
  { match: /^水戸街道$/, name: 'Mito Kaidō', opened: null },
  { match: /^白山通り$/, name: 'Hakusan-dōri', opened: 1920 },
  { match: /^春日通り$/, name: 'Kasuga-dōri', opened: 1920 },
  { match: /^言問通り$/, name: 'Kototoi-dōri', opened: 1930 },
  { match: /^蔵前橋通り$/, name: 'Kuramaebashi-dōri', opened: 1930 },
  { match: /^清澄通り$/, name: 'Kiyosumi-dōri', opened: 1930 },
  { match: /^永代通り$/, name: 'Eitai-dōri', opened: 1926 },
  { match: /^京葉道路$/, name: 'Keiyō-dōri', opened: null },
  { match: /^目白通り$/, name: 'Mejiro-dōri', opened: null },
  { match: /^六本木通り$/, name: 'Roppongi-dōri', opened: 1960 },
  { match: /^桜田通り$/, name: 'Sakurada-dōri', opened: null },
  { match: /^外苑東通り$/, name: 'Gaien-higashi-dōri', opened: 1930 },
  { match: /^外苑西通り$/, name: 'Gaien-nishi-dōri', opened: 1960 },
  { match: /^玉川通り$/, name: 'Tamagawa-dōri', opened: 1964 },
  { match: /^駒沢通り$/, name: 'Komazawa-dōri', opened: 1930 },
  { match: /^目黒通り$/, name: 'Meguro-dōri', opened: 1930 },
  { match: /^新目白通り$/, name: 'Shin-Mejiro-dōri', opened: 1970 },
  { match: /^不忍通り$/, name: 'Shinobazu-dōri', opened: null },
  { match: /^浅草通り$/, name: 'Asakusa-dōri', opened: 1930 },
  { match: /^新大橋通り$/, name: 'Shin-Ōhashi-dōri', opened: 1930 },
  { match: /^海岸通り$/, name: 'Kaigan-dōri', opened: 1960 },
  { match: /^湾岸道路$/, name: 'Wangan-dōri', opened: 1976 },
  { match: /^環状二号線$/, name: 'Kanjō 2-gō (Loop 2)', opened: 2014 },
  { match: /^環状三号線$/, name: 'Gaien-higashi-dōri', opened: 1930 },
  { match: /^環状四号線$/, name: 'Gaien-nishi-dōri', opened: 1960 },
  { match: /^環状五/, name: 'Meiji-dōri', opened: 1935 },
  { match: /^環状六号線$/, name: 'Yamate-dōri', opened: 1950 },
];

/** Expressways tagged as trunk roads (fetched with the arterials): the Tokyo Expressway (KK line, 1959) over the old Ginza moats. */
export const trunkExpressways = [{ test: /東京高速道路/, road: EXPRESSWAYS[0] }];

/** Towers the landmark layers model themselves: kept but flagged so the towers layer can skip them. */
export const LANDMARKS = /東京都庁|都庁第[一二]|東京都議会議事堂|日本武道館|FCGビル|MUFGスタジアム|国立競技場|フジテレビ|東京スカイツリー(?!.*イースト)|東京タワー|Tokyo Metropolitan Government|Fuji Television|Tokyo Skytree|Tokyo Tower$/i;

/** [[lon, lat], radius m, min height]: any tall footprint here belongs to a modelled landmark. */
export const LANDMARK_SITES = [
  [[139.74543, 35.65858], 70, 40], // Tokyo Tower
  [[139.8107, 35.71005], 45, 40], // Tokyo Skytree
  [[139.69172, 35.68956], 130, 100], // Tokyo Metropolitan Government Buildings 1 & 2
  [[139.77629, 35.62691], 70, 40], // Fuji TV
];
/** Towers often mapped only as parts: [[lon, lat], radius m, name, year]. */
export const SITES = [
  [[139.71816, 35.72941], 50, 'サンシャイン60', 1978],
];
/** Names that LANDMARKS would catch but are ordinary towers. */
export const NOT_LANDMARK = /イーストタワー|East Tower/i;

/** Year built for well-known towers lacking a start_date: [regexp on name / name:en, year]. */
export const KNOWN = [
  [/霞が関ビル|霞が関ビルディング|Kasumigaseki Building/, 1968], [/世界貿易センタービル|World Trade Center/, 1970],
  [/京王プラザ/, 1971], [/新宿住友ビル|Shinjuku Sumitomo/, 1974], [/新宿三井ビル|Shinjuku Mitsui/, 1974],
  [/KDDIビル|KDDI Building/, 1974], [/損保ジャパン|安田火災|SOMPO/, 1976], [/新宿野村ビル|Nomura Building/, 1978],
  [/サンシャイン60|Sunshine 60/, 1978], [/新宿センタービル|Shinjuku Center/, 1979], [/新宿NSビル/, 1982],
  [/京王プラザホテル南館/, 1980], [/ヒルトン東京|Hilton Tokyo/, 1984], [/アークヒルズ|アーク森ビル|ARK Mori/, 1986],
  [/センチュリータワー/, 1991], [/新宿パークタワー|Shinjuku Park Tower/, 1994], [/新宿アイランド|Shinjuku i-Land/, 1995],
  [/東京オペラシティ|Opera City/, 1996], [/恵比寿ガーデンプレイスタワー|Yebisu Garden Place/, 1994],
  [/聖路加タワー|St\. Luke/, 1994], [/文京シビックセンター|Bunkyo Civic/, 1994], [/東京ビッグサイト|Big Sight/, 1996],
  [/東京国際フォーラム|International Forum/, 1996], [/品川インターシティ|Shinagawa Intercity/, 1998],
  [/セルリアンタワー|Cerulean/, 2001], [/晴海アイランド|トリトン|Triton/, 2001], [/丸の内ビルディング|丸ビル|Marunouchi Building/, 2002],
  [/電通本社|カレッタ汐留|Dentsu/, 2002], [/汐留シティセンター|Shiodome City Center/, 2003], [/日本テレビタワー|Nippon TV Tower/, 2003],
  [/六本木ヒルズ|Roppongi Hills/, 2003], [/品川グランドコモンズ/, 2003], [/汐留住友ビル/, 2004], [/東京汐留ビルディング/, 2005],
  [/日本橋三井タワー|Nihonbashi Mitsui Tower/, 2005], [/新丸の内ビルディング|新丸ビル|Shin-Marunouchi/, 2007],
  [/東京ミッドタウン日比谷|Midtown Hibiya/, 2018], [/東京ミッドタウン八重洲|Midtown Yaesu/, 2022], [/東京ミッドタウン|Tokyo Midtown|ミッドタウン・タワー/, 2007],
  [/グラントウキョウ|GranTokyo/, 2007], [/モード学園コクーン|Cocoon Tower/, 2008], [/赤坂サカス|赤坂Bizタワー|Akasaka Biz/, 2008],
  [/丸の内パークビル/, 2009], [/JPタワー|JP Tower/, 2012], [/渋谷ヒカリエ|Hikarie/, 2012], [/東京スクエアガーデン/, 2013],
  [/大手町タワー|Otemachi Tower/, 2014], [/虎ノ門ヒルズステーションタワー/, 2023], [/虎ノ門ヒルズ森タワー|虎ノ門ヒルズ$|Toranomon Hills Mori/, 2014],
  [/虎ノ門ヒルズビジネスタワー/, 2020], [/虎ノ門ヒルズレジデンシャル/, 2022], [/渋谷スクランブルスクエア|Shibuya Scramble Square/, 2019],
  [/渋谷ストリーム|Shibuya Stream/, 2018], [/渋谷フクラス/, 2019], [/渋谷サクラステージ|Sakura Stage/, 2023],
  [/常盤橋タワー|Tokiwabashi Tower/, 2021], [/Torch Tower|トーチタワー/, 2028], [/森JPタワー|麻布台ヒルズ|Azabudai Hills/, 2023],
  [/東京ワールドゲート/, 2020], [/東京ポートシティ竹芝|Tokyo Portcity Takeshiba/, 2020], [/ホテルニューオータニ|New Otani/, 1964],
  [/ランドマークタワー|Landmark Tower/, 1993], [/クイーンズスクエア|Queen's Square/, 1997], [/^国会議事堂$|National Diet Building/, 1936],
  [/東京ドームホテル|Tokyo Dome Hotel/, 2000], [/中野セントラルパーク/, 2012], [/Brillia|ブリリア/, 2012],
  [/パレスサイドビル/, 1966], [/ホテルオークラ|Okura/, 2019], [/帝国ホテル|Imperial Hotel/, 1983],
  [/新宿モノリス|Monolith/, 1990], [/新宿エルタワー|L Tower/, 1989], [/新宿ワシントンホテル/, 1983],
  [/ハイアット|Hyatt Regency Tokyo/, 1980], [/新宿第一生命/, 1980], [/新宿グリーンタワー/, 1986], [/工学院大学/, 1989],
  [/新宿スクエアタワー/, 1994], [/ミライナタワー/, 2016], [/新宿グランドタワー/, 2011], [/新宿フロントタワー/, 2011],
  [/新宿セントラルパークタワー/, 2010], [/新宿ガーデンタワー/, 2019], [/Dタワー西新宿/, 2017], [/西新宿タワー60/, 2017],
  [/新宿ファーストタワー/, 1994], [/シティタワー新宿新都心/, 2008], [/コンシェリア西新宿/, 2009], [/新宿イーストサイドスクエア/, 2012],
  [/住友不動産西新宿ビル/, 1998], [/新宿オークタワー/, 2003], [/新宿マインズタワー/, 1995], [/新宿南口|サザンテラス/, 1998],
  [/丸の内トラストタワー/, 2008], [/パシフィックセンチュリー/, 2001], [/丸の内永楽ビル/, 2012], [/丸の内二重橋ビル/, 2018],
  [/みずほ丸の内タワー/, 2020], [/丸の内北口ビル/, 2004], [/汐留メディアタワー/, 2003], [/汐留タワー/, 2003], [/アクティ汐留/, 2004],
  [/汐留ビルディング/, 2007], [/横浜メディアタワー/, 2000], [/中野四季/, 2012], [/池袋サンシャイン|サンシャインシティ/, 1978],
  [/天王洲/, 1993], [/品川シーズンテラス/, 2015],
  [/グランパークタワー/, 1996], [/浜離宮建設プラザ|浜離宮/, 2004], [/ワールドシティタワーズ/, 2007], [/東京ツインパークス/, 2002],
];
/** Condominium tower brands of the "tower mansion" boom: built 1998-2024. */
export const CONDO = /ザ・パークハウス|パークハウス|シティタワー|プラウド|ブリリア|Brillia|コンシェリア|パークコート|ザ・タワー|タワーレジデンス|レジデンス|ドゥ・トゥール|キャピタルゲート|クレストタワー|ベイズ|ザ・東京タワーズ|パークタワー.+|ライオンズ|ザ・ライオンズ|ワールドシティ|THE TOKYO|ディアマークス|アップルタワー|スカイズ|SKY|サウザンドタワー|リバーシティ|ガーデンタワー|ビーコンタワー|ベイクレスト|エアライズ|グランドタワー/;


/** District boxes [w, s, e, n] -> year range for towers in them without a date: tall (h >= split) / shorter. */
export const DISTRICTS = [
  { box: [139.686, 35.684, 139.700, 35.697], name: 'Nishi-Shinjuku', tall: [1995, 2020], short: [1975, 2018], split: 120 }, // the 1971-91 classics are named in KNOWN
  { box: [139.756, 35.676, 139.773, 35.692], name: 'Marunouchi/Otemachi', tall: [2002, 2022], short: [1965, 2015], split: 100 },
  { box: [139.755, 35.659, 139.766, 35.668], name: 'Shiodome', tall: [2002, 2006], short: [2002, 2010], split: 60 },
  { box: [139.735, 35.655, 139.750, 35.672], name: 'Toranomon/Kasumigaseki', tall: [2005, 2023], short: [1968, 2015], split: 120 },
  { box: [139.725, 35.655, 139.742, 35.672], name: 'Roppongi/Akasaka', tall: [2000, 2023], short: [1975, 2015], split: 120 },
  { box: [139.695, 35.654, 139.708, 35.664], name: 'Shibuya', tall: [2012, 2024], short: [1975, 2018], split: 100 },
  { box: [139.736, 35.618, 139.752, 35.634], name: 'Shinagawa Konan', tall: [1998, 2010], short: [1995, 2015], split: 80 },
  { box: [139.765, 35.615, 139.835, 35.665], name: 'Bay front (Odaiba/Ariake/Toyosu/Harumi)', tall: [1995, 2021], short: [1993, 2021], split: 100 },
  { box: [139.770, 35.660, 139.795, 35.675], name: 'Tsukishima/Kachidoki', tall: [2000, 2020], short: [1995, 2020], split: 100 },
  { box: [139.630, 35.450, 139.645, 35.465], name: 'Minato Mirai', tall: [1991, 2015], short: [1995, 2020], split: 100 },
  { box: [140.02, 35.635, 140.06, 35.66], name: 'Makuhari', tall: [1989, 2000], short: [1989, 2010], split: 100 },
];

/** Years built for condominium towers (CONDO) without a date: [from, to], skewed late. */
export const condoYears = [1998, 2024];
/** Years built for undated towers outside DISTRICTS, by height: [above this height, from, to] (first match). Tokyo kept a 31 m height limit until 1963-70, so towers are post-1965; the very tall mostly post-1990. */
export const heightYears = [[200, 1995, 2023], [150, 1985, 2022], [100, 1975, 2020], [60, 1968, 2020], [-Infinity, 1965, 2022]];
