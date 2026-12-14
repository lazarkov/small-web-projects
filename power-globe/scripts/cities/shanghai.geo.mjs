// Shanghai's settings for scripts/build-city-geo.mjs (node scripts/build-city-geo.mjs shanghai [--no-fetch]):
// the map's frame, the OSM query areas, and the history the script adds to OpenStreetMap's present-day
// geography - the rivers' English names and widths, railway and Metro lines with their opening years, the
// expressways and elevated roads, the landmarks the landmark layers model themselves, and the years built of
// towers OSM does not date. See scripts/cities/README.md.
// Opening years from general histories: the Shanghai-Nanjing railway 1908, Shanghai-Hangzhou 1909, the Songhu
// (Wusong) railway 1898 (the first, British-built Woosung Road of 1876 was pulled up in 1877); the Metro from
// 1995 (line 1) in stages; the elevated Inner Ring 1994, North-South 1995, Yan'an 1999, Outer Ring 2003,
// Middle Ring 2006; the Maglev 2003-04; high-speed lines 2010-11.

/** Same as src/cities/shanghai/config.ts. */
export const bounds = [121.17, 30.96, 121.95, 31.5];
export const origin = [121.49, 31.2304];
/** The inner city: Puxi inside the outer ring, Lujiazui and inner Pudong, the Huangpu down to Wusong. */
export const core = [121.33, 31.10, 121.65, 31.38];
export const tallTiles = [5, 5];
export const partTiles = { from: [121.46, 31.2], size: [0.06, 0.06], n: [1, 1] };
export const bigTiles = {};
export const parkNames = ['人民公园', '世纪公园', '中山公园', '复兴公园', '鲁迅公园', '共青森林公园', '滨江森林公园'];

/** Rivers drawn as lines: OSM name -> English name, width in metres, year dug where younger than the city. */
export const RIVERS = {
  黄浦江: ['Huangpu River', 400],
  吴淞江: ['Suzhou Creek', 60],
  苏州河: ['Suzhou Creek', 60],
  蕰藻浜: ['Wenzaobang', 50],
  淀浦河: ['Dianpu River', 50, 1978],
  川杨河: ['Chuanyang River', 60, 1978],
  浦东运河: ['Pudong Canal', 30],
  虬江: ['Qiujiang River', 15],
  大治河: ['Dazhi River', 60, 1978],
  张家浜: ['Zhangjiabang', 25],
  白莲泾: ['Bailianjing', 20],
  龙华港: ['Longhua Creek', 20],
  漕河泾: ['Caohejing', 15],
  彭越浦: ['Pengyuepu', 15],
};
export const young = /^(淀浦河|川杨河|大治河)$/;

/** Parks kept whatever their size. */
export const PARKS = {
  人民公园: 'People’s Park',
  人民广场: 'People’s Square',
  世纪公园: 'Century Park',
  中山公园: 'Zhongshan Park',
  复兴公园: 'Fuxing Park',
  鲁迅公园: 'Lu Xun Park',
  共青森林公园: 'Gongqing Forest Park',
  滨江森林公园: 'Binjiang Forest Park',
  豫园: 'Yu Garden',
  黄浦公园: 'Huangpu Park',
  静安公园: 'Jing’an Park',
  长风公园: 'Changfeng Park',
  上海植物园: 'Shanghai Botanical Garden',
  徐家汇公园: 'Xujiahui Park',
  延中绿地: 'Yanzhong Green',
  后滩公园: 'Houtan Park',
  世博公园: 'Expo Park',
  陆家嘴中心绿地: 'Lujiazui Central Green',
  龙华烈士陵园: 'Longhua Martyrs’ Cemetery',
  襄阳公园: 'Xiangyang Park',
  虹口足球场: 'Hongkou',
  和平公园: 'Heping Park',
  杨浦公园: 'Yangpu Park',
  闸北公园: 'Zhabei Park',
  大宁灵石公园: 'Daning Park',
};

const MC = {
  1: '#e3002b', 2: '#8cc220', 3: '#fcd600', 4: '#461d84', 5: '#944d9a', 6: '#d40068', 7: '#ed6f00', 8: '#0094d8',
  9: '#87caed', 10: '#c6afd4', 11: '#871c2b', 12: '#007a60', 13: '#e999c0', 14: '#626020', 15: '#bca886',
  16: '#32d4cb', 17: '#bc796f', 18: '#d6a461',
};
const metro = (n, opened, key = false) => ({ name: `Metro Line ${n}`, match: new RegExp(`^${n}号线`), kind: 'subway', color: MC[n], key, opened });

