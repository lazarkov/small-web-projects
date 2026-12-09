// World War II, 1937-1945: from the war in China and the road to war in Europe
// to the atomic bombs and Japan's surrender. Format as in ../histories.mjs.
export default {
  id: 'ww2',
  // The Axis powers and their colonies (1938 snapshot), then occupied Germany and Japan (1945).
  polities: [
    'Germany', 'Italy', 'Empire of Japan', 'Saipan',
    'Libya', 'Eritrea (Italy)', 'Ethiopia (Italy)', 'Italian Somaliland',
    'Germany (France)', 'Germany (Soviet)', 'Germany (UK)', 'Germany (USA)', 'Japan (USA)',
  ],
  title: 'World War II',
  iso: 'DEU',
  view: [20, 42],
  span: '1939 – 1945',
  summary: 'From the war in China and the invasion of Poland to Pearl Harbor, D-Day, Stalingrad, the atomic bombs and the surrender of Japan.',
  keywords: 'ww2 wwii world war 2 two second world war axis allies hitler churchill roosevelt stalin pearl harbor d-day normandy midway stalingrad holocaust hiroshima',
  // To the end of 1945, so that year's events (January to September) spread out.
  scale: [[1937, 0], [1939, 0.13], [1941, 0.35], [1942, 0.48], [1944, 0.71], [1945, 0.86], [1945.99, 1]],
  start: 1939,
  // The strip below shows the states that rose or fell during the war, each
  // over its months - so the bars start and stop at different points. (The
  // great powers that lasted throughout are in the territory panel.)
  // [name, kind, from, to] in fractional years; to null = still exists.
  people: { heading: 'States in', prefix: 'States:', active: 'in existence' },
  leaders: [
    ['Fascist Italy', 'Axis power, until Mussolini fell', 1937, 1943.56],
    ['Nazi Germany', 'Axis power, until its surrender', 1937, 1945.35],
    ['Empire of Japan', 'Axis power, until its surrender', 1937, 1945.67],
    ['Slovak State', 'German client state', 1939.2, 1945.32],
    ['Protectorate of Bohemia and Moravia', 'German protectorate', 1939.21, 1945.35],
    ['Mengjiang', 'Japanese puppet state', 1939.67, 1945.63],
    ['Wang Jingwei regime', 'Japanese puppet state', 1940.25, 1945.63],
    ['Vichy France', 'Collaborationist regime', 1940.52, 1944.65],
    ['Free France', 'Government in exile', 1940.47, 1944.65],
    ['Independent State of Croatia', 'Axis puppet state', 1941.27, 1945.35],
    ['State of Burma', 'Japanese puppet state', 1943.58, 1945.24],
    ['Italian Social Republic', 'German puppet state', 1943.72, 1945.32],
    ['Second Philippine Republic', 'Japanese puppet state', 1943.79, 1945.63],
    ['Lebanon', 'New independent state', 1943.89, null],
    ['Republic of Iceland', 'New republic', 1944.46, null],
    ['Indonesia', 'Declared independence', 1945.62, null],
    ['Democratic Republic of Vietnam', 'Declared independence', 1945.67, null],
  ],
  events: [
    { year: 1937, title: 'The Marco Polo Bridge', place: 'Near Beijing', lon: 116.21, lat: 39.85, article: 'Marco Polo Bridge incident', story: 'A night clash between Chinese and Japanese troops outside Beijing escalated into full-scale war between Japan and China - for many historians, the true start of World War II in Asia.', when: [7, 7, 15] },
    { year: 1937, title: 'The Nanjing Massacre', place: 'Nanjing', lon: 118.78, lat: 32.06, article: 'Nanjing Massacre', story: 'After capturing China’s capital, Japanese troops killed civilians and prisoners of war over six weeks. Estimates of the dead range from tens of thousands to more than 200,000.', when: [12, 13, 4] },
    { year: 1938, title: 'The Anschluss', place: 'Vienna', lon: 16.37, lat: 48.21, article: 'Anschluss', story: 'German troops marched into Austria unopposed, and Hitler annexed his birth country into the Reich.', when: [3, 12, 11] },
    { year: 1938, title: 'The Munich Agreement', place: 'Munich', lon: 11.58, lat: 48.14, article: 'Munich Agreement', story: 'Britain and France let Germany take Czechoslovakia’s Sudetenland in hope of avoiding war. Chamberlain promised "peace for our time"; within six months Hitler seized the rest of the Czech lands.', when: [9, 30, 0] },
    { year: 1939, title: 'The Nazi-Soviet Pact', place: 'Moscow', lon: 37.62, lat: 55.75, article: 'Molotov–Ribbentrop Pact', story: 'Hitler and Stalin signed a non-aggression pact whose secret protocol divided Poland, the Baltic states and Finland between them.', when: [8, 23, 20] },
    { year: 1939, title: 'Germany invades Poland', place: 'Westerplatte', lon: 18.67, lat: 54.41, article: 'Invasion of Poland', story: 'German forces crossed into Poland at dawn. Britain and France declared war two days later, and the Soviet Union invaded from the east on September 17.', when: [9, 1, 3] },
    { year: 1940, title: 'Blitzkrieg in the West', place: 'Sedan', lon: 4.94, lat: 49.7, article: 'Battle of France', story: 'Germany struck the Netherlands, Belgium and France. Panzers broke through the Ardennes at Sedan, and France fell in six weeks.', when: [5, 10, 4] },
    { year: 1940, title: 'Dunkirk', place: 'Dunkirk', lon: 2.38, lat: 51.03, article: 'Dunkirk evacuation', story: 'Warships and hundreds of civilian "little ships" lifted some 338,000 British and French soldiers off the beaches as the Germans closed in.', when: [5, 26, 12] },
    { year: 1940, title: 'The Battle of Britain', place: 'London', lon: -0.13, lat: 51.51, article: 'Battle of Britain', story: 'The Royal Air Force fought off the Luftwaffe through the summer and fall, forcing Hitler to shelve his invasion of Britain. The Blitz on British cities followed.', when: [7, 10, 12] },
    { year: 1941, title: 'Operation Barbarossa', place: 'Brest, Belarus', lon: 23.66, lat: 52.08, article: 'Operation Barbarossa', story: 'More than three million Axis troops invaded the Soviet Union along a front from the Baltic to the Black Sea - the largest invasion in history.', when: [6, 22, 1] },
    { year: 1941, title: 'The Siege of Leningrad', place: 'Leningrad', lon: 30.32, lat: 59.94, article: 'Siege of Leningrad', story: 'German and Finnish forces cut off Leningrad for 872 days. Hundreds of thousands of civilians died, most of them from starvation.', when: [9, 8, 10] },
    { year: 1941, title: 'Pearl Harbor', place: 'Pearl Harbor, Hawaii', lon: -157.95, lat: 21.36, article: 'Attack on Pearl Harbor', story: 'Japanese carrier planes struck the US Pacific Fleet on a Sunday morning, killing 2,403 Americans. The next day the United States declared war on Japan.', when: [12, 7, 18] },
    { year: 1942, title: 'The Wannsee Conference', place: 'Wannsee, Berlin', lon: 13.17, lat: 52.43, article: 'Wannsee Conference', story: 'Senior Nazi officials met to coordinate the "Final Solution", the systematic murder of Europe’s Jews. The Holocaust killed six million Jews and millions of others.', when: [1, 20, 11] },
    { year: 1942, title: 'Japanese American internment', place: 'Washington, D.C.', lon: -77.04, lat: 38.9, article: 'Internment of Japanese Americans', story: 'Executive Order 9066 led to the forced removal of about 120,000 people of Japanese descent from the West Coast to camps - most of them US citizens.', when: [2, 19, 17] },
    { year: 1942, title: 'The Battle of Midway', place: 'Midway Atoll', lon: -177.37, lat: 28.21, article: 'Battle of Midway', story: 'Forewarned by codebreakers, US dive bombers sank four Japanese carriers in a single day, turning the tide of the war in the Pacific.', when: [6, 4, 17] },
    { year: 1942, title: 'Guadalcanal', place: 'Solomon Islands', lon: 160.0, lat: -9.43, article: 'Guadalcanal campaign', story: 'US Marines landed on Guadalcanal in the first major Allied offensive against Japan, beginning six months of jungle and naval battles.', when: [8, 7, 0] },
    { year: 1942, title: 'El Alamein', place: 'El Alamein, Egypt', lon: 28.95, lat: 30.83, article: 'Second Battle of El Alamein', story: 'Montgomery’s Eighth Army broke Rommel’s Afrika Korps in the Egyptian desert. Days later Allied troops landed in Morocco and Algeria.', when: [10, 23, 19] },
    { year: 1943, title: 'Stalingrad', place: 'Stalingrad', lon: 44.52, lat: 48.71, article: 'Battle of Stalingrad', story: 'After five months of street fighting and encirclement, the German Sixth Army surrendered - about 91,000 men went into captivity. The Eastern Front turned.', when: [2, 2, 9] },
    { year: 1943, title: 'The Warsaw Ghetto Uprising', place: 'Warsaw', lon: 20.99, lat: 52.25, article: 'Warsaw Ghetto Uprising', story: 'Jewish fighters with a few pistols and homemade bombs resisted the deportation of the ghetto to Treblinka for almost a month before it was burned to the ground.', when: [4, 19, 5] },
    { year: 1943, title: 'Kursk', place: 'Kursk', lon: 36.19, lat: 51.73, article: 'Battle of Kursk', story: 'Germany’s last great offensive in the East became one of the largest tank battles ever fought. The Red Army held, then drove west.', when: [7, 5, 3] },
    { year: 1943, title: 'The invasion of Sicily', place: 'Gela, Sicily', lon: 14.25, lat: 37.07, article: 'Allied invasion of Sicily', story: 'American and British forces landed in Sicily. Within weeks Mussolini was deposed, and in September Italy surrendered as the Allies fought onto the mainland.', when: [7, 10, 3] },
    { year: 1944, title: 'D-Day', place: 'Omaha Beach, Normandy', lon: -0.87, lat: 49.37, article: 'Normandy landings', story: 'About 156,000 Allied troops crossed the English Channel and stormed five beaches in Normandy - the largest seaborne invasion in history. Paris was liberated in August.', when: [6, 6, 5] },
    { year: 1944, title: 'The liberation of Paris', place: 'Paris', lon: 2.35, lat: 48.86, article: 'Liberation of Paris', story: 'The French Resistance rose and Free French and American troops entered the city. De Gaulle walked down the Champs-Élysées the next day.', when: [8, 25, 13] },
    { year: 1944, title: 'Leyte Gulf', place: 'Leyte Gulf, Philippines', lon: 125.4, lat: 10.9, article: 'Battle of Leyte Gulf', story: 'In the largest naval battle in history, the US Navy crushed the Japanese fleet off the Philippines. Japan launched its first organized kamikaze attacks.', when: [10, 23, 0] },
    { year: 1944, title: 'The Battle of the Bulge', place: 'Bastogne, Belgium', lon: 5.72, lat: 50.0, article: 'Battle of the Bulge', story: 'Germany’s surprise winter offensive in the Ardennes became the largest battle the US Army fought in the war. The 101st Airborne held out, surrounded, at Bastogne.', when: [12, 16, 5] },
    { year: 1945, title: 'Auschwitz liberated', place: 'Oświęcim, Poland', lon: 19.2, lat: 50.03, article: 'Auschwitz concentration camp', story: 'Soviet soldiers found about 7,000 prisoners left alive at Auschwitz, where some 1.1 million people, most of them Jews, had been murdered.', when: [1, 27, 14] },
    { year: 1945, title: 'The Yalta Conference', place: 'Yalta, Crimea', lon: 34.14, lat: 44.47, article: 'Yalta Conference', story: 'Roosevelt, Churchill and Stalin planned the defeat and occupation of Germany, the United Nations and the Soviet entry into the war against Japan.', when: [2, 4, 13] },
    { year: 1945, title: 'Iwo Jima', place: 'Iwo Jima', lon: 141.29, lat: 24.78, article: 'Battle of Iwo Jima', story: 'US Marines fought for five weeks for this volcanic island; nearly 7,000 Americans died. The photo of the flag raising on Mount Suribachi became an icon.', when: [2, 19, 0] },
    { year: 1945, title: 'Okinawa', place: 'Okinawa', lon: 127.75, lat: 26.33, article: 'Battle of Okinawa', story: 'The bloodiest battle of the Pacific War lasted nearly three months, killing more than 12,000 Americans, most of the Japanese defenders and tens of thousands of Okinawan civilians.', when: [4, 1, 0] },
    { year: 1945, title: 'The fall of Berlin', place: 'Berlin', lon: 13.38, lat: 52.52, article: 'Battle of Berlin', story: 'The Red Army fought its way into Berlin. Hitler killed himself in his bunker on April 30, and the city’s garrison surrendered two days later.', when: [5, 2, 10] },
    { year: 1945, title: 'Germany surrenders', place: 'Reims', lon: 4.03, lat: 49.26, article: 'German Instrument of Surrender', story: 'Germany signed an unconditional surrender, effective May 8 - Victory in Europe Day, celebrated in crowds from Times Square to Red Square.', when: [5, 7, 1] },
    { year: 1945, title: 'Hiroshima', place: 'Hiroshima', lon: 132.45, lat: 34.39, article: 'Atomic bombings of Hiroshima and Nagasaki', story: 'A single American B-29 dropped the first atomic bomb used in war, the product of the Manhattan Project. Around 70,000 people died at once, and many more by the end of the year.', when: [8, 6, 0] },
    { year: 1945, title: 'Nagasaki', place: 'Nagasaki', lon: 129.87, lat: 32.77, article: 'Fat Man', story: 'A second atomic bomb destroyed much of Nagasaki, a day after the Soviet Union declared war on Japan and invaded Manchuria.', when: [8, 9, 2] },
    { year: 1945, title: 'Japan surrenders', place: 'Tokyo Bay', lon: 139.75, lat: 35.35, article: 'Surrender of Japan', story: 'Japan’s envoys signed the instrument of surrender aboard the USS Missouri, with General MacArthur presiding. The deadliest war in history was over.', when: [9, 2, 0] },
    // New states formed during the war.
    { year: 1939, title: 'The Slovak State', place: 'Bratislava', lon: 17.11, lat: 48.15, article: 'Slovak Republic (1939–1945)', story: 'As Germany dismantled Czechoslovakia, Slovakia declared itself a separate state under Jozef Tiso - nominally independent, in practice a German client allied with the Reich.', when: [3, 14, 11] },
    { year: 1939, title: 'The Protectorate of Bohemia and Moravia', place: 'Prague', lon: 14.42, lat: 50.09, article: 'Protectorate of Bohemia and Moravia', story: 'A day after Slovakia broke away, German troops occupied the Czech lands and Hitler proclaimed them a protectorate of the Reich from Prague Castle.', when: [3, 16, 11] },
    { year: 1940, title: 'Vichy France', place: 'Vichy', lon: 3.43, lat: 46.13, article: 'Vichy France', story: 'After France’s defeat, its parliament voted full powers to Marshal Pétain. His regime, based in the spa town of Vichy, ruled the unoccupied south and collaborated with Germany.', when: [7, 10, 12] },
    { year: 1941, title: 'The Independent State of Croatia', place: 'Zagreb', lon: 15.98, lat: 45.81, article: 'Independent State of Croatia', story: 'As the Axis invaded Yugoslavia, the fascist Ustaše proclaimed a Croatian state in Zagreb - an Axis puppet that persecuted Serbs, Jews and Roma.', when: [4, 10, 11] },
    { year: 1943, title: 'Lebanon’s independence', place: 'Beirut', lon: 35.5, lat: 33.89, article: 'Lebanese Independence Day', story: 'Free French authorities arrested Lebanon’s new government for ending the French mandate; protests forced their release on 22 November, now Lebanon’s Independence Day.', when: [11, 22, 10] },
    { year: 1944, title: 'The Republic of Iceland', place: 'Þingvellir', lon: -21.12, lat: 64.26, article: 'Icelandic National Day', story: 'With Denmark under German occupation, Iceland ended its union with the Danish crown and declared a republic at Þingvellir, site of its ancient parliament.', when: [6, 17, 13] },
    { year: 1945, title: 'Indonesia declares independence', place: 'Jakarta', lon: 106.83, lat: -6.2, article: 'Proclamation of Indonesian Independence', story: 'Two days after Japan’s surrender, Sukarno and Mohammad Hatta proclaimed Indonesia’s independence in Jakarta; four years of war with the Dutch followed.', when: [8, 17, 3] },
    { year: 1945, title: 'Vietnam declares independence', place: 'Hanoi', lon: 105.83, lat: 21.04, article: 'Declaration of independence of the Democratic Republic of Vietnam', story: 'On the day Japan signed its surrender, Ho Chi Minh read the declaration of the Democratic Republic of Vietnam to a vast crowd in Hanoi’s Ba Đình Square.', when: [9, 2, 7] },
  ],
  sortByDate: true,
  /**
   * The side panel shows territory instead of leaders: the area each major
   * power controlled around mid-year, in square miles, including colonies and
   * occupied land. Sourced points: the Empire of Japan 766,000 (1938) and
   * 2,900,000 (1942); the German Reich 244,706 (1939) and 317,957 (1940)
   * (Wikipedia infoboxes). Other values are estimates from the annexations,
   * occupations and losses of each year.
   */
  territory: {
    unit: 'sq mi',
    note: 'Approximate area under each power’s control, including colonies and occupied territory, at the date of the card (mid-year when browsing), read between yearly figures. Estimates between sourced figures.',
    years: [1937, 1938, 1939, 1940, 1941, 1942, 1943, 1944, 1945],
    powers: [
      { name: 'British Empire', values: [13000000, 13000000, 13000000, 13000000, 13000000, 12600000, 12600000, 12700000, 13000000] },
      { name: 'Soviet Union', values: [8190000, 8190000, 8190000, 8600000, 8500000, 7900000, 8000000, 8500000, 8600000] },
      { name: 'United States', values: [3740000, 3740000, 3740000, 3740000, 3740000, 3620000, 3620000, 3630000, 3740000] },
      { name: 'Free China', values: [3300000, 2900000, 2800000, 2800000, 2800000, 2800000, 2800000, 2600000, 2700000] },
      // `surrendered`: the date (fractional year) its territory goes to nothing.
      { name: 'Empire of Japan', values: [690000, 766000, 840000, 870000, 980000, 2900000, 2800000, 2600000, 2000000], surrendered: [1945, 9, 2] },
      { name: 'Nazi Germany', values: [181000, 207000, 230000, 720000, 950000, 1400000, 1350000, 1000000, 300000], surrendered: [1945, 5, 7] }, // signed at Reims; in force on the 8th
      { name: 'Fascist Italy', values: [1450000, 1450000, 1460000, 1530000, 950000, 950000, 150000, 0, 0], surrendered: [1943, 9, 8] },
    ],
  },
  /**
   * The panel's other view: deaths so far, military and civilian, each value
   * the running total at the end of that year. Totals are mid-range figures
   * from Wikipedia's World War II casualties table; the years between are
   * estimates by the phase of the war.
   */
  casualties: {
    "unit": "deaths",
    "note": "Approximate military and civilian deaths so far, from all causes of the war, including the Holocaust and war-time famine. Each country's total is a mid-range estimate (Wikipedia, World War II casualties), spread over the years by when the fighting and killing took place - rough, especially between years.",
    "years": [
      1937,
      1938,
      1939,
      1940,
      1941,
      1942,
      1943,
      1944,
      1945
    ],
    "powers": [
      {
        "name": "Soviet Union",
        "values": [
          0,
          0,
          10000,
          150000,
          5000000,
          11000000,
          16500000,
          21500000,
          24000000
        ]
      },
      {
        "name": "China",
        "values": [
          800000,
          2500000,
          4500000,
          6500000,
          8500000,
          11000000,
          13500000,
          17000000,
          20000000
        ]
      },
      {
        "name": "Germany",
        "values": [
          0,
          0,
          20000,
          100000,
          500000,
          1200000,
          2300000,
          4400000,
          7400000
        ]
      },
      {
        "name": "Poland",
        "values": [
          0,
          0,
          250000,
          600000,
          1100000,
          2800000,
          4600000,
          5600000,
          5900000
        ]
      },
      {
        "name": "Japan",
        "values": [
          30000,
          100000,
          200000,
          300000,
          400000,
          600000,
          900000,
          1700000,
          3000000
        ]
      },
      {
        "name": "France",
        "values": [
          0,
          0,
          10000,
          150000,
          200000,
          270000,
          330000,
          520000,
          600000
        ]
      },
      {
        "name": "Italy",
        "values": [
          0,
          0,
          0,
          20000,
          90000,
          170000,
          270000,
          400000,
          480000
        ]
      },
      {
        "name": "United Kingdom",
        "values": [
          0,
          0,
          10000,
          80000,
          150000,
          220000,
          290000,
          390000,
          450000
        ]
      },
      {
        "name": "United States",
        "values": [
          0,
          0,
          0,
          0,
          3000,
          30000,
          90000,
          250000,
          420000
        ]
      }
    ]
  },
  /**
   * The panel's third view: men under arms, around mid-year (mostly Mark
   * Harrison, The Economics of World War II).
   */
  soldiers: {
    "unit": "men",
    "note": "Men under arms in each power's armed forces, around mid-year, read between yearly figures. Mostly from Mark Harrison, The Economics of World War II (1998); China's and the pre-war years' figures are rougher estimates.",
    "years": [
      1937,
      1938,
      1939,
      1940,
      1941,
      1942,
      1943,
      1944,
      1945
    ],
    "powers": [
      {
        "name": "Soviet Union",
        "values": [
          1500000,
          1500000,
          2500000,
          5000000,
          7100000,
          11340000,
          11858000,
          12225000,
          12100000
        ]
      },
      {
        "name": "United States",
        "values": [
          312000,
          322000,
          334000,
          458000,
          1801000,
          3859000,
          9045000,
          11452000,
          11858000
        ]
      },
      {
        "name": "Nazi Germany",
        "values": [
          700000,
          1000000,
          4522000,
          5600000,
          7309000,
          8410000,
          9480000,
          9420000,
          7830000
        ],
        "surrendered": [
          1945,
          5,
          7
        ]
      },
      {
        "name": "Empire of Japan",
        "values": [
          950000,
          1150000,
          1620000,
          1723000,
          2411000,
          2829000,
          3808000,
          5365000,
          7193000
        ],
        "surrendered": [
          1945,
          9,
          2
        ]
      },
      {
        "name": "United Kingdom",
        "values": [
          400000,
          420000,
          480000,
          2273000,
          3383000,
          3784000,
          4300000,
          4500000,
          4653000
        ]
      },
      {
        "name": "China",
        "values": [
          1700000,
          2000000,
          2600000,
          3800000,
          3800000,
          3800000,
          3700000,
          3500000,
          3500000
        ]
      },
      {
        "name": "Fascist Italy",
        "values": [
          800000,
          800000,
          1740000,
          2340000,
          3227000,
          3810000,
          3815000,
          0,
          0
        ],
        "surrendered": [
          1943,
          9,
          8
        ]
      },
      {
        "name": "France",
        "values": [
          700000,
          700000,
          5000000,
          1500000,
          50000,
          60000,
          300000,
          560000,
          1250000
        ]
      }
    ]
  },
  seo: {
    slug: 'world-war-2',
    titleTag: 'WW2 Timeline: Interactive Map of World War II (1939–1945)',
    description: 'Explore World War II on an interactive 3D globe: Pearl Harbor, D-Day, Midway, Stalingrad, Iwo Jima and Hiroshima, with key dates, leaders and maps, 1937–1945.',
    about: { name: 'World War II', wikipedia: 'https://en.wikipedia.org/wiki/World_War_II' },
    intro: 'Follow World War II battle by battle on a 3D globe, from the Japanese invasion of China and Hitler’s invasion of Poland in 1939 to the surrender of Japan in 1945. See the attack on Pearl Harbor, Dunkirk, the Battle of Britain, Operation Barbarossa, Midway, Stalingrad, D-Day, the Battle of the Bulge, Iwo Jima, Okinawa and the atomic bombings of Hiroshima and Nagasaki, alongside the Holocaust and the home front - and the leaders who fought the war, from Roosevelt, Churchill and Stalin to Hitler and Tojo.',
  },
};
