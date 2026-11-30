// Stops on the guided tour that Play runs: turning points in the balance of
// power and technology, plus the stock-market crashes that mattered most.
// Images are Wikimedia Commons files, all public domain or freely licensed;
// the build saves a thumbnail and its credit line for each. `date` is the UTC
// moment shown on the clock - local daytime for most, but Indian independence
// is at its midnight and the Berlin Wall opened at night, so those stops land
// on the dark side.

export const EVENTS = [
  {
    year: 1720, date: '1720-09-01T12:00Z', kind: 'crash', lon: -0.09, lat: 51.51,
    title: 'South Sea Bubble',
    place: 'London',
    story:
      'Shares in the South Sea Company, which had taken over much of Britain’s war debt, rose ' +
      'from about £128 in January 1720 to over £1,000 by June, then collapsed by autumn. Isaac ' +
      'Newton reportedly lost £20,000. Paris’s Mississippi Bubble burst the same year.',
    image: 'William Hogarth, The South Sea Scheme, 1721, NGA 30435.jpg',
  },
  {
    year: 1757, date: '1757-06-23T08:00Z', kind: 'event', lon: 88.25, lat: 23.8,
    title: 'Battle of Plassey',
    place: 'Bengal',
    story:
      'Robert Clive’s East India Company force of about 3,000 beat the Nawab of Bengal’s far ' +
      'larger army, helped by the defection of his commander Mir Jafar. Bengal, among the ' +
      'richest provinces of the Mughal world, fell under Company control: the start of ' +
      'British rule in India.',
    image: 'Robert Clive and Mir Jafar after the Battle of Plassey, 1757 by Francis Hayman.jpg',
  },
  {
    year: 1769, date: '1769-01-05T12:00Z', kind: 'event', lon: -4.25, lat: 55.86,
    title: 'Watt’s steam engine',
    place: 'Glasgow',
    story:
      'James Watt patented the separate condenser, making steam engines several times more ' +
      'efficient. Built with Matthew Boulton, his engines went on to drive mines, mills and ' +
      'factories, and coal-fired power let Britain pull away from every farm-based economy.',
    image: 'SteamEngine Boulton&Watt 1784.png',
  },
  {
    year: 1776, date: '1776-07-04T16:00Z', kind: 'event', lon: -75.15, lat: 39.95,
    title: 'American independence',
    place: 'Philadelphia',
    story:
      'Thirteen British colonies declared independence on 4 July 1776 and won it in 1783. ' +
      'The new republic was a minor power for a century, then the largest economy in the ' +
      'world by the 1870s.',
    image: 'Declaration of Independence (1819), by John Trumbull.jpg',
  },
  {
    year: 1789, date: '1789-07-14T15:00Z', kind: 'event', lon: 2.37, lat: 48.85,
    title: 'French Revolution',
    place: 'Paris',
    story:
      'The storming of the Bastille on 14 July 1789 began a revolution that ended the ' +
      'monarchy. Mass conscription then gave France armies no dynastic state could match, ' +
      'and Napoleon used them to dominate the continent.',
    image: 'Anonymous - Prise de la Bastille.jpg',
  },
  {
    year: 1815, date: '1815-06-18T17:00Z', kind: 'event', lon: 4.41, lat: 50.68,
    title: 'Waterloo',
    place: 'Waterloo',
    story:
      'Wellington and Blücher defeated Napoleon on 18 June 1815. The Congress of Vienna ' +
      'redrew Europe around a balance of power, and Britain came out as the century’s ' +
      'leading power at sea and in industry.',
    image: 'The Battle of Waterloo (by William Sadler II).jpg',
  },
  {
    year: 1841, date: '1841-01-07T04:00Z', kind: 'event', lon: 113.65, lat: 22.8,
    title: 'First Opium War',
    place: 'Pearl River, Canton',
    story:
      'Qing China, still the world’s largest economy, lost to a British force armed with ' +
      'steamships like the Nemesis and modern artillery. The Treaty of Nanking (1842) ' +
      'ceded Hong Kong and opened ports: the start of what China calls its century of ' +
      'humiliation.',
    image: 'Destroying Chinese war junks, by E. Duncan (1843).jpg',
  },
  {
    year: 1868, date: '1868-11-26T03:00Z', kind: 'event', lon: 139.75, lat: 35.68,
    title: 'Meiji Restoration',
    place: 'Tokyo',
    story:
      'Imperial rule replaced the Tokugawa shogunate, and the emperor moved to Edo, renamed ' +
      'Tokyo. Japan launched a crash programme of industry, schooling and a modern army, ' +
      'and defeated Russia in 1905.',
    image: 'MeijiJoukyou.jpg',
  },
  {
    year: 1871, date: '1871-01-18T11:00Z', kind: 'event', lon: 2.12, lat: 48.8,
    title: 'German unification',
    place: 'Versailles',
    story:
      'After defeating France, Wilhelm I of Prussia was proclaimed German Emperor in the ' +
      'Hall of Mirrors. The new empire became continental Europe’s leading industrial and ' +
      'scientific power within a generation.',
    image: 'Anton von Werner - Kaiserproklamation am 18. Januar 1871 (3. Fassung 1885).jpg',
  },
  {
    year: 1873, date: '1873-05-09T10:00Z', kind: 'crash', lon: 16.37, lat: 48.21,
    title: 'Panic of 1873',
    place: 'Vienna',
    story:
      'On 9 May 1873, Black Friday, the Vienna stock exchange crashed weeks after the ' +
      'World’s Fair opened. The panic reached New York in September, when the bank Jay ' +
      'Cooke & Co. failed, and began years of depression on both sides of the Atlantic.',
    image: 'Schwarzer Freitag Wien 1873.jpg',
  },
  {
    year: 1903, date: '1903-12-17T15:35Z', kind: 'event', lon: -75.67, lat: 36.02,
    title: 'First powered flight',
    place: 'Kitty Hawk',
    story:
      'On 17 December 1903 the Wright Flyer made the first controlled, sustained powered ' +
      'flight: 12 seconds and 37 metres. Fifteen years later, aircraft were fighting over ' +
      'the Western Front.',
    image: 'The Wright Brothers; first powered flight HU98267.jpg',
  },
  {
    year: 1914, date: '1914-06-28T09:50Z', kind: 'event', lon: 18.41, lat: 43.86,
    title: 'Sarajevo and the First World War',
    place: 'Sarajevo',
    story:
      'Gavrilo Princip shot Archduke Franz Ferdinand on 28 June 1914. Within six weeks ' +
      'Europe’s great powers were at war, and four empires (German, Austro-Hungarian, ' +
      'Russian and Ottoman) did not survive it.',
    image: 'SARAJEWO Attentat.jpg',
  },
  {
    year: 1917, date: '1917-11-07T10:00Z', kind: 'event', lon: 30.32, lat: 59.94,
    title: 'Russian Revolution',
    place: 'Petrograd',
    story:
      'The tsar fell in March 1917 and the Bolsheviks seized power in November. After a ' +
      'civil war the Russian Empire was rebuilt as the Soviet Union in 1922. The photo ' +
      'shows a Petrograd demonstration in June 1917.',
    image: 'Political demonstration at Petrograd, 18th June 1917 (14264213940).jpg',
  },
  {
    year: 1929, date: '1929-10-29T15:00Z', kind: 'crash', lon: -74.01, lat: 40.71,
    title: 'Wall Street Crash',
    place: 'New York',
    story:
      'Black Thursday and Black Tuesday, 24 and 29 October 1929. The Dow lost about 89% ' +
      'from its 1929 peak to its 1932 low, and the Great Depression that followed helped ' +
      'bring extremists to power across Europe.',
    image: 'Crowd outside nyse.jpg',
  },
  {
    year: 1945, date: '1945-08-05T23:15Z', kind: 'event', lon: 132.45, lat: 34.39,
    title: 'Hiroshima and the end of the Second World War',
    place: 'Hiroshima',
    story:
      'A US atomic bomb destroyed Hiroshima on 6 August 1945; Nagasaki followed three days ' +
      'later and Japan surrendered. The US ended the war with about half the world’s ' +
      'industrial output and, for four years, the only atomic weapons.',
    image: 'Atomic cloud over Hiroshima - NARA 542192 - Edit.jpg',
  },
  {
    year: 1947, date: '1947-08-14T18:30Z', kind: 'event', lon: 77.21, lat: 28.61,
    title: 'Indian independence and partition',
    place: 'New Delhi',
    story:
      'At midnight on 15 August 1947 India became independent and Pakistan was partitioned ' +
      'from it, displacing some 15 million people. The end of the Raj began the dismantling ' +
      'of Europe’s empires; most of Asia and Africa was independent within twenty years.',
    image:
      'Lord Mountbatten, Edwina Mountbatten and Jawaharlal Nehru at the first Independence Day celebrations in New Delhi.jpg',
  },
  {
    year: 1949, date: '1949-10-01T07:00Z', kind: 'event', lon: 116.39, lat: 39.9,
    title: 'People’s Republic of China',
    place: 'Beijing',
    story:
      'Mao Zedong proclaimed the People’s Republic from Tiananmen on 1 October 1949, ending ' +
      'decades of civil war and foreign invasion. China’s share of world output was near its ' +
      'historic low; it would take until the 1980s reforms for it to climb.',
    image: 'Mao Proclaiming New China.JPG',
  },
  {
    year: 1957, date: '1957-10-04T19:28Z', kind: 'event', lon: 63.31, lat: 45.92,
    title: 'Sputnik',
    place: 'Baikonur',
    story:
      'On 4 October 1957 the Soviet Union launched Sputnik 1, the first artificial ' +
      'satellite. The shock in the US produced NASA, DARPA and a surge in science funding, ' +
      'and the space race became the Cold War’s contest of technology.',
    image: 'Sputnik 1 satellite replica.png',
  },
  {
    year: 1969, date: '1969-07-16T13:32Z', kind: 'event', lon: -80.6, lat: 28.57,
    title: 'Apollo 11',
    place: 'Cape Canaveral',
    story:
      'Apollo 11 launched from Kennedy Space Center on 16 July 1969, and on 20 July Neil ' +
      'Armstrong and Buzz Aldrin walked on the Moon, twelve years after Sputnik.',
    image: 'Aldrin Apollo 11.jpg',
  },
  {
    year: 1987, date: '1987-10-19T15:00Z', kind: 'crash', lon: -74.01, lat: 40.71,
    title: 'Black Monday',
    place: 'New York',
    story:
      'On 19 October 1987 the Dow fell 22.6% in a single day, still its largest one-day ' +
      'percentage drop. Computerised trading spread the panic worldwide, but markets were ' +
      'back at their peak within two years.',
    image: 'DJIA na Čierny pondelok 1987.png',
  },
  {
    year: 1989, date: '1989-11-09T22:30Z', kind: 'event', lon: 13.38, lat: 52.52,
    title: 'Fall of the Berlin Wall',
    place: 'Berlin',
    story:
      'The Berlin Wall opened on 9 November 1989. Communist governments across Eastern ' +
      'Europe fell within weeks, and Germany reunified in October 1990.',
    image: 'West and East Germans at the Brandenburg Gate in 1989.jpg',
  },
  {
    year: 1991, date: '1991-12-26T16:32Z', kind: 'event', lon: 37.62, lat: 55.75,
    title: 'End of the Soviet Union',
    place: 'Moscow',
    story:
      'A hard-line coup failed in August 1991, and on 26 December the Soviet Union ' +
      'dissolved into fifteen states. Russia kept the nuclear arsenal and the UN Security ' +
      'Council seat, but its economy shrank sharply through the decade.',
    image: '1991 coup attempt1.jpg',
  },
  {
    year: 2000, date: '2000-03-10T16:00Z', kind: 'crash', lon: -74.01, lat: 40.71,
    title: 'Dot-com crash',
    place: 'New York',
    story:
      'The Nasdaq peaked on 10 March 2000 and lost about 78% by October 2002 as internet ' +
      'stocks collapsed. The fibre and data centres built in the boom carried the next ' +
      'wave of the digital economy.',
    image: 'Dead cat bounce NASDAQ IXIC - dot-com bubble.png',
  },
  {
    year: 2008, date: '2008-09-15T13:30Z', kind: 'crash', lon: -74.01, lat: 40.71,
    title: 'Global financial crisis',
    place: 'New York',
    story:
      'Lehman Brothers filed for bankruptcy on 15 September 2008, the largest in US history. ' +
      'The crisis was the worst since 1929, and while the West stalled, China’s stimulus ' +
      'kept it growing.',
    image: 'Lehman Brothers-NYC-20080915.jpg',
  },
  {
    year: 2010, date: '2010-08-16T04:00Z', kind: 'event', lon: 121.5, lat: 31.24,
    title: 'China becomes the second-largest economy',
    place: 'Shanghai',
    story:
      'In 2010 China passed Japan as the world’s second-largest economy at market exchange ' +
      'rates; on IMF purchasing-power figures it passed the US in 2014. It also became the ' +
      'largest filer of patents and the largest producer of steel and scientific papers.',
    image: 'Shanghai skyline waterfront pudong 5166168 69 70.jpg',
  },
  {
    year: 2020, date: '2020-03-16T14:00Z', kind: 'crash', lon: -74.01, lat: 40.71,
    title: 'COVID-19 crash',
    place: 'New York',
    story:
      'As the pandemic spread, the S&P 500 fell 34% in 23 trading days in February and ' +
      'March 2020, the fastest crash on record. Emergency rate cuts and stimulus brought it ' +
      'back to its peak within five months.',
    image: 'DowJones2020crash.png',
  },
];