/**
 * Lines kept, in priority order. Most Metro lines run underground in the centre and on viaducts outside
 * it (OSM's tunnel/bridge tags say which). Opening years by stage, from the line's midpoint.
 */
export const LINES = [
  { name: 'Shanghai Maglev', match: /^磁浮线/, kind: 'monorail', color: '#009fe8', opened: 2003 },
  { name: 'Beijing-Shanghai high-speed railway', match: /^京沪高铁|京沪高速/, kind: 'highspeed', color: '#c8102e', opened: 2011 },
  { name: 'Shanghai-Nanjing intercity railway', match: /^沪宁城际/, kind: 'highspeed', color: '#c8102e', opened: 2010 },
  { name: 'Shanghai-Hangzhou high-speed railway', match: /^沪杭高速|沪昆高速/, kind: 'highspeed', color: '#c8102e', opened: 2010 },
  { name: 'Shanghai-Suzhou-Huzhou high-speed railway', match: /^沪苏湖/, kind: 'highspeed', color: '#c8102e', opened: 2024 },
  { name: 'Shanghai-Nanjing riverside high-speed railway', match: /^沪宁沿江|沪渝蓉/, kind: 'highspeed', color: '#c8102e', opened: 2023 },
  // The first railways: the Shanghai-Nanjing line from Shanghai North (1908), the Shanghai-Hangzhou line from
  // Nanshi and Xinlonghua (1909, joined to the Nanjing line by the 1916 link through the west), the Songhu line
  // to Wusong (1898), the Jinshan line (1975).
  { name: 'Shanghai-Nanjing railway', match: /^京沪线|^京沪到达/, kind: 'mainline', color: '#5a5a5a', opened: 1908 },
  { name: 'Shanghai-Hangzhou railway', match: /沪杭线|^沪昆线|^沪昆到达/, kind: 'mainline', color: '#5a5a5a', opened: ([x, y]) => (y > 31.21 && x > 121.4 ? 1916 : 1909) },
  { name: 'Songhu railway', match: /^淞沪线|^何杨线/, kind: 'mainline', color: '#5a5a5a', opened: 1898 },
  { name: 'Jinshan railway', match: /^金山线|^金山铁路/, kind: 'commuter', color: '#5a5a5a', opened: 1975 },
  { name: 'Shanghai-Suzhou-Nantong railway', match: /^沪苏通/, kind: 'mainline', color: '#5a5a5a', opened: 2020 },
  { name: 'Airport link', match: /^市域机场/, kind: 'commuter', color: '#7f7f7f', opened: 2024 },
  { name: 'Freight lines', match: /线$|联络/, kind: 'mainline', color: '#6a6a6a', opened: ([x]) => (x > 121.52 ? 1975 : 1937) },
  // The Metro.
  metro(1, ([, y]) => (y > 31.27 ? 2007 : y > 31.255 ? 2004 : 1995), true),
  metro(2, ([x]) => (x < 121.37 ? 2010 : x < 121.415 ? 2006 : x > 121.6 ? 2010 : x > 121.558 ? 2006 : 2000), true),
  metro(3, ([, y]) => (y > 31.33 ? 2006 : 2000)),
  metro(4, ([x, y]) => (x > 121.505 && y < 31.24 && y > 31.2 ? 2007 : 2005)),
  metro(5, 2003),
  metro(6, 2007),
  metro(7, ([, y]) => (y > 31.3 ? 2010 : 2009)),
  metro(8, ([, y]) => (y < 31.15 ? 2009 : 2007)),
  metro(9, ([x]) => (x > 121.5 ? 2010 : x > 121.43 ? 2009 : 2007)),
  metro(10, ([, y]) => (y > 31.3 ? 2020 : 2010)),
  metro(11, ([x]) => (x > 121.6 ? 2016 : x > 121.44 ? 2013 : 2009)),
  metro(12, ([x]) => (x > 121.53 ? 2014 : 2013)),
  metro(13, ([x]) => (x > 121.5 ? 2018 : x > 121.45 ? 2015 : 2012)),
  metro(14, 2021),
  metro(15, 2021),
  metro(16, 2013),
  metro(17, 2017),
  metro(18, ([, y]) => (y > 31.2 ? 2021 : 2020)),
  { name: 'Pujiang Line', match: /^浦江线/, kind: 'monorail', color: '#999999', opened: 2018 },
  { name: 'Songjiang Tram', match: /^松江有轨/, kind: 'tram', color: '#3a9a42', opened: 2018 },
  { name: 'Pudong Airport people mover', match: /^上海浦东机场旅客/, kind: 'monorail', color: '#999999', opened: 2019 },
];

