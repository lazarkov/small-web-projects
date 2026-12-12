// Serbia, from the medieval principality to today. Format as in ../histories.mjs.
export default {
  id: 'serbia',
  // Polities that are this country in the historical border snapshots (by name or 'part of').
  // Yugoslavia (1918-1992) is included: Serbia was its largest part and Belgrade its capital.
  // 'Raška' is the 1300 snapshot's name for the Serbian kingdom.
  polities: ['Serbia', 'Raška', 'Yugoslavia'],
  // The snapshots have no Serbia in 1200 (the Bulgarian state is drawn over the
  // whole Balkans) nor in 1400 (Bosnia and the Ottomans): the Grand Principality
  // under the Nemanjići, and the Serbian Despotate, drawn in approximately.
  areas: [
    { snapshots: [1200], within: [[18.4, 42.9], [19.0, 43.4], [19.6, 43.6], [20.3, 43.9], [21.0, 43.8], [21.6, 43.4], [21.7, 42.9], [21.2, 42.5], [20.5, 42.2], [19.6, 41.9], [19.1, 41.9], [18.5, 42.3], [18.2, 42.6]] },
    { snapshots: [1400], within: [[19.3, 44.9], [20.4, 44.85], [21.5, 44.7], [22.4, 44.3], [22.2, 43.6], [21.9, 43.1], [21.5, 42.6], [21.0, 42.3], [20.4, 42.6], [19.9, 43.0], [19.4, 43.6], [19.2, 44.3]] },
  ],
  title: 'History of Serbia',
  iso: 'SRB',
  view: [20.9, 44.0],
  span: 'c. 870 – today',
  summary: 'From the Nemanjić kings and Dušan’s empire through Kosovo 1389, Ottoman rule and the uprisings to independence, two world wars, Yugoslavia, the 1990s and today.',
  keywords: 'serbia serbian nemanjic dusan kosovo ottoman uprising karadjordje obrenovic yugoslavia tito milosevic belgrade',
  scale: [[870, 0], [1166, 0.12], [1459, 0.3], [1804, 0.45], [1918, 0.65], [1991, 0.85], [2025, 1]],
  start: 1804,
  leaders: [
    ['Vlastimir', 'Prince', 830, 851], ['Mutimir', 'Prince', 851, 891], ['Časlav', 'Prince', 927, 960],
    ['Stefan Nemanja', 'Grand Prince', 1166, 1196], ['Stefan the First-Crowned', 'Grand Prince, King from 1217', 1196, 1228],
    ['Stefan Radoslav', 'King', 1228, 1233], ['Stefan Vladislav', 'King', 1234, 1243], ['Stefan Uroš I', 'King', 1243, 1276],
    ['Stefan Dragutin', 'King', 1276, 1282], ['Stefan Milutin', 'King', 1282, 1321], ['Stefan Dečanski', 'King', 1322, 1331],
    ['Stefan Dušan', 'King, Emperor from 1346', 1331, 1355], ['Stefan Uroš V', 'Emperor', 1355, 1371],
    ['Prince Lazar', 'Prince', 1373, 1389], ['Stefan Lazarević', 'Prince, Despot from 1402', 1389, 1427],
    ['Đurađ Branković', 'Despot', 1427, 1456], ['Lazar Branković', 'Despot', 1456, 1458],
    ['Karađorđe', 'Grand Leader of the uprising', 1804, 1813], ['Miloš Obrenović', 'Prince', 1815, 1839],
    ['Mihailo Obrenović', 'Prince', 1839, 1842], ['Alexander Karađorđević', 'Prince', 1842, 1858],
    ['Miloš Obrenović', 'Prince', 1858, 1860], ['Mihailo Obrenović', 'Prince', 1860, 1868],
    ['Milan Obrenović', 'Prince, King from 1882', 1868, 1889], ['Alexander Obrenović', 'King', 1889, 1903],
    ['Peter I', 'King', 1903, 1921], ['Alexander I', 'Regent, then King', 1914, 1934],
    ['Prince Paul', 'Regent', 1934, 1941], ['Peter II', 'King', 1934, 1945],
    ['Nikola Pašić', 'Prime Minister', 1891, 1892], ['Nikola Pašić', 'Prime Minister', 1904, 1905],
    ['Nikola Pašić', 'Prime Minister', 1906, 1908], ['Nikola Pašić', 'Prime Minister', 1909, 1911],
    ['Nikola Pašić', 'Prime Minister', 1912, 1918], ['Nikola Pašić', 'Prime Minister of Yugoslavia', 1921, 1926],
    ['Milan Nedić', 'Head of the German-installed government', 1941, 1944],
    ['Josip Broz Tito', 'Prime Minister, then President of Yugoslavia', 1945, 1980],
    ['Ivan Stambolić', 'President of the Presidency of Serbia', 1986, 1987],
    ['Slobodan Milošević', 'President of Serbia', 1989, 1997], ['Slobodan Milošević', 'President of Yugoslavia', 1997, 2000],
    ['Milan Milutinović', 'President of Serbia', 1997, 2002], ['Vojislav Koštunica', 'President of Yugoslavia', 2000, 2003],
    ['Zoran Đinđić', 'Prime Minister', 2001, 2003], ['Zoran Živković', 'Prime Minister', 2003, 2004],
    ['Vojislav Koštunica', 'Prime Minister', 2004, 2008], ['Boris Tadić', 'President', 2004, 2012],
    ['Mirko Cvetković', 'Prime Minister', 2008, 2012], ['Ivica Dačić', 'Prime Minister', 2012, 2014],
    ['Tomislav Nikolić', 'President', 2012, 2017], ['Aleksandar Vučić', 'Prime Minister', 2014, 2017],
    ['Aleksandar Vučić', 'President', 2017, null], ['Ana Brnabić', 'Prime Minister', 2017, 2024],
    ['Miloš Vučević', 'Prime Minister', 2024, 2025], ['Đuro Macut', 'Prime Minister', 2025, null],
  ],
  events: [
    { year: 870, title: 'The Serbs become Christian', place: 'Ras', lon: 20.43, lat: 43.13, article: 'Christianization of the Serbs', story: 'Under Prince Mutimir the Serbs were baptised in the Byzantine rite, with help from the disciples of Cyril and Methodius, who brought the Slavonic liturgy.' },
    { year: 1166, title: 'Stefan Nemanja', place: 'Ras', lon: 20.43, lat: 43.13, article: 'Stefan Nemanja', story: 'Stefan Nemanja became Grand Prince of Raška and founded the Nemanjić dynasty, which ruled Serbia for two centuries; he ended his life as the monk Simeon on Mount Athos.' },
    { year: 1196, title: 'Studenica', place: 'Studenica', lon: 20.53, lat: 43.49, article: 'Studenica Monastery', story: 'Nemanja’s white-marble monastery church of the Virgin at Studenica, with its frescoes, became the model for Serbian church building and the dynasty’s burial place.' },
    { year: 1217, title: 'The Kingdom of Serbia', place: 'Žiča', lon: 20.65, lat: 43.7, article: 'Stefan the First-Crowned', story: 'Nemanja’s son Stefan was crowned King of Serbia with a crown sent by Pope Honorius III - remembered as Stefan the First-Crowned.' },
    { year: 1219, title: 'Saint Sava', place: 'Žiča', lon: 20.65, lat: 43.7, article: 'Saint Sava', story: 'Stefan’s brother Sava won the Serbian Church its independence from Constantinople and became its first archbishop; his school texts and laws made him Serbia’s patron saint.' },
    { year: 1346, title: 'Dušan crowned emperor', abroad: true, place: 'Skopje', lon: 21.43, lat: 42.0, article: 'Stefan Dušan', story: 'Having conquered Macedonia, Albania, Epirus and Thessaly from Byzantium, King Stefan Dušan was crowned "Emperor of the Serbs and Greeks" at Easter in Skopje.', when: [4, 16, 10] },
    { year: 1371, title: 'The Maritsa', abroad: true, place: 'Chernomen, on the Maritsa', lon: 26.15, lat: 41.75, article: 'Battle of Maritsa', story: 'An Ottoman army surprised and destroyed the Serbian lords Vukašin and Uglješa by the Maritsa; Dušan’s empire, already divided, fell apart into rival lordships.', when: [9, 26, 5] },
    { year: 1389, title: 'The Battle of Kosovo', place: 'Kosovo Polje', lon: 21.08, lat: 42.7, article: 'Battle of Kosovo', story: 'Prince Lazar’s army met Sultan Murad I’s on the Field of Blackbirds; both rulers died. The battle, on St Vitus’ Day, became the centre of Serbian epic memory.', when: [6, 15, 9] },
    { year: 1403, title: 'Belgrade, Serbia’s capital', place: 'Belgrade', lon: 20.45, lat: 44.82, article: 'Stefan Lazarević', story: 'Despot Stefan Lazarević, a Hungarian vassal, made Belgrade his capital for the first time, rebuilding its fortress, and wrote poetry there.' },
    { year: 1459, title: 'The fall of Smederevo', place: 'Smederevo', lon: 20.93, lat: 44.67, article: 'Smederevo Fortress', story: 'The Ottomans took Smederevo, the Despotate’s last capital, and Serbia became part of the Ottoman Empire for more than 350 years.', when: [6, 20, 9] },
    { year: 1690, title: 'The Great Migration', abroad: true, place: 'Szentendre, Hungary', lon: 19.08, lat: 47.67, article: 'Great Migrations of the Serbs', story: 'After a failed Habsburg war against the Ottomans, Patriarch Arsenije III led tens of thousands of Serbs north across the Danube and Sava into Habsburg Hungary.' },
    { year: 1804, title: 'The First Serbian Uprising', place: 'Orašac', lon: 20.6, lat: 44.33, article: 'First Serbian Uprising', story: 'After the janissaries murdered Serbian notables, the leaders of the Belgrade Pashalik met at Orašac and chose the livestock trader Karađorđe to lead a revolt; it took Belgrade in 1806 and was crushed in 1813.', when: [2, 15, 10] },
    { year: 1815, title: 'The Second Serbian Uprising', place: 'Takovo', lon: 20.33, lat: 44.07, article: 'Second Serbian Uprising', story: 'On Palm Sunday Miloš Obrenović raised a new revolt at Takovo; by fighting and bargaining he won Serbia self-government, recognised by the sultan as a principality in 1830.', when: [4, 23, 10] },
    { year: 1835, title: 'The Sretenje Constitution', place: 'Kragujevac', lon: 20.91, lat: 44.01, article: 'Sretenje Constitution', story: 'Serbia’s first constitution, one of the most liberal in Europe of its day, abolished feudal duties; under pressure from Russia, Austria and the Porte, Miloš suspended it within weeks.', when: [2, 15, 11] },
    { year: 1867, title: 'The last Ottoman garrison leaves', place: 'Belgrade Fortress', lon: 20.45, lat: 44.82, article: 'Belgrade Fortress', story: 'Prince Mihailo’s diplomacy got the Ottoman garrisons withdrawn; the keys of Belgrade’s fortress were handed to him at Kalemegdan.', when: [4, 18, 11] },
    { year: 1878, title: 'Independence at Berlin', abroad: true, place: 'Berlin', lon: 13.38, lat: 52.51, article: 'Congress of Berlin', story: 'After the war of 1876–78 the great powers at the Congress of Berlin recognised Serbia as an independent state, enlarged around Niš.', when: [7, 13, 12] },
    { year: 1882, title: 'The Kingdom of Serbia', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Kingdom of Serbia', story: 'Prince Milan Obrenović proclaimed himself king; the modern Kingdom of Serbia lasted until it joined Yugoslavia in 1918.', when: [3, 6, 11] },
    { year: 1903, title: 'The May Overthrow', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'May Overthrow', story: 'Army officers killed the unpopular King Alexander Obrenović and Queen Draga in the palace; Peter Karađorđević became king, and parliamentary government took hold.', when: [6, 11, 0] },
    { year: 1912, title: 'The Balkan Wars', abroad: true, place: 'Kumanovo', lon: 21.71, lat: 42.13, article: 'Battle of Kumanovo', story: 'Allied with Bulgaria, Greece and Montenegro, Serbia defeated the Ottomans at Kumanovo; by 1913 it had taken Kosovo and northern Macedonia and nearly doubled its size.', when: [10, 23, 8] },
    { year: 1914, title: 'The Sarajevo assassination', abroad: true, place: 'Sarajevo', lon: 18.43, lat: 43.86, article: 'Assassination of Archduke Franz Ferdinand', story: 'Gavrilo Princip, a Bosnian Serb of the Young Bosnia movement armed with help from Serbian officers, shot the Austrian heir; Austria-Hungary declared war on Serbia a month later.', when: [6, 28, 9] },
    { year: 1914, title: 'Cer', place: 'Cer mountain', lon: 19.45, lat: 44.6, article: 'Battle of Cer', story: 'General Stepa Stepanović’s army drove the first Austro-Hungarian invasion back across the Drina - the first Allied victory of the war. In December Serbia won again at the Kolubara.', when: [8, 16, 4] },
    { year: 1915, title: 'The retreat through Albania', abroad: true, place: 'Albanian mountains', lon: 19.9, lat: 42.1, article: 'Serbian campaign', story: 'Invaded by Germany, Austria-Hungary and Bulgaria, the Serbian army, the old King Peter and many civilians retreated over the snowbound Albanian mountains to the Adriatic; tens of thousands died of cold, hunger and disease.', when: [11, 25, 10] },
    { year: 1916, title: 'Kajmakčalan', abroad: true, place: 'Kajmakčalan', lon: 21.8, lat: 40.97, article: 'Battle of Kajmakčalan', story: 'Rebuilt on Corfu and shipped to the Salonika front, the Serbian army stormed the 2,524-metre peak of Kajmakčalan, within sight of home.', when: [9, 30, 6] },
    { year: 1918, title: 'Dobro Pole', abroad: true, place: 'Dobro Pole', lon: 21.9, lat: 41.07, article: 'Battle of Dobro Pole', story: 'Serbian and French troops broke the Bulgarian line on the Salonika front; Bulgaria sued for peace and the Serbian army freed Belgrade on 1 November.', when: [9, 15, 5] },
    { year: 1918, title: 'Yugoslavia', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Kingdom of Yugoslavia', story: 'Prince Regent Alexander proclaimed the Kingdom of Serbs, Croats and Slovenes; renamed Yugoslavia in 1929, it united the South Slavs under the Serbian dynasty.', when: [12, 1, 17] },
    { year: 1941, title: 'Invasion and occupation', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Invasion of Yugoslavia', story: 'Days after a coup against the pact with Hitler, Germany bombed Belgrade and the Axis carved Yugoslavia up. Partisans and Chetniks resisted, and also fought each other; German reprisals killed thousands of civilians.', when: [4, 6, 5] },
    { year: 1944, title: 'The liberation of Belgrade', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Belgrade offensive', story: 'Tito’s Partisans and the Soviet Red Army drove the Germans out of Belgrade after a week of street fighting.', when: [10, 20, 10] },
    { year: 1945, title: 'Tito’s Yugoslavia', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Socialist Federal Republic of Yugoslavia', story: 'The monarchy was abolished and Yugoslavia became a federal communist republic of six republics, Serbia with two autonomous provinces, Vojvodina and Kosovo.', when: [11, 29, 11] },
    { year: 1948, title: 'Tito says no to Stalin', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Tito–Stalin split', story: 'Expelled from the Cominform, Yugoslavia went its own way between the blocs, with Western aid and, later, open borders for its workers.', when: [6, 28, 12] },
    { year: 1961, title: 'The Non-Aligned Movement', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Non-Aligned Movement', story: 'Tito hosted the first summit of the Non-Aligned Movement in Belgrade, with Nehru, Nasser, Sukarno and Nkrumah - 25 states joining neither Cold War bloc.', when: [9, 1, 10] },
    { year: 1989, title: 'Milošević', place: 'Gazimestan, Kosovo', lon: 21.13, lat: 42.69, article: 'Slobodan Milošević', story: 'Slobodan Milošević, who had ended Kosovo’s and Vojvodina’s autonomy, addressed a vast crowd on the 600th anniversary of the Battle of Kosovo, warning of "armed battles" to come.', when: [6, 28, 11] },
    { year: 1991, title: 'The Yugoslav Wars', abroad: true, place: 'Vukovar, Croatia', lon: 19.0, lat: 45.35, article: 'Yugoslav Wars', story: 'Wars in Slovenia, Croatia and Bosnia (1991–95) killed about 130,000 people. The UN tribunal convicted people from all sides, most of them Serbs; the Bosnian Serb forces’ killing of some 8,000 men at Srebrenica was ruled genocide.' },
    { year: 1993, title: 'Sanctions and hyperinflation', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Yugoslav dinar', story: 'Under UN sanctions, prices in the rump Yugoslavia rose by over 300 million per cent in January 1994 alone - one of the worst hyperinflations ever.' },
    { year: 1999, title: 'Kosovo and the NATO bombing', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'NATO bombing of Yugoslavia', story: 'As Yugoslav forces fought the Kosovo Liberation Army and some 800,000 Kosovo Albanians were driven out or fled, NATO bombed Yugoslavia for 78 days; about 500 civilians died in the bombing.', when: [3, 24, 19] },
    { year: 2000, title: 'The Bulldozer Revolution', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Overthrow of Slobodan Milošević', story: 'When Milošević refused to admit losing the election, hundreds of thousands converged on Belgrade; a bulldozer charged the state TV building, the parliament was taken, and he conceded the next day.', when: [10, 5, 13] },
    { year: 2003, title: 'Zoran Đinđić', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Zoran Đinđić', story: 'Prime Minister Zoran Đinđić, who had sent Milošević to the tribunal in The Hague, was shot dead by a sniper linked to organised crime and a former special-forces unit.', when: [3, 12, 11] },
    { year: 2006, title: 'Serbia on its own', place: 'Belgrade', lon: 20.46, lat: 44.81, article: 'Serbia and Montenegro', story: 'Montenegro voted for independence, ending the union of Serbia and Montenegro; Serbia became a separate state again for the first time since 1918.', when: [6, 5, 11] },
    { year: 2008, title: 'Kosovo declares independence', place: 'Pristina', lon: 21.17, lat: 42.66, article: '2008 Kosovo declaration of independence', story: 'Kosovo’s assembly declared independence. Serbia, with Russia, China and five EU states, does not recognise it; about a hundred UN members do.', when: [2, 17, 15] },
    { year: 2011, title: 'Đoković, world number one', abroad: true, place: 'Wimbledon, London', lon: -0.21, lat: 51.43, article: 'Novak Djokovic', story: 'Novak Đoković, who learned tennis in Belgrade during the sanctions years, won Wimbledon and became world number one; he went on to win a record 24 Grand Slam singles titles.', when: [7, 3, 15] },
    { year: 2024, title: 'The Novi Sad canopy collapse', place: 'Novi Sad', lon: 19.83, lat: 45.27, article: '2024 Novi Sad railway station canopy collapse', story: 'The concrete canopy of the newly renovated Novi Sad station fell, killing 16 people; student-led protests against corruption grew into the largest since 2000.', when: [11, 1, 10] },
  ],
  seo: {
    slug: 'history-of-serbia',
    titleTag: 'History of Serbia Timeline: Interactive Map from the Nemanjić Kings to Today',
    description: 'Serbia on an interactive 3D globe: the Nemanjić dynasty, Dušan, Kosovo 1389, the uprisings, independence, the world wars, Yugoslavia, the 1990s and today.',
    about: { name: 'History of Serbia', wikipedia: 'https://en.wikipedia.org/wiki/History_of_Serbia' },
    intro: 'Follow the history of Serbia on a 3D globe: the Christianisation of the Serbs, Stefan Nemanja and the Nemanjić dynasty, Saint Sava and the monasteries, the empire of Stefan Dušan, the Battle of Kosovo in 1389 and the Despotate, Ottoman rule, the First Serbian Uprising of Karađorđe in 1804 and the Second of Miloš Obrenović in 1815, independence at the Congress of Berlin in 1878, the Kingdom of Serbia, the Balkan Wars, World War I - Cer, the retreat through Albania, Kajmakčalan and the Salonika front - Yugoslavia and Tito, the wars and sanctions of the 1990s, the Bulldozer Revolution of 2000 and Serbia today, with its princes, kings, presidents and prime ministers.',
  },
  /**
   * The panel. "Serbia / Yugoslavia" is the Serbian state of the day: the
   * medieval kingdom and empire, nothing under Ottoman rule (1459-1815), the
   * principality and kingdom, Yugoslavia (1918-1992), then Serbia. Sourced
   * points: the principality 37,511 km² (1833), 48,303 km² (1878); the
   * kingdom 87,780 km² (1913); Yugoslavia 247,542 km² (1921), 255,804 km²
   * (1945); FR Yugoslavia 102,173 km²; Serbia 88,499 km² with Kosovo,
   * 77,474 km² without (Wikipedia). Medieval areas are rough estimates.
   */
  territory: {
    unit: 'sq mi',
    note: 'Area of each state at the time. Serbia is counted with Yugoslavia 1918–1992 and, after 2008, without Kosovo (34,100 sq mi with it, as Serbia claims). Medieval figures are rough estimates; modern ones from Wikipedia.',
    years: [1300, 1355, 1371, 1400, 1453, 1459, 1526, 1683, 1800, 1817, 1833, 1878, 1908, 1913, 1918, 1941, 1943, 1945, 1991, 1992, 2006, 2008, 2024],
    powers: [
      { name: 'Serbia / Yugoslavia', values: [35000, 77000, 30000, 20000, 18000, 0, 0, 0, 0, 9300, 14500, 18650, 18650, 33900, 95600, 95600, 19800, 98800, 98800, 39400, 34100, 29900, 29900] },
      { name: 'Byzantine Empire', values: [58000, 25000, 15000, 5000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { name: 'Ottoman Empire / Turkey', values: [2000, 25000, 40000, 190000, 230000, 250000, 1000000, 2000000, 1200000, 1150000, 1100000, 1000000, 980000, 700000, 300000, 302500, 302500, 302500, 302500, 302500, 302500, 302500, 302500] },
      { name: 'Hungary / Habsburg Austria', values: [125000, 135000, 135000, 125000, 125000, 125000, 110000, 130000, 270000, 262000, 262000, 261000, 261000, 261000, 35900, 66000, 66000, 35900, 35900, 35900, 35900, 35900, 35900] },
      { name: 'Bulgaria', values: [38000, 35000, 30000, 0, 0, 0, 0, 0, 0, 0, 0, 24600, 37200, 43200, 39800, 58000, 58000, 42800, 42800, 42800, 42800, 42800, 42800] },
    ],
  },
  /**
   * Population of the Serbian state of the day (censuses: 1834, 1866, 1884,
   * 1900, 1910; Yugoslavia 1921-1991; Serbia without Kosovo from 2002), and
   * of its neighbours (Ottoman Empire, then Turkey; Austria-Hungary, then
   * Hungary; Bulgaria).
   */
  population: {
    unit: 'people',
    note: 'People in each state at the time, from censuses where there are any (Serbia: 1834–1910; Yugoslavia 1921–1991; Serbia without Kosovo from 2002). Ottoman and early figures are estimates.',
    years: [1834, 1866, 1884, 1900, 1910, 1914, 1921, 1931, 1941, 1948, 1961, 1971, 1981, 1991, 1992, 2002, 2011, 2024],
    powers: [
      { name: 'Serbia / Yugoslavia', values: [678000, 1216000, 1902000, 2494000, 2912000, 4500000, 11985000, 13934000, 15900000, 15842000, 18549000, 20523000, 22425000, 23529000, 10400000, 7498000, 7187000, 6600000] },
      { name: 'Ottoman Empire / Turkey', values: [25000000, 26000000, 24000000, 22000000, 21000000, 18500000, 13000000, 15000000, 17800000, 19800000, 28100000, 35600000, 44700000, 56500000, 57300000, 66400000, 74700000, 85400000] },
      { name: 'Hungary / Habsburg Austria', values: [35000000, 35000000, 39000000, 45400000, 51400000, 52000000, 8000000, 8700000, 14700000, 9200000, 10000000, 10300000, 10700000, 10400000, 10400000, 10200000, 9980000, 9600000] },
      { name: 'Bulgaria', values: [0, 0, 2000000, 3744000, 4338000, 4700000, 4847000, 5900000, 6600000, 7029000, 7906000, 8510000, 8892000, 8600000, 8500000, 7929000, 7365000, 6450000] },
    ],
  },
};