/** Expressways by OSM way name (or ref): English name and opening year. */
export const EXPRESSWAYS = [
  { match: /内环/, name: 'Inner Ring Road', opened: ([x]) => (x > 121.5 ? 1994 : 1994) },
  { match: /南北高架/, name: 'North-South Elevated Road', opened: 1995 },
  { match: /延安高架|延安东路隧道/, name: 'Yan’an Elevated Road', opened: 1999 },
  { match: /中环/, name: 'Middle Ring Road', opened: ([x]) => (x > 121.5 ? 2009 : 2006) },
  { match: /外环|S20/, name: 'Outer Ring Expressway', opened: ([x, y]) => (x > 121.55 || y < 31.15 ? 2003 : 1999) },
  { match: /逸仙高架/, name: 'Yixian Elevated Road', opened: 2004 },
  { match: /沪闵高架/, name: 'Humin Elevated Road', opened: 1998 },
  { match: /罗山高架/, name: 'Luoshan Elevated Road', opened: 1996 },
  { match: /华夏高架/, name: 'Huaxia Elevated Road', opened: 2008 },
  { match: /共和新路高架|中山北路/, name: 'Gonghexin Road Elevated', opened: 2004 },
  { match: /北翟高架/, name: 'Beidi Elevated Road', opened: 2013 },
  { match: /军工路高架/, name: 'Jungong Road Elevated', opened: 2012 },
  { match: /S1|迎宾高速/, name: 'Yingbin Expressway', opened: 1999 },
  { match: /G2|京沪高速|沪宁高速/, name: 'Shanghai-Nanjing Expressway', opened: 1996 },
  { match: /G60|沪昆高速|沪杭高速/, name: 'Shanghai-Hangzhou Expressway', opened: 1998 },
  { match: /S5|沪嘉高速/, name: 'Shanghai-Jiading Expressway', opened: 1988 },
  { match: /G50|沪渝高速|沪青平/, name: 'Shanghai-Chongqing Expressway', opened: 2002 },
  { match: /G1503|绕城/, name: 'Shanghai Ring Expressway', opened: 2009 },
  { match: /G15|沈海高速|同三/, name: 'Shenyang-Haikou Expressway', opened: 2003 },
  { match: /S2|沪芦高速/, name: 'Shanghai-Luchao Expressway', opened: 2003 },
  { match: /S32|申嘉湖/, name: 'Shen-Jia-Hu Expressway', opened: 2008 },
  { match: /S4|沪金高速/, name: 'Shanghai-Jinshan Expressway', opened: 2003 },
  { match: /G40|沪陕|长江隧/, name: 'Shanghai-Changjiang Tunnel-Bridge', opened: 2009 },
  { match: /S7|沪崇/, name: 'Hu-Chong Expressway', opened: 2015 },
  { match: /S26|沪常/, name: 'Hu-Chang Expressway', opened: 2008 },
  { match: /S6|沪翔/, name: 'Hu-Xiang Expressway', opened: 2015 },
  { match: /S3|沪奉/, name: 'Hu-Feng Expressway', opened: 2017 },
  { match: /./, name: 'Expressway', opened: 2005 },
];

/** Elevated roads tagged as trunk roads (fetched with the arterials). */
export const trunkExpressways = [
  { test: /内环/, road: EXPRESSWAYS[0] }, { test: /南北高架/, road: EXPRESSWAYS[1] }, { test: /延安高架/, road: EXPRESSWAYS[2] },
  { test: /中环/, road: EXPRESSWAYS[3] }, { test: /逸仙高架/, road: EXPRESSWAYS[5] }, { test: /沪闵高架/, road: EXPRESSWAYS[6] },
  { test: /罗山高架/, road: EXPRESSWAYS[7] }, { test: /华夏高架/, road: EXPRESSWAYS[8] }, { test: /共和新路高架/, road: EXPRESSWAYS[9] },
  { test: /北翟高架/, road: EXPRESSWAYS[10] }, { test: /军工路高架/, road: EXPRESSWAYS[11] },
];

/** Arterials by OSM name: English name and the year the modern road was cut (null = an old route). */
export const ARTERIALS = [
  { match: /^中山东[一二]路$/, name: 'Zhongshan Road (the Bund)', opened: null },
  { match: /^南京[东西]路$/, name: 'Nanjing Road', opened: null },
  { match: /^延安[东中西]路$/, name: 'Yan’an Road', opened: 1916 },
  { match: /^淮海[东中西]路$/, name: 'Huaihai Road', opened: 1901 },
  { match: /^人民路$|^中华路$/, name: 'Renmin and Zhonghua Roads (the old wall)', opened: 1914 },
  { match: /^西藏[南中北]路$/, name: 'Xizang Road', opened: null },
  { match: /^四川[南中北]路$/, name: 'Sichuan Road', opened: null },
  { match: /^河南[南中北]路$/, name: 'Henan Road', opened: null },
  { match: /^北京[东西]路$/, name: 'Beijing Road', opened: null },
  { match: /^福州路$/, name: 'Fuzhou Road', opened: null },
  { match: /^四平路$/, name: 'Siping Road', opened: 1930 },
  { match: /^肇嘉浜路$/, name: 'Zhaojiabang Road', opened: 1957 },
  { match: /^世纪大道$/, name: 'Century Avenue', opened: 2000 },
  { match: /^浦东大道$/, name: 'Pudong Avenue', opened: 1958 },
  { match: /^浦东南路$/, name: 'Pudong South Road', opened: 1950 },
  { match: /^龙阳路$/, name: 'Longyang Road', opened: 1996 },
  { match: /^杨高[南中北]路$/, name: 'Yanggao Road', opened: 1996 },
  { match: /^张杨路$/, name: 'Zhangyang Road', opened: 1996 },
  { match: /^中山[南北西][一二]?路$/, name: 'Zhongshan Ring Road', opened: 1930 },
  { match: /^虹桥路$/, name: 'Hongqiao Road', opened: 1901 },
  { match: /^漕溪[北南]路$/, name: 'Caoxi Road', opened: 1920 },
  { match: /^衡山路$/, name: 'Hengshan Road', opened: 1922 },
  { match: /^华山路$/, name: 'Huashan Road', opened: 1914 },
  { match: /^长宁路$/, name: 'Changning Road', opened: 1920 },
  { match: /^大连路$/, name: 'Dalian Road', opened: 1930 },
  { match: /^杨树浦路$/, name: 'Yangshupu Road', opened: 1869 },
  { match: /^东大名路$|^北苏州路$/, name: 'Dongdaming Road', opened: null },
];

/** Towers the landmark layers model themselves: kept but flagged so the towers layer skips them. */
export const LANDMARKS = /东方明珠|上海中心大厦|上海环球金融中心|金茂大厦|^国际饭店$|^中国银行大楼$|^和平饭店|^海关大楼|^上海大厦$|上海展览中心|Oriental Pearl|Shanghai Tower|Shanghai World Financial Center|Jin ?Mao|Park Hotel|Peace Hotel|Customs House|Broadway Mansions|Shanghai Exhibition/i;
export const NOT_LANDMARK = /裙楼|酒店式公寓|附楼|二期|北楼|南楼/;
/** [[lon, lat], radius m, min height]: any tall footprint here is a modelled landmark. */
export const LANDMARK_SITES = [
  [[121.49526, 31.24195], 70, 30], // Oriental Pearl Tower
  [[121.50131, 31.23554], 70, 60], // Shanghai Tower
  [[121.50299, 31.23659], 50, 60], // Shanghai World Financial Center
  [[121.50139, 31.23726], 45, 60], // Jin Mao Tower
  [[121.46699, 31.2356], 30, 40], // Park Hotel
  [[121.48546, 31.24633], 40, 40], // Broadway Mansions
  [[121.48534, 31.24108], 30, 40], // Sassoon House (Peace Hotel)
  [[121.48564, 31.23863], 30, 40], // Customs House
  [[121.48526, 31.24152], 35, 40], // Bank of China
];
export const SITES = [];

/** Year built for well-known towers that lack a start_date: [regexp on name, year]. */
export const KNOWN = [
  [/^锦江饭店|^Jinjiang Hotel$/, 1929], [/华懋公寓|Cathay Mansions/, 1929], [/百老汇大厦|^上海大厦$|Broadway Mansions/, 1934],
  // ICBC before the Bank of China rule: its English name contains "Bank of China".
  [/工商银行|Industrial and Commercial Bank/, 1997],
  [/国际饭店|Park Hotel/, 1934], [/中国银行大楼|Bank of China/, 1937], [/上海宾馆/, 1983], [/联谊大厦|Union Building/, 1985],
  [/静安希尔顿|希尔顿酒店|Hilton/, 1988], [/新锦江|New Jinjiang/, 1990], [/上海商城|Shanghai Centre/, 1990],
  [/新世界|New World/, 2002], [/上海国际贸易中心/, 1987], [/上海证券大厦|Securities/, 1997], [/金茂/, 1999],
  [/恒隆广场|Plaza 66|Plaza66/, 2001], [/明天广场|Tomorrow Square/, 2003], [/中银大厦|BOC Tower/, 2000],
  [/交银金融大厦|Bank of Communications/, 1999], [/世茂国际广场|Shimao International Plaza/, 2006],
  [/国金中心|IFC|国际金融中心/, 2010], [/白玉兰广场|Sinar Mas|Baiyulan/, 2017], [/上海中心/, 2015],
  [/环球金融中心/, 2008], [/港汇|Grand Gateway/, 1999], [/会德丰|Wheelock/, 2010], [/嘉里中心|Kerry Centre/, 1998],
  [/香港广场/, 1999], [/中环广场/, 1999], [/瑞金大厦/, 1998], [/东方曼哈顿/, 1998], [/嘉里|Kerry/, 2013],
  [/北外滩|White Magnolia/, 2017], [/前滩|Qiantan/, 2020], [/徐家汇中心|Xujiahui Center/, 2023],
  [/上海浦东发展银行|浦发/, 2000], [/上海森茂|Senmao/, 1999], [/上海信息大楼/, 2001], [/中融碧玉蓝天/, 2005],
  [/裕景国际/, 2009], [/上海银行大厦/, 2005], [/交通银行/, 1999], [/上海期货大厦/, 2000], [/招商局大厦/, 1995],
  [/张江科技门/, 2023], [/上海世茂广场|Shimao/, 2006], [/汤臣/, 1998], [/证大/, 2007], [/花旗/, 2005], [/汇亚|Hang Seng/, 2000], [/^汇丰银行大楼$/, 2000], [/招商银行上海大厦/, 2003], [/中国保险大厦/, 2000], [/中国人保/, 2000],
];
/** District boxes [w, s, e, n] -> year range for towers without a date: tall (h >= split) / shorter. */
export const DISTRICTS = [
  { box: [121.4905, 31.228, 121.5176, 31.2471], name: 'Lujiazui', tall: [1997, 2017], short: [1993, 2012], split: 120 },
  { box: [121.5006, 31.207, 121.5557, 31.2372], name: 'Inner Pudong', tall: [2000, 2020], short: [1993, 2015], split: 120 },
  { box: [121.4354, 31.2219, 121.4755, 31.2419], name: 'Nanjing West Road / Jing’an', tall: [1990, 2018], short: [1985, 2015], split: 150 },
  { box: [121.4154, 31.1819, 121.4454, 31.2019], name: 'Xujiahui', tall: [1995, 2022], short: [1990, 2018], split: 120 },
  { box: [121.3904, 31.1969, 121.4154, 31.2118], name: 'Hongqiao development zone', tall: [1988, 2005], short: [1986, 2008], split: 80 },
  { box: [121.4655, 31.152, 121.4956, 31.202], name: 'Expo and Qiantan', tall: [2010, 2023], short: [2008, 2022], split: 100 },
  { box: [121.4855, 31.247, 121.5156, 31.2621], name: 'North Bund', tall: [2008, 2023], short: [2000, 2020], split: 150 },
];
/** Undated towers outside DISTRICTS, by height: Shanghai's towers are almost all from after 1985. */
export const heightYears = [[250, 2000, 2022], [150, 1993, 2022], [80, 1988, 2022], [-Infinity, 1984, 2022]];
export const maxTowers = 9000;
