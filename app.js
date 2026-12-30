const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const NODATA='url(#nodata-pattern)';
function esc(t){return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
// type:'wb' datasets are NOT fetched live on page load. The record of record is
// the committed snapshot in data/wb/<id>.json (see data/wb/manifest.json).
// After rendering from that record, the app revalidates against the World Bank
// API in the background (stale-while-revalidate) and updates itself in place
// (+ localStorage) if the API has newer data. Maintainers refresh the
// committed record with scripts/fetch-data.mjs.
// Orange to teal in place of red to green, which many colour-blind people can't tell apart.
const LOW_HIGH=d3.interpolateRgbBasis(['#a63a1c','#ec9152','#f8e3b0','#6cb49b','#0b6660']);
const DATASETS=[
{id:'population',icon:'👥',label:'Population',cat:'People',type:'wb',code:'SP.POP.TOTL',unit:'people',fmt:'compact',log:true,color:d3.interpolateYlOrRd,range:[1960,2024],desc:'Total population — UN estimates via World Bank',source:'World Bank WDI (SP.POP.TOTL) • UN Population Division • CC-BY 4.0'},
{id:'density',icon:'🏙️',label:'Population Density',cat:'People',type:'wb',code:'EN.POP.DNST',unit:'people/km²',fmt:'num1',log:true,color:d3.interpolateReds,range:[1961,2024],desc:'People per sq. km of land area',source:'World Bank WDI (EN.POP.DNST) • FAO + UN'},
{id:'medianAge',icon:'👵',label:'Median Age',cat:'People',type:'curated',map:'medianAge',unit:'years',fmt:'num1',color:d3.interpolatePurples,snapshot:2024,desc:'Median age of the population',source:'UN World Population Prospects 2024 (2024 estimate, via Our World in Data)'},
{id:'birthRate',icon:'👶',label:'Birth Rate',cat:'People',type:'wb',code:'SP.DYN.CBRT.IN',unit:'per 1,000',fmt:'num1',color:d3.interpolatePuBu,range:[1960,2024],desc:'Crude birth rate per 1,000 people',source:'World Bank WDI (SP.DYN.CBRT.IN) • UN / vital registries'},
{id:'lifeExpect',icon:'❤️',label:'Life Expectancy',cat:'People',type:'wb',code:'SP.DYN.LE00.IN',unit:'years',fmt:'num1',color:LOW_HIGH,range:[1960,2024],desc:'Life expectancy at birth, total years',source:'World Bank WDI (SP.DYN.LE00.IN) • UN WPP'},
{id:'gdp',icon:'💰',label:'GDP (Total)',cat:'Economy',type:'wb',code:'NY.GDP.MKTP.CD',unit:'US$',fmt:'money',log:true,color:d3.interpolateYlGn,range:[1960,2024],desc:'GDP, current US$ — size of the whole economy',source:'World Bank WDI (NY.GDP.MKTP.CD) • National accounts / OECD'},
{id:'gdpCap',icon:'🧍',label:'GDP per Capita',cat:'Economy',type:'wb',code:'NY.GDP.PCAP.CD',unit:'US$ / person',fmt:'money',log:true,color:d3.interpolateGreens,range:[1960,2024],desc:'GDP per capita, current US$',source:'World Bank WDI (NY.GDP.PCAP.CD)'},
{id:'gdpGrowth',icon:'🚀',label:'GDP Growth',cat:'Economy',type:'wb',code:'NY.GDP.MKTP.KD.ZG',unit:'% / year',fmt:'pct1',diverging:true,color:LOW_HIGH,range:[1961,2024],desc:'Annual % growth of GDP — booms & recessions',source:'World Bank WDI (NY.GDP.MKTP.KD.ZG)'},
{id:'unemployment',icon:'🧑‍💼',label:'Unemployment',cat:'Economy',type:'wb',code:'SL.UEM.TOTL.ZS',unit:'% labour force',fmt:'pct1',color:d3.interpolateOranges,range:[1991,2024],desc:'Unemployment, % of labour force (ILO modelled)',source:'World Bank WDI (SL.UEM.TOTL.ZS) • ILOSTAT'},
{id:'literacy',icon:'📚',label:'Literacy Rate',cat:'Society',type:'wb',code:'SE.ADT.LITR.ZS',unit:'% adults',fmt:'pct1',color:d3.interpolateBlues,range:[2000,2024],desc:'Adult literacy (15+) — sparse: only survey years exist',source:'UNESCO Institute for Statistics via World Bank (SE.ADT.LITR.ZS)'},
{id:'internet',icon:'🌐',label:'Internet Users',cat:'Society',type:'wb',code:'IT.NET.USER.ZS',unit:'% population',fmt:'pct1',color:d3.interpolatePuBuGn,range:[1990,2024],desc:'Individuals using the Internet — watch 1990→today!',source:'World Bank WDI (IT.NET.USER.ZS) • ITU'},
{id:'urban',icon:'🏙️',label:'Urban Population',cat:'Society',type:'wb',code:'SP.URB.TOTL.IN.ZS',unit:'% urban',fmt:'pct1',color:d3.interpolateYlOrBr,range:[1960,2024],desc:'Share of population living in urban areas',source:'World Bank WDI (SP.URB.TOTL.IN.ZS) • UN Population Division'},
{id:'forest',icon:'🌲',label:'Forest Cover',cat:'Planet',type:'wb',code:'AG.LND.FRST.ZS',unit:'% land',fmt:'pct1',color:d3.interpolateGreens,range:[1990,2024],desc:'Forest area as % of land area',source:'World Bank WDI (AG.LND.FRST.ZS) • FAO Global Forest Resources Assessment'},
{id:'renewable',icon:'🔄',label:'Renewable Energy',cat:'Planet',type:'wb',code:'EG.FEC.RNEW.ZS',unit:'% energy',fmt:'pct1',color:d3.interpolateYlGn,range:[2000,2022],desc:'Renewables share of final energy consumption',source:'World Bank WDI (EG.FEC.RNEW.ZS) • IEA / UN'},
{id:'peak',icon:'🏔️',label:'Highest Peak',cat:'Curiosities',type:'curated',map:'peak',unit:'m',fmt:'int',log:true,color:d3.interpolateYlOrBr,snapshot:2025,desc:'Elevation of the highest point',source:'CIA World Factbook (2025, via factbook.json) • includes overseas territories, e.g. Netherlands = Mount Scenery'},
{id:'lakes',icon:'🏞️',label:'Number of Lakes',cat:'Curiosities',type:'curated',map:'lakes',unit:'lakes',fmt:'int',log:true,color:d3.interpolateBlues,snapshot:2016,desc:'Natural lakes of 10 ha or more (HydroLAKES)',source:'HydroLAKES v1.0 (Messager et al. 2016, CC-BY 4.0) • natural lakes ≥ 10 ha, counted where they drain out'},
{id:'mammals',icon:'🦁',label:'Mammal Species',cat:'Planet',type:'curated',map:'mammals',unit:'species',fmt:'int',log:true,color:d3.interpolateYlGn,snapshot:2026,desc:'Native mammal species, land and sea',source:'Mammal Diversity Database v2.5 (July 2026, CC-BY 4.0) • living wild species, marine mammals included'},
{id:'nuclear',icon:'☢️',label:'Nuclear Reactors',cat:'Curiosities',type:'curated',map:'nuclear',unit:'reactors',fmt:'int',log:true,color:d3.interpolateReds,snapshot:2024,desc:'Operational power reactors at the end of 2024 — 0 for most countries',source:'IAEA PRIS (end of 2024) • Curated'},
{id:'commonwealth',icon:'👑',label:'Commonwealth',cat:'Curiosities',type:'curated',map:'commonwealth',unit:'member?',fmt:'yn',discrete:{0:'#5d6290',1:'#f59e0b'},snapshot:2024,desc:'Member of the Commonwealth of Nations (56)',source:'Commonwealth Secretariat 2024 • 56 members — 16 small island states are too small to show on this map'},
{id:'dino',icon:'🦕',label:'Dinosaur Fossils',cat:'Curiosities',type:'curated',map:'dino',unit:'localities',fmt:'int',log:true,color:d3.interpolateOranges,snapshot:2026,desc:'Fossil collections with non-avian dinosaurs',source:'Paleobiology Database (collections, Dec 2026) • discovery effort biases this!'},
{id:'coastline',icon:'🌊',label:'Coastline Length',cat:'Curiosities',type:'curated',map:'coastline',unit:'km',fmt:'int',log:true,color:d3.interpolatePuBu,snapshot:2025,desc:'Length of coastline',source:'CIA World Factbook (2025, via factbook.json) • coastline paradox applies — treat as comparative'},
{id:'popGrowth',icon:'📈',label:'Population Growth',cat:'People',type:'wb',code:'SP.POP.GROW',unit:'% / year',fmt:'pct1',diverging:true,color:LOW_HIGH,range:[1961,2025],desc:'Annual % population change — growth and shrinkage',source:'World Bank WDI (SP.POP.GROW) • UN Population Division'},
{id:'fertility',icon:'🤰',label:'Fertility Rate',cat:'People',type:'wb',code:'SP.DYN.TFRT.IN',unit:'children / woman',fmt:'num1',color:d3.interpolateYlOrRd,range:[1960,2024],desc:'Children per woman — the demographic transition, live',source:'World Bank WDI (SP.DYN.TFRT.IN) • UN Population Division'},
{id:'co2',icon:'🏭',label:'CO₂ per Capita',cat:'Planet',type:'wb',code:'EN.GHG.CO2.PC.CE.AR5',unit:'t CO₂ / person',fmt:'num1',log:true,color:d3.interpolateYlOrRd,range:[1970,2024],desc:'CO₂ emissions per person, excl. land use',source:'World Bank WDI (EN.GHG.CO2.PC.CE.AR5) • EDGAR / UNFCCC'},
{id:'rainfall',icon:'🌧️',label:'Rainfall',cat:'Planet',type:'wb',code:'AG.LND.PRCP.MM',unit:'mm / year',fmt:'int',log:true,color:d3.interpolateBlues,range:[1961,2022],desc:'Average precipitation depth per year',source:'World Bank WDI (AG.LND.PRCP.MM) • FAO'},
{id:'temperature',icon:'🌡️',label:'Avg Temperature',cat:'Planet',type:'curated',map:'temperature',unit:'°C',fmt:'num1',color:d3.interpolateYlOrRd,snapshot:2020,desc:'Mean annual temperature (1991–2020 normals, approx.)',source:'World Bank Climate Change Knowledge Portal (CRU) • Curated, approximate'},
{id:'birds',icon:'🐦',label:'Bird Species',cat:'Planet',type:'curated',map:'birds',unit:'species',fmt:'int',log:true,color:d3.interpolateYlGnBu,snapshot:2023,desc:'Bird species richness, incl. migrants (rounded)',source:'IUCN Red List / BirdLife • Curated, rounded'},
{id:'amphibians',icon:'🐸',label:'Amphibian Species',cat:'Planet',type:'curated',map:'amphibians',unit:'species',fmt:'int',log:true,color:d3.interpolateGreens,snapshot:2023,desc:'Amphibian species richness (rounded)',source:'IUCN Red List • Curated, rounded'},
{id:'reptiles',icon:'🦎',label:'Reptile Species',cat:'Planet',type:'curated',map:'reptiles',unit:'species',fmt:'int',log:true,color:d3.interpolateOranges,snapshot:2023,desc:'Reptile species richness (rounded)',source:'IUCN Red List • Curated, rounded'},
{id:'volcanoes',icon:'🌋',label:'Active Volcanoes',cat:'Planet',type:'curated',map:'volcanoes',unit:'volcanoes',fmt:'int',log:true,color:d3.interpolateReds,snapshot:2024,desc:'Holocene (active) volcanoes by country',source:'Smithsonian Institution GVP • Curated counts'},
{id:'coffee',icon:'☕',label:'Coffee Drinking',cat:'Society',type:'curated',map:'coffee',unit:'kg / person / yr',fmt:'num1',color:d3.interpolateYlOrBr,snapshot:2023,desc:'Coffee consumption per person (approx.)',source:'International Coffee Organization • Curated, rounded, approx.'},
{id:'tea',icon:'🍵',label:'Tea Drinking',cat:'Society',type:'curated',map:'tea',unit:'kg / person / yr',fmt:'num1',color:d3.interpolateGreens,snapshot:2022,desc:'Tea consumption per person (approx.)',source:'FAOSTAT / industry reports • Curated, rounded, approx.'},
{id:'beer',icon:'🍺',label:'Beer Drinking',cat:'Society',type:'curated',map:'beer',unit:'L / person / yr',fmt:'int',color:d3.interpolateOranges,snapshot:2023,desc:'Beer consumption per person (approx.)',source:'Kirin Beer University Report (2023 data) • Curated, rounded, approx.'},
{id:'wine',icon:'🍷',label:'Wine Drinking',cat:'Society',type:'curated',map:'wine',unit:'L / person / yr',fmt:'num1',color:d3.interpolateRdPu,snapshot:2023,desc:'Wine consumption per person (approx.)',source:'OIV State of the Vine and Wine (2023 data) • Curated, rounded, approx.'},
{id:'languages',icon:'🗣️',label:'Languages Spoken',cat:'Society',type:'curated',map:'languages',unit:'living languages',fmt:'int',log:true,color:d3.interpolateBuGn,snapshot:2024,desc:'Living languages counted in each country (rounded)',source:'Ethnologue, 27th ed. (2024) • Curated, rounded'},
{id:'timezones',icon:'⏰',label:'Time Zones',cat:'Curiosities',type:'curated',map:'timezones',unit:'zones',fmt:'int',log:true,color:d3.interpolatePlasma,snapshot:2024,desc:'Civil time zones incl. overseas territories',source:'IANA time zone database • Curated'},
{id:'driving',icon:'🚗',label:'Driving Side',cat:'Curiosities',type:'curated',map:'driving',unit:'side',fmt:'drive',discrete:{0:'#9db8d6',1:'#e8590c'},snapshot:2024,desc:'Which side of the road each country drives on',source:'WorldStandards • Curated'},
{id:'landlocked',icon:'🔒',label:'Landlocked',cat:'Curiosities',type:'curated',map:'landlocked',unit:'status',fmt:'lock',discrete:{0:'#7fb3d5',1:'#f59e0b',2:'#c2255c'},snapshot:2024,desc:'44 landlocked nations plus Kosovo — 2 doubly landlocked',source:'UN-OHRLLS, CIA World Factbook (Kosovo) • Curated (doubly: Liechtenstein, Uzbekistan)'},
{id:'earthquakes',icon:'💥',label:'Major Earthquakes',cat:'Planet',type:'points',unit:'M6.0+ events',fmt:'int',range:[2000,2025],desc:'M6.0+ earthquakes as dots — size = magnitude, colour = depth. Drag time.',source:'USGS Earthquake Catalog (ANSS ComCat) • Saved snapshot + live refresh',
 points:{store:'quakes',file:'data/earthquakes.json',live:'usgs'},
 ptSize:e=>Math.min(12,1.4+Math.pow(2,e.m-6)*1.2),
 ptColor:e=>quakeColor(e.d==null?300:Math.min(600,Math.max(0,e.d))),
 ptLegendCSS:()=>`linear-gradient(90deg,${d3.range(0,1.01,.1).map(t=>quakeColor(600-600*t)).join(',')})`,
 ptLegendLabels:()=>['Deep (600 km)','Shallow (0 km)'],
 ptVal:e=>e.m,ptValFmt:v=>'M'+v.toFixed(1),ptPlace:e=>esc(e.p),ptYear:e=>new Date(e.t).getUTCFullYear(),
 ptRow:e=>[`<b>${esc(e.p)}</b>`,`<b>M${e.m.toFixed(1)}</b> · ${e.d!=null?Math.round(e.d)+' km':'—'}`,quakeDate(e.t)],
 ptHead:()=>['Place','Magnitude · Depth','Date'],ptTopT:()=>'💥 Largest',ptBotT:()=>'🕳️ Deepest',
 ptVal2:e=>e.d??-1,ptVal2Fmt:v=>Math.round(v)+' km',ptSortBottomDesc:true,
 ptPanelBig:e=>`M${e.m.toFixed(1)} — ${esc(e.p)} (${quakeDate(e.t)})`,
 ptCount:'M6+ events',ptBig:'Largest quake',
 ptTip:e=>`<b>M${e.m.toFixed(1)}</b> — ${esc(e.p)}<br><small>${quakeDate(e.t)} • ${e.d!=null?Math.round(e.d)+' km deep':'depth n/a'}</small>`},
{id:'eruptions',icon:'🌋',label:'Iconic Eruptions',cat:'Planet',type:'points',unit:'eruptions',fmt:'int',range:[1815,2024],desc:'Iconic volcanic eruptions since 1815 — size and colour = VEI. Drag time.',source:'Smithsonian Institution GVP (VEI) • Curated list',
 points:{store:'eruptions',key:'eruptions'},
 ptSize:e=>1.5+e.v*1.6,ptColor:e=>veiColor(e.v),
 ptLegendCSS:()=>`linear-gradient(90deg,${d3.range(3,7.01,1).map(veiColor).join(',')})`,
 ptLegendLabels:()=>['VEI 3','VEI 7'],
 ptVal:e=>e.v,ptValFmt:v=>'VEI '+v,ptPlace:e=>`${e.n} (${placeName(e.c)})`,ptYear:e=>e.y,
 ptRow:e=>[`<b>${e.n}</b> <small>${placeName(e.c)}</small>`,`<b>VEI ${e.v}</b>`,e.y],
 ptHead:()=>['Volcano','VEI','Year'],ptTopT:()=>'🌋 Largest VEI',ptBotT:()=>'🌋 Smallest VEI',
 ptPanelBig:e=>`VEI ${e.v} — ${e.n} (${e.y})`,
 ptCount:'eruptions',ptBig:'Largest eruption',
 ptTip:e=>`<b>${e.n}</b> — VEI ${e.v}<br><small>${e.y} • ${placeName(e.c)}</small>`},
{id:'cities',icon:'🏙️',label:'Megacities',cat:'People',type:'points',unit:'million people',fmt:'num1',range:[2024,2024],desc:'The world’s largest metro areas — dot size = population.',source:'UN World Urbanization Prospects • Curated snapshot',
 points:{store:'cities',key:'cities'},
 ptSize:e=>2+Math.sqrt(e.v)*1.1,ptColor:()=>'#ffd08a',
 ptLegendCSS:()=> '#ffd08a',ptLegendLabels:()=>['● size = metro population',''],
 ptVal:e=>e.v,ptValFmt:v=>'≈'+v+'M',ptPlace:e=>`${e.n}, ${placeName(e.c)}`,ptYear:e=>e.y,
 ptRow:e=>[`<b>${e.n}</b> <small>${e.c}</small>`,`<b>≈${e.v}M</b>`,placeName(e.c)],
 ptHead:()=>['City','Population','Country'],ptTopT:()=>'🏙️ Largest',ptBotT:()=>'🏙️ Smallest',
 ptPanelBig:e=>`≈${e.v}M — ${e.n}`,
 ptCount:'megacities',ptBig:'Largest city',
 ptTip:e=>`<b>${e.n}</b> — ≈${e.v}M people<br><small>${placeName(e.c)} • metro area</small>`},
{id:'airports',icon:'✈️',label:'Busiest Airports',cat:'Economy',type:'points',unit:'M passengers / yr',fmt:'num1',range:[2023,2023],desc:'World\u2019s busiest airports by 2023 passengers — dot size = traffic.',source:'Airports Council International 2023 • Curated snapshot',
 points:{store:'airports',key:'airports'},
 ptSize:e=>2+e.v*.06,ptColor:()=>'#ff9a6a',
 ptLegendCSS:()=> '#ff9a6a',ptLegendLabels:()=>['● size = passengers',''],
 ptVal:e=>e.v,ptValFmt:v=>v+'M',ptPlace:e=>`${e.n} (${placeName(e.c)})`,ptYear:e=>e.y,
 ptRow:e=>[`<b>${e.n}</b> <small>${e.c}</small>`,`<b>${e.v}M</b>`,placeName(e.c)],
 ptHead:()=>['Airport','Passengers','Country'],ptTopT:()=>'✈️ Busiest',ptBotT:()=>'✈️ Quietest',
 ptPanelBig:e=>`${e.v}M — ${e.n}`,
 ptCount:'airports',ptBig:'Busiest airport',
 ptTip:e=>`<b>${e.n}</b> — ${e.v}M passengers (2023)<br><small>${placeName(e.c)}</small>`},
{id:'meteorites',icon:'☄️',label:'Famous Meteorites',cat:'Curiosities',type:'points',unit:'falls & finds',fmt:'int',range:[1492,2013],desc:'Famous meteorite falls and finds — dot size = mass (log). Drag time.',source:'Meteoritical Society database • Curated list',
 points:{store:'meteorites',key:'meteorites'},
 ptSize:e=>e.v==null?2:2+Math.log10(e.v+1)*1.6,ptColor:()=>'#d3d7f5',
 ptLegendCSS:()=> '#d3d7f5',ptLegendLabels:()=>['● size = mass (log)',''],
 ptVal:e=>e.v??-1,ptValFmt:v=>v<0?'unknown':v>=1000?(v/1000).toFixed(1)+' t':Math.round(v)+' kg',ptPlace:e=>`${e.n} (${placeName(e.c)})`,ptYear:e=>e.y,
 ptRow:e=>[`<b>${e.n}</b> <small>${placeName(e.c)}</small>`,`<b>${e.v==null?'—':e.v>=1000?(e.v/1000).toFixed(1)+' t':Math.round(e.v)+' kg'}</b>`,e.y],
 ptHead:()=>['Name','Mass','Year'],ptTopT:()=>'☄️ Heaviest',ptBotT:()=>'☄️ Lightest',
 ptPanelBig:e=>`${e.n} (${e.y})`,
 ptCount:'meteorites',ptBig:'Heaviest',
 ptTip:e=>`<b>${e.n}</b> — ${e.v==null?'mass unknown':e.v>=1000?(e.v/1000).toFixed(1)+' tonnes':Math.round(e.v)+' kg'}<br><small>${e.y} • ${placeName(e.c)}</small>`},
{id:'electricity',icon:'💡',label:'Electricity Access',cat:'Society',type:'wb',code:'EG.ELC.ACCS.ZS',unit:'% population',fmt:'pct1',color:d3.interpolateBlues,range:[1990,2025],desc:'Population with access to electricity — watch the lights come on',source:'World Bank WDI (EG.ELC.ACCS.ZS) • SE4ALL'},
{id:'mobiles',icon:'📱',label:'Mobile Subscriptions',cat:'Society',type:'wb',code:'IT.CEL.SETS.P2',unit:'per 100 people',fmt:'int',log:true,color:d3.interpolateGnBu,range:[1990,2025],desc:'Mobile subscriptions per 100 people (>100 = multiple SIMs)',source:'World Bank WDI (IT.CEL.SETS.P2) • ITU'},
{id:'childMort',icon:'👶',label:'Child Mortality',cat:'People',type:'wb',code:'SH.DYN.MORT',unit:'per 1,000 births',fmt:'num1',log:true,color:d3.interpolateOrRd,range:[1960,2023],desc:'Under-5 deaths per 1,000 live births — the great decline',source:'World Bank WDI (SH.DYN.MORT) • UN IGME'},
{id:'elderly',icon:'🧓',label:'Elderly Share',cat:'People',type:'wb',code:'SP.POP.65UP.TO.ZS',unit:'% aged 65+',fmt:'pct1',color:d3.interpolatePuRd,range:[1960,2025],desc:'Share of population aged 65 and above',source:'World Bank WDI (SP.POP.65UP.TO.ZS) • UN Population Division'},
{id:'undernourish',icon:'🍽️',label:'Undernourishment',cat:'People',type:'wb',code:'SN.ITK.DEFC.ZS',unit:'% population',fmt:'pct1',color:d3.interpolateYlOrRd,range:[2000,2022],desc:'Prevalence of undernourishment — FAO modelled estimates',source:'World Bank WDI (SN.ITK.DEFC.ZS) • FAO'},
{id:'gini',icon:'⚖️',label:'Income Inequality',cat:'Economy',type:'wb',code:'SI.POV.GINI',unit:'Gini index',fmt:'num1',color:d3.interpolateYlOrRd,range:[1980,2023],desc:'Gini index — 0 = perfect equality, 100 = total concentration',source:'World Bank WDI (SI.POV.GINI) • PovcalNet'},
{id:'military',icon:'🛡️',label:'Military Spending',cat:'Economy',type:'wb',code:'MS.MIL.XPND.GD.ZS',unit:'% of GDP',fmt:'pct1',color:d3.interpolateReds,range:[1960,2024],desc:'Military expenditure as % of GDP (SIPRI)',source:'World Bank WDI (MS.MIL.XPND.GD.ZS) • SIPRI'},
{id:'tourism',icon:'🧳',label:'Tourist Arrivals',cat:'Economy',type:'wb',code:'ST.INT.ARVL',unit:'visitors / yr',fmt:'compact',log:true,color:d3.interpolateGnBu,range:[1995,2023],desc:'International tourist arrivals per year',source:'World Bank WDI (ST.INT.ARVL) • UN Tourism'},
{id:'protected',icon:'🏞️',label:'Protected Areas',cat:'Planet',type:'wb',code:'ER.LND.PTLD.ZS',unit:'% land',fmt:'pct1',color:d3.interpolateYlGn,range:[1990,2023],desc:'Terrestrial protected areas as % of land',source:'World Bank WDI (ER.LND.PTLD.ZS) • UNEP-WCMC'},
{id:'eduSpend',icon:'🎓',label:'Education Spending',cat:'Economy',type:'wb',code:'SE.XPD.TOTL.GD.ZS',unit:'% of GDP',fmt:'pct1',color:d3.interpolateBlues,range:[1970,2023],desc:'Government education spending as % of GDP',source:'World Bank WDI (SE.XPD.TOTL.GD.ZS) • UNESCO UIS'},
{id:'rdSpend',icon:'🔬',label:'R&D Spending',cat:'Economy',type:'wb',code:'GB.XPD.RSDV.GD.ZS',unit:'% of GDP',fmt:'pct1',color:d3.interpolatePurples,range:[1996,2022],desc:'Research & development spending as % of GDP',source:'World Bank WDI (GB.XPD.RSDV.GD.ZS) • UNESCO UIS'},
{id:'nobel',icon:'🏅',label:'Nobel Laureates',cat:'Society',type:'curated',map:'nobel',unit:'laureates',fmt:'int',log:true,color:d3.interpolateOranges,snapshot:2026,desc:'Nobel laureates by country of birth, in today’s borders (1901–2026)',source:'Nobel Prize API, nobelprize.org • Counted by country of birth; organisations left out'},
{id:'olympics',icon:'🥇',label:'Olympic Medals',cat:'Society',type:'curated',map:'olympics',unit:'medals',fmt:'int',log:true,color:d3.interpolateYlOrBr,snapshot:2024,desc:'All-time Olympic medals by current nation (approx.)',source:'Olympedia • Curated, rounded, approx.'},
{id:'olympicsPC',icon:'🥇',label:'Olympics per Million',cat:'Society',type:'curated',map:'olympicsPC',unit:'medals / M people',fmt:'num1',log:true,color:d3.interpolateYlOrBr,snapshot:2024,desc:'All-time Olympic medals per million people — small nations shine',source:'Olympedia + UN population • Curated, computed'},
{id:'unesco',icon:'🏛️',label:'Heritage Sites',cat:'Curiosities',type:'curated',map:'unesco',unit:'sites',fmt:'int',log:true,color:d3.interpolateGreens,snapshot:2024,desc:'UNESCO World Heritage Sites by country (approx.)',source:'UNESCO World Heritage Centre • Curated, rounded, approx.'},
{id:'democracy',icon:'🗳️',label:'Democracy Status',cat:'Curiosities',type:'curated',map:'democracy',unit:'status',fmt:'demo',discrete:{0:'#2a9d8f',1:'#e9c46a',2:'#e76f51'},snapshot:2024,desc:'Free, Partly Free or Not Free in 2024',source:'Freedom House, Freedom in the World 2025 (ratings for 2024) • Curated'},
{id:'legal',icon:'⚖️',label:'Legal System',cat:'Curiosities',type:'curated',map:'legal',unit:'system',fmt:'legal',discrete:{0:'#7fb3d5',1:'#2a9d8f',2:'#e9c46a',3:'#c2255c'},snapshot:2024,desc:'Civil, common, mixed or religious legal tradition',source:'JuriGlobe (Univ. of Ottawa) • Curated, approx.'},
{id:'plugs',icon:'🔌',label:'Plug Types',cat:'Curiosities',type:'curated',map:'plugs',unit:'plug type',fmt:'plug',discrete:{0:'#e8590c',1:'#2a9d8f',2:'#3a86ff',3:'#8338ec',4:'#ff006e',5:'#6c757d'},snapshot:2024,desc:'Which mains plug each country uses (primary type)',source:'WorldStandards • Curated, approx.'},
{id:'metric',icon:'📏',label:'Metric System',cat:'Curiosities',type:'curated',map:'metric',unit:'system',fmt:'metric',discrete:{0:'#e8590c',1:'#2a9d8f'},snapshot:2024,desc:'Only 3 countries have not adopted metric',source:'WorldStandards • Curated'},
{id:'eu',face:'DEU',icon:'🇪🇺',label:'EU Members',cat:'Curiosities',type:'curated',map:'eu',unit:'member?',fmt:'bloc',discrete:{0:'#5d6290',1:'#8fb3ff'},snapshot:2024,desc:'27 European Union member states',source:'European Union • Curated'},
{id:'nato',face:'DEU',icon:'🛡️',label:'NATO Members',cat:'Curiosities',type:'curated',map:'nato',unit:'member?',fmt:'bloc',discrete:{0:'#5d6290',1:'#8fb3ff'},snapshot:2024,desc:'32 NATO allies',source:'NATO • Curated'},
{id:'brics',icon:'🧱',label:'BRICS',cat:'Curiosities',type:'curated',map:'brics',unit:'member?',fmt:'bloc',discrete:{0:'#5d6290',1:'#8fb3ff',2:'#f5b54a'},snapshot:2025,desc:'10 full members + partner countries (approx.)',source:'BRICS summits • Curated, approx.'},
{id:'opec',icon:'🛢️',label:'OPEC Members',cat:'Curiosities',type:'curated',map:'opec',unit:'member?',fmt:'bloc',discrete:{0:'#5d6290',1:'#8fb3ff'},snapshot:2024,desc:'12 OPEC oil exporters',source:'OPEC • Curated'},
{id:'g20',icon:'🤝',label:'G20 Members',cat:'Curiosities',type:'curated',map:'g20',unit:'member?',fmt:'bloc',discrete:{0:'#5d6290',1:'#8fb3ff'},snapshot:2024,desc:'19 states + EU + African Union',source:'G20 • Curated'},
{id:'langfam',icon:'💬',label:'Language Families',cat:'Curiosities',type:'curated',map:'langfam',unit:'family',fmt:'langfam',discrete:{0:'#4e79a7',1:'#f28e2b',2:'#e15759',3:'#76b7b2',4:'#59a14f',5:'#edc949',6:'#af7aa1',7:'#ff9da7',8:'#9c755f',9:'#bab0ac',10:'#e377c2',11:'#7f7f7f',12:'#bcbd22',13:'#17becf',14:'#8c564b',15:'#9467bd'},snapshot:2024,desc:'Dominant language family of each country',source:'Ethnologue • Curated, approx.'},
{id:'gov',icon:'🏛️',label:'Government Type',cat:'Curiosities',type:'curated',map:'gov',unit:'system',fmt:'gov',discrete:{0:'#7fb3d5',1:'#f59e0b',2:'#c2255c',3:'#6d28d9'},snapshot:2024,desc:'Republic, monarchy, one-party or theocracy',source:'CIA World Factbook field • Curated, approx.'},
{id:'coffeeProd',icon:'🌱',label:'Coffee Growing',cat:'Economy',type:'curated',map:'coffeeProd',unit:'tonnes / yr',fmt:'compact',log:true,color:d3.interpolateYlGn,snapshot:2023,desc:'Coffee production in tonnes (approx.) — pairs with Coffee Drinking',source:'FAOSTAT • Curated, rounded, approx.'},
{id:'choco',icon:'🍫',label:'Chocolate Eating',cat:'Society',type:'curated',map:'choco',unit:'kg / person / yr',fmt:'num1',color:d3.interpolateRdPu,snapshot:2023,desc:'Chocolate consumption per person (approx.)',source:'Industry reports • Curated, rounded, approx.'},
{id:'ageDep',icon:'👨‍👩‍👧',label:'Age Dependency',cat:'People',type:'wb',code:'SP.POP.DPND',unit:'dependents / 100 workers',fmt:'num1',color:d3.interpolatePuBu,range:[1960,2025],desc:'Child + elderly dependents per 100 working-age people',source:'World Bank WDI (SP.POP.DPND) • UN Population Division'},
{id:'broadband',icon:'🌐',label:'Broadband',cat:'Society',type:'wb',code:'IT.NET.BBND.P2',unit:'per 100 people',fmt:'num1',color:d3.interpolateGnBu,range:[2000,2025],desc:'Fixed broadband subscriptions per 100 people',source:'World Bank WDI (IT.NET.BBND.P2) • ITU'},
{id:'foodProd',icon:'🌾',label:'Food Production',cat:'Economy',type:'wb',code:'AG.PRD.FOOD.XD',unit:'index 2014–16 = 100',fmt:'num1',color:d3.interpolateYlGn,range:[1961,2023],desc:'Food production index (2014–2016 = 100)',source:'World Bank WDI (AG.PRD.FOOD.XD) • FAO'},
{id:'trade',icon:'🚢',label:'Trade Openness',cat:'Economy',type:'wb',code:'NE.TRD.GNFS.ZS',unit:'% of GDP',fmt:'pct1',color:d3.interpolateBlues,range:[1960,2023],desc:'Trade (exports + imports) as % of GDP',source:'World Bank WDI (NE.TRD.GNFS.ZS) • National accounts'},
{id:'maternal',icon:'🤱',label:'Maternal Mortality',cat:'People',type:'wb',code:'SH.STA.MMRT',unit:'per 100,000 births',fmt:'int',log:true,color:d3.interpolateReds,range:[2000,2023],desc:'Maternal deaths per 100,000 live births — the great decline',source:'World Bank WDI (SH.STA.MMRT) • WHO / UNICEF'},
{id:'femaleLabor',icon:'👩‍💼',label:'Women Working',cat:'Society',type:'wb',code:'SL.TLF.CACT.FE.ZS',unit:'% women 15+',fmt:'pct1',color:d3.interpolateBuGn,range:[1990,2025],desc:'Labour force participation of women 15+ (ILO modelled)',source:'World Bank WDI (SL.TLF.CACT.FE.ZS) • ILOSTAT'},
];
// India view — states and union territories. Each record is a committed file,
// data/india/<rec>.json, computed from official publications by
// scripts/build-india.py. There is no live API for these, so there is no
// background refresh. Ids start with "in-" so they never collide with world ids.
// NFHS has two survey rounds, stored under their first year: the slider steps between them.
const NFHS={step:4,rounds:{2019:'2019-21',2023:'2023-24'}};
const INDIA_DATASETS=[
{id:'in-population',rec:'population',icon:'👥',label:'Population',cat:'People',type:'in',unit:'people',fmt:'lakh',log:true,color:d3.interpolateYlOrRd,desc:'People counted in Census 2011, the latest full count',source:'Census of India 2011, Primary Census Abstract (Office of the Registrar General)'},
{id:'in-sexRatio',rec:'sexRatio',icon:'🚻',label:'Sex Ratio',cat:'People',type:'in',unit:'females per 1,000 males',fmt:'int',color:d3.interpolatePuRd,desc:'Females per 1,000 males, Census 2011',source:'Census of India 2011, Primary Census Abstract (Office of the Registrar General)'},
{id:'in-imr',rec:'imr',icon:'👶',label:'Infant Mortality',cat:'Health',type:'in',unit:'per 1,000 live births',fmt:'int',color:d3.interpolateOrRd,desc:'Infant deaths per 1,000 live births, 2014–2024 — drag time',source:'Sample Registration System bulletins 2014–2024, Table 1 (Office of the Registrar General)'},
{id:'in-birthRate',rec:'birthRate',icon:'🍼',label:'Birth Rate',cat:'People',type:'in',unit:'births per 1,000 people',fmt:'num1',color:d3.interpolateYlGnBu,desc:'Live births per 1,000 people in a year, 2014–2024 — drag time',source:'Sample Registration System bulletins 2014–2024, Table 1 (Office of the Registrar General)'},
{id:'in-deathRate',rec:'deathRate',icon:'🕯️',label:'Death Rate',cat:'People',type:'in',unit:'deaths per 1,000 people',fmt:'num1',color:d3.interpolatePurples,desc:'Deaths per 1,000 people in a year, 2014–2024 — partly higher where people are older — drag time',source:'Sample Registration System bulletins 2014–2024, Table 1 (Office of the Registrar General)'},
{id:'in-naturalGrowth',rec:'naturalGrowth',icon:'🌱',label:'Natural Growth',cat:'People',type:'in',unit:'per 1,000 people',fmt:'num1',color:d3.interpolateYlGn,desc:'Births minus deaths per 1,000 people — growth before migration, 2014–2024 — drag time',source:'Sample Registration System bulletins 2014–2024, Table 1 (Office of the Registrar General)'},
{id:'in-incomePC',rec:'incomePC',icon:'💰',label:'Income per Person',cat:'Economy',type:'in',fy:true,unit:'₹ / person',fmt:'inr',log:true,color:d3.interpolateGreens,desc:'Per capita Net State Domestic Product at current prices, 2011-12 to 2024-25',source:'Economic Survey 2025-26, Statistical Appendix Table 1.11A • state Directorates of Economics & Statistics'},
{id:'in-unemployment',rec:'unemployment',icon:'🧑‍💼',label:'Unemployment',cat:'Economy',type:'in',fy:true,unit:'% of labour force',fmt:'pct1',color:d3.interpolateOranges,desc:'Unemployed as a share of people working or looking for work, age 15+, 2017-18 to 2023-24 — drag time',source:'Periodic Labour Force Survey, Annual Reports 2017-18 to 2023-24 (NSO, Ministry of Statistics and Programme Implementation)'},
{id:'in-lfpr',rec:'lfpr',icon:'👷',label:'Labour Force Participation',cat:'Economy',type:'in',fy:true,unit:'% aged 15+',fmt:'pct1',color:d3.interpolateBlues,desc:'People aged 15+ working or looking for work, 2017-18 to 2023-24 — drag time',source:'Periodic Labour Force Survey, Annual Reports 2017-18 to 2023-24 (NSO, Ministry of Statistics and Programme Implementation)'},
{id:'in-womenLfpr',rec:'womenLfpr',icon:'👩‍🌾',label:'Women in the Workforce',cat:'Economy',type:'in',fy:true,unit:'% of women aged 15+',fmt:'pct1',color:d3.interpolateBuGn,desc:'Women aged 15+ working or looking for work, 2017-18 to 2023-24 — drag time',source:'Periodic Labour Force Survey, Annual Reports 2017-18 to 2023-24 (NSO, Ministry of Statistics and Programme Implementation)'},
{id:'in-mpceRural',rec:'mpceRural',icon:'🛒',label:'Household Spending (Rural)',cat:'Economy',type:'in',fy:true,unit:'₹ / person / month',fmt:'inr',color:d3.interpolateYlGn,desc:'Average monthly spending per person in rural households, 2022-23 and 2023-24',source:'Household Consumption Expenditure Survey, Fact Sheets 2022-23 and 2023-24 (NSO, Ministry of Statistics and Programme Implementation)'},
{id:'in-mpceUrban',rec:'mpceUrban',icon:'🛍️',label:'Household Spending (Urban)',cat:'Economy',type:'in',fy:true,unit:'₹ / person / month',fmt:'inr',color:d3.interpolatePuBuGn,desc:'Average monthly spending per person in urban households, 2022-23 and 2023-24',source:'Household Consumption Expenditure Survey, Fact Sheets 2022-23 and 2023-24 (NSO, Ministry of Statistics and Programme Implementation)'},
{id:'in-mpi',rec:'mpi',icon:'🏚️',label:'Multidimensional Poverty',cat:'Economy',type:'in',step:4,rounds:{2015:'2015-16',2019:'2019-21'},unit:'% of people',fmt:'pctfine',color:d3.interpolateReds,desc:'People deprived across health, schooling and living standards — NITI Aayog, 2015-16 and 2019-21',source:'National Multidimensional Poverty Index: A Progress Review 2023 (NITI Aayog), from NFHS-4 and NFHS-5'},
{id:'in-literacy',rec:'literacy',icon:'📚',label:'Literacy Rate',cat:'Society',type:'in',unit:'% aged 7+',fmt:'pct1',color:d3.interpolateBlues,desc:'Literates as a share of people aged 7 and over, Census 2011',source:'Census of India 2011, Primary Census Abstract (Office of the Registrar General)'},
{id:'in-urban',rec:'urban',icon:'🏙️',label:'Urban Population',cat:'Society',type:'in',unit:'% urban',fmt:'pct1',color:d3.interpolateYlOrBr,desc:'Share of people living in towns, Census 2011',source:'Census of India 2011, Primary Census Abstract (Office of the Registrar General)'},
{id:'in-hindu',rec:'hindu',icon:'🕉️',label:'Hindus',cat:'People',type:'in',unit:'% of population',fmt:'pctfine',color:d3.interpolatePuBu,desc:'Share of people who gave their religion as Hindu, Census 2011',source:'Census of India 2011, Table C-01: Population by religious community (Office of the Registrar General)'},
{id:'in-muslim',rec:'muslim',icon:'☪️',label:'Muslims',cat:'People',type:'in',unit:'% of population',fmt:'pctfine',color:d3.interpolateBuPu,desc:'Share of people who gave their religion as Muslim, Census 2011',source:'Census of India 2011, Table C-01: Population by religious community (Office of the Registrar General)'},
{id:'in-christian',rec:'christian',icon:'✝️',label:'Christians',cat:'People',type:'in',unit:'% of population',fmt:'pctfine',log:true,color:d3.interpolateGnBu,desc:'Share of people who gave their religion as Christian, Census 2011',source:'Census of India 2011, Table C-01: Population by religious community (Office of the Registrar General)'},
{id:'in-sikh',rec:'sikh',icon:'🪯',label:'Sikhs',cat:'People',type:'in',unit:'% of population',fmt:'pctfine',log:true,color:d3.interpolateYlGnBu,desc:'Share of people who gave their religion as Sikh, Census 2011',source:'Census of India 2011, Table C-01: Population by religious community (Office of the Registrar General)'},
{id:'in-buddhist',rec:'buddhist',icon:'☸️',label:'Buddhists',cat:'People',type:'in',unit:'% of population',fmt:'pctfine',log:true,color:d3.interpolateRdPu,desc:'Share of people who gave their religion as Buddhist, Census 2011',source:'Census of India 2011, Table C-01: Population by religious community (Office of the Registrar General)'},
{id:'in-hindi',rec:'hindi',icon:'🗣️',label:'Hindi Mother Tongue',cat:'Society',type:'in',unit:'% of population',fmt:'pctfine',color:d3.interpolateOranges,desc:'People whose mother tongue the Census groups under Hindi (incl. Bhojpuri, Rajasthani…), 2011',source:'Census of India 2011, Table C-16: Population by mother tongue (Office of the Registrar General)'},
{id:'in-tfr',rec:'tfr',icon:'👪',label:'Fertility Rate',cat:'People',type:'in',...NFHS,unit:'children per woman',fmt:'num1',color:d3.interpolatePuBu,desc:'Children a woman would have at current rates — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-stunting',rec:'stunting',icon:'📏',label:'Child Stunting',cat:'Health',type:'in',...NFHS,unit:'% of children under 5',fmt:'pct1',color:d3.interpolateRdPu,desc:'Children under 5 too short for their age — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-instBirths',rec:'instBirths',icon:'🏥',label:'Births in a Facility',cat:'Health',type:'in',...NFHS,unit:'% of births',fmt:'pct1',color:d3.interpolateBuGn,desc:'Births that took place in a hospital or health centre — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-vaccination',rec:'vaccination',icon:'💉',label:'Child Vaccination',cat:'Health',type:'in',...NFHS,unit:'% of children aged 12–23 months',fmt:'pct1',color:d3.interpolateGnBu,desc:'Children aged 12–23 months with all basic vaccines — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-womenOverweight',rec:'womenOverweight',icon:'⚖️',label:'Overweight Women',cat:'Health',type:'in',...NFHS,unit:'% of women aged 15–49',fmt:'pct1',color:d3.interpolateOranges,desc:'Women aged 15–49 who are overweight or obese (BMI 25+) — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-womenInternet',rec:'womenInternet',icon:'📱',label:'Women Online',cat:'Society',type:'in',...NFHS,unit:'% of women aged 15–49',fmt:'pct1',color:d3.interpolatePurples,desc:'Women aged 15–49 who have ever used the internet — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-childMarriage',rec:'childMarriage',icon:'💍',label:'Child Marriage',cat:'People',type:'in',...NFHS,unit:'% of women aged 20–24',fmt:'pct1',color:d3.interpolateReds,desc:'Women aged 20–24 who were married before 18 — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-contraception',rec:'contraception',icon:'💊',label:'Family Planning',cat:'People',type:'in',...NFHS,unit:'% of married women aged 15–49',fmt:'pct1',color:d3.interpolateBlues,desc:'Married women using any family planning method — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-unmetNeed',rec:'unmetNeed',icon:'📋',label:'Unmet Need for Family Planning',cat:'People',type:'in',...NFHS,unit:'% of married women aged 15–49',fmt:'pct1',color:d3.interpolateOranges,desc:'Married women who want to space or stop births but use no contraception — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-caesarean',rec:'caesarean',icon:'🩺',label:'Caesarean Births',cat:'Health',type:'in',...NFHS,unit:'% of births',fmt:'pct1',color:d3.interpolatePuRd,desc:'Births delivered by caesarean section — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-exclBreastfeed',rec:'exclBreastfeed',icon:'🤱',label:'Exclusive Breastfeeding',cat:'Health',type:'in',...NFHS,unit:'% of babies under 6 months',fmt:'pct1',color:d3.interpolateGreens,desc:'Babies under 6 months fed only breast milk — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-underweight',rec:'underweight',icon:'🍚',label:'Child Underweight',cat:'Health',type:'in',...NFHS,unit:'% of children under 5',fmt:'pct1',color:d3.interpolateRdPu,desc:'Children under 5 too light for their age — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-wasting',rec:'wasting',icon:'📉',label:'Child Wasting',cat:'Health',type:'in',...NFHS,unit:'% of children under 5',fmt:'pct1',color:d3.interpolateOrRd,desc:'Children under 5 too light for their height — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-sugarWomen',rec:'sugarWomen',icon:'🩸',label:'High Blood Sugar (Women)',cat:'Health',type:'in',...NFHS,unit:'% of women aged 15+',fmt:'pct1',color:d3.interpolateReds,desc:'Women with high blood sugar or on medicine for it — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-sugarMen',rec:'sugarMen',icon:'🩸',label:'High Blood Sugar (Men)',cat:'Health',type:'in',...NFHS,unit:'% of men aged 15+',fmt:'pct1',color:d3.interpolateReds,desc:'Men with high blood sugar or on medicine for it — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-bpWomen',rec:'bpWomen',icon:'💓',label:'High Blood Pressure (Women)',cat:'Health',type:'in',...NFHS,unit:'% of women aged 15+',fmt:'pct1',color:d3.interpolatePuRd,desc:'Women with blood pressure of 140/90+ or on medicine for it — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-bpMen',rec:'bpMen',icon:'💓',label:'High Blood Pressure (Men)',cat:'Health',type:'in',...NFHS,unit:'% of men aged 15+',fmt:'pct1',color:d3.interpolatePuRd,desc:'Men with blood pressure of 140/90+ or on medicine for it — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-menTobacco',rec:'menTobacco',icon:'🚬',label:'Tobacco Use (Men)',cat:'Health',type:'in',...NFHS,unit:'% of men aged 15+',fmt:'pct1',color:d3.interpolateYlOrBr,desc:'Men who use any kind of tobacco — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-menAlcohol',rec:'menAlcohol',icon:'🍺',label:'Alcohol Use (Men)',cat:'Health',type:'in',...NFHS,unit:'% of men aged 15+',fmt:'pct1',color:d3.interpolateYlOrRd,desc:'Men who drink alcohol — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-healthInsurance',rec:'healthInsurance',icon:'🛡️',label:'Health Insurance',cat:'Health',type:'in',...NFHS,unit:'% of households',fmt:'pct1',color:d3.interpolateBuGn,desc:'Households with at least one member covered by health insurance — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-womenSchooling',rec:'womenSchooling',icon:'🎓',label:'Women with 10+ Years of School',cat:'Society',type:'in',...NFHS,unit:'% of women aged 15–49',fmt:'pct1',color:d3.interpolateBlues,desc:'Women aged 15–49 with 10 or more years of schooling — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-womenPhone',rec:'womenPhone',icon:'📞',label:'Women with a Mobile Phone',cat:'Society',type:'in',...NFHS,unit:'% of women aged 15–49',fmt:'pct1',color:d3.interpolatePurples,desc:'Women aged 15–49 with a mobile phone they use themselves — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-womenBank',rec:'womenBank',icon:'🏦',label:'Women with a Bank Account',cat:'Society',type:'in',...NFHS,unit:'% of women aged 15–49',fmt:'pct1',color:d3.interpolateGreens,desc:'Women aged 15–49 with a bank or savings account they use themselves — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-menInternet',rec:'menInternet',icon:'💻',label:'Men Online',cat:'Society',type:'in',...NFHS,unit:'% of men aged 15–49',fmt:'pct1',color:d3.interpolatePurples,desc:'Men aged 15–49 who have ever used the internet — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-spousalViolence',rec:'spousalViolence',icon:'🛑',label:'Spousal Violence',cat:'Society',type:'in',...NFHS,unit:'% of ever-married women aged 18–49',fmt:'pct1',color:d3.interpolateReds,desc:'Ever-married women aged 18–49 who have ever experienced physical or sexual violence by their husband — NFHS 2019-21 and 2023-24',source:'National Family Health Survey, NFHS-6 (2023-24) India and State/UT Fact Sheets, with their NFHS-5 (2019-21) figures (IIPS / Ministry of Health and Family Welfare)'},
{id:'in-forest',rec:'forest',icon:'🌲',label:'Forest Cover',cat:'Planet',type:'in',unit:'% of area',fmt:'pct1',color:d3.interpolateGreens,desc:'Forest cover as a share of geographical area, 2023',source:'India State of Forest Report 2023, Vol. 1, Table 2.4 (Forest Survey of India)'},
{id:'in-renewables',rec:'renewables',icon:'☀️',label:'Renewable Power Capacity',cat:'Planet',type:'in',fy:true,unit:'installed capacity',fmt:'mw',log:true,color:d3.interpolateYlGn,desc:'Solar, wind, hydro and bio-power capacity standing in the state, 2017-18 to 2024-25 — drag time',source:'Renewable Energy Statistics 2024-25, Table 8.1 (Ministry of New & Renewable Energy)'},
];
// The "related fact" in the state spotlight: another India dataset that pairs with the current one.
const INDIA_RELATED={'in-population':'in-urban','in-urban':'in-incomePC','in-incomePC':'in-literacy','in-literacy':'in-sexRatio','in-sexRatio':'in-literacy','in-imr':'in-incomePC','in-forest':'in-population',
 'in-birthRate':'in-tfr','in-unemployment':'in-lfpr','in-lfpr':'in-womenLfpr','in-womenLfpr':'in-womenSchooling',
 'in-mpceRural':'in-mpceUrban','in-mpceUrban':'in-incomePC','in-mpi':'in-incomePC','in-renewables':'in-forest','in-deathRate':'in-birthRate','in-naturalGrowth':'in-birthRate','in-hindi':'in-tfr',
 'in-hindu':'in-muslim','in-muslim':'in-hindu','in-christian':'in-literacy','in-sikh':'in-hindu','in-buddhist':'in-christian','in-tfr':'in-birthRate','in-stunting':'in-incomePC','in-instBirths':'in-imr','in-vaccination':'in-instBirths','in-womenOverweight':'in-urban','in-womenInternet':'in-literacy',
 'in-childMarriage':'in-womenSchooling','in-contraception':'in-tfr','in-unmetNeed':'in-contraception','in-caesarean':'in-instBirths','in-exclBreastfeed':'in-stunting',
 'in-underweight':'in-stunting','in-wasting':'in-underweight','in-sugarWomen':'in-womenOverweight','in-sugarMen':'in-sugarWomen','in-bpWomen':'in-sugarWomen','in-bpMen':'in-bpWomen',
 'in-menTobacco':'in-menAlcohol','in-menAlcohol':'in-menTobacco','in-healthInsurance':'in-incomePC','in-womenSchooling':'in-childMarriage','in-womenPhone':'in-womenInternet',
 'in-womenBank':'in-womenPhone','in-menInternet':'in-womenInternet','in-spousalViolence':'in-womenSchooling'};
// Everything that differs between the world map and the India map.
const VIEWS={
 world:{id:'world',title:'World Explorer',lead:'Pick a dataset → read the colours → drag time → click any country for its full story.',datasets:DATASETS,first:'population',select:['IND','India'],
  unit:'country',units:'countries',Unit:'Country',fullCov:50,partial:100,table:'All Countries, One Table',search:'🔍 Search country… e.g. Japan',
  intro:'<h3>Click any country</h3><p class="intro">You’ll see its value, world rank and trend over time for the selected dataset.</p><p class="hint">Try: 🇮🇳 India • 🇦🇷 Argentina • 🇦🇺 Australia • 🇯🇵 Japan • 🇨🇦 Canada</p>'},
 india:{id:'india',title:'India Explorer',lead:'36 states and union territories, from official statistics. Pick a dataset → click any state for its story.',datasets:INDIA_DATASETS,first:'in-population',select:null,
  unit:'state',units:'states & UTs',Unit:'State / UT',fullCov:30,partial:30,table:'All States & UTs, One Table',search:'🔍 Search state… e.g. Kerala',
  intro:'<h3>Click any state or UT</h3><p class="intro">You’ll see its value, its rank among the 36 states and union territories, and its trend where the data has one.</p><p class="hint">Tiny UTs (Chandigarh, Puducherry, Lakshadweep…) are drawn as dots. Try: Kerala • Bihar • Ladakh • Goa</p>'},
};
let view=VIEWS.world;
// Places that have data but are too small for the 1:110m world map. They still
// need a name in the table, rankings, search and spotlight (codes as the World
// Bank uses them). scripts/check-data.mjs fails if a code in the data has no name.
const OFF_MAP={ABW:'Aruba',AND:'Andorra',ASM:'American Samoa',ATG:'Antigua and Barbuda',BHR:'Bahrain',BRB:'Barbados',CHI:'Channel Islands',
 COM:'Comoros',CPV:'Cape Verde',CUW:'Curaçao',CYM:'Cayman Islands',DMA:'Dominica',FRO:'Faroe Islands',FSM:'Micronesia',GIB:'Gibraltar',
 GRD:'Grenada',GUM:'Guam',HKG:'Hong Kong',IMN:'Isle of Man',KIR:'Kiribati',KNA:'Saint Kitts and Nevis',LCA:'Saint Lucia',LIE:'Liechtenstein',
 MAC:'Macao',MAF:'Saint Martin (French part)',MCO:'Monaco',MDV:'Maldives',MHL:'Marshall Islands',MNP:'Northern Mariana Islands',MUS:'Mauritius',
 NRU:'Nauru',PLW:'Palau',PYF:'French Polynesia',SGP:'Singapore',SMR:'San Marino',STP:'São Tomé and Príncipe',SXM:'Sint Maarten (Dutch part)',
 SYC:'Seychelles',TCA:'Turks and Caicos Islands',TON:'Tonga',TUV:'Tuvalu',VCT:'Saint Vincent and the Grenadines',VGB:'British Virgin Islands',
 VIR:'U.S. Virgin Islands',WSM:'Samoa'};
const placeName=iso=>esc(names[iso]||iso);
const isSeries=ds=>ds.type==='wb'||ds.type==='in';
// Year as shown: fiscal-year datasets read "2024-25", not "2024".
const yl=(y,ds=cur)=>ds.rounds?.[y]??(ds.fy?`${y}-${String((+y+1)%100).padStart(2,'0')}`:String(y));
// year = the year on show. picked = the year the visitor chose (slider or play), or null for
// "latest". A dataset without that year shows its own latest, and picked waits for the next one.
let cur=DATASETS[0], year=2024, picked=null, cache={}, series={}, recordMeta={}, geo=null, selected=null, playing=null, colorScale=null, vals=new Map(), names={}, hasTimeline=false;
const revalidating=new Set(), revalidated=new Set();
// Category labels — the single source for values, legends and the country panel.
const LABELS={
 yn:['— Not a member','✅ Member'],
 bloc:['— Not a member','✅ Member','🤝 Partner'],
 drive:['Right-hand ➡','⬅ Left-hand'],
 lock:['Coastline','Landlocked','Doubly landlocked'],
 demo:['Free','Partly free','Not free'],
 legal:['Civil law','Common law','Mixed','Religious / customary'],
 plug:['Type A / B','Type C / E / F','Type G','Type D / M','Type I','Other'],
 langfam:['Indo-European','Afro-Asiatic','Niger-Congo','Nilo-Saharan','Sino-Tibetan','Austronesian','Austroasiatic','Kra-Dai','Turkic','Uralic','Japonic','Koreanic','Mongolic','Trans–New Guinea','Eskimo-Aleut','Other'],
 gov:['Republic','Monarchy','One-party state','Theocracy'],
 metric:['Non-metric','Metric'],
};
const INR=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
function fmt(v,ds=cur){
 if(v==null||isNaN(v))return 'No data';
 if(LABELS[ds.fmt])return LABELS[ds.fmt][v]??'No data';
 switch(ds.fmt){
  case 'compact':return d3.format('.3~s')(v).replace('G','B'); // 1.46B people, not the SI "1.46G"
  case 'money':return v>=1e12?'$'+(v/1e12).toFixed(2)+'T':v>=1e9?'$'+(v/1e9).toFixed(1)+'B':v>=1e6?'$'+(v/1e6).toFixed(1)+'M':'$'+d3.format(',')(Math.round(v));
  case 'pct1':return v.toFixed(1)+'%';
  // Shares that can be tiny (0.01% Sikhs in Kerala): two decimals below 1%.
  case 'pctfine':return v.toFixed(v<0.995?2:1)+'%';
  case 'num1':return (+v).toFixed(1);
  case 'int':return d3.format(',')(Math.round(v));
  // Indian numbering: lakh (1,00,000) and crore (1,00,00,000).
  case 'lakh':return v>=1e7?(v/1e7).toFixed(2)+' crore':v>=1e5?(v/1e5).toFixed(2)+' lakh':INR.format(Math.round(v));
  case 'inr':return '₹'+INR.format(Math.round(v));
  // Power capacity, stored in megawatts.
  case 'mw':return v>=1000?(v/1000).toFixed(1)+' GW':v>=10?Math.round(v)+' MW':v.toFixed(1)+' MW';
 }
 return d3.format(',')(v);
}
function setStatus(t){if(quiz.on)return;const el=$('#dataStatus');if(el){el.textContent=t;el.title=t;el.classList.toggle('error',t.startsWith('⚠️'))}}
const statusMsg={};let keepError=false; // a map that couldn't open: its message stays until the visitor moves on
function setDsStatus(ds,t){statusMsg[ds.id]=t;if(cur.id===ds.id&&!keepError)setStatus(t)}
const RETRY=location.protocol==='file:'?'Serve the site over http (python3 -m http.server).':'Please check your connection and try again.';
/* ---------- geometry: local record first, India already official in it ---------- */
async function fetchJson(urls){let last;for(const u of urls){try{const r=await fetch(u);if(!r.ok)throw new Error(r.status);return await r.json()}catch(e){last=e}}throw last}
const GEO={}; // view id -> FeatureCollection
async function loadGeo(id){
 if(GEO[id])return GEO[id];
 if(id==='india'){GEO.india=await fetchJson(['/data/india/states.geo.json']);return GEO.india}
 const w=await fetchJson(['/data/world.geo.json','https://cdn.jsdelivr.net/gh/johan/world.geo.json@master/countries.geo.json']);
 // India (official outline incl. PoK/Gilgit-Baltistan + Aksai Chin) must paint
 // over the overlapping de-facto polygons of its neighbours, so draw it last.
 w.features.sort((a,b)=>(a.id==='IND'?1:0)-(b.id==='IND'?1:0));
 return GEO.world=w;
}
// The India map shows its neighbours in a flat land colour for context. They
// sit underneath the states, so India's official outline covers any overlap.
const INDIA_BOX=[[60,0],[105,40]];
function neighbours(){
 const [[x0,y0],[x1,y1]]=INDIA_BOX;
 return (GEO.world?.features||[]).filter(f=>{if(f.id==='IND')return false;const [[a,b],[c,d]]=d3.geoBounds(f);return a<=x1&&c>=x0&&b<=y1&&d>=y0});
}
const calm=matchMedia('(prefers-reduced-motion:reduce)');
let svg,g,path,zoomBeh,landFc,dotLayer,utLayer,projRef,mapW=960,mapH=500;
const PT={}; // point-dataset id -> {events, byYear, meta}
function P(){return PT[cur.id]||{events:[],byYear:{},meta:{}}}
const quakeColor=d3.scaleSequential(t=>d3.interpolateTurbo(.14+.68*t)).domain([600,0]); // without the ends, which are too dark for a night map
const veiColor=v=>d3.interpolateYlOrRd(.62-.13*(v-3)); // the biggest eruptions are the brightest
const quakeDate=t=>new Date(t).toISOString().slice(0,10);
// The SVG is sized to the exact pixel box and the projection is fitted to it,
// so the map fills the frame edge to edge with no letterbox gap.
// Antarctica stays in (it holds no data in any dataset — hatched grey).
function drawMap(){
 svg=d3.select('#map').append('svg').attr('width','100%');
 const defs=svg.append('defs');
 defs.html('<pattern id="nodata-pattern" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#2b2e45"/><line x1="0" y1="0" x2="0" y2="6" stroke="#454965" stroke-width="2"/></pattern>');
 g=svg.append('g');
 landFc={type:'FeatureCollection',features:geo.features};
 // Ocean + graticule are drawn in a fixed colour and are never part of
 // the choropleth selection — changing datasets cannot recolour the sea.
 g.append('path').attr('class','ocean');
 g.append('path').attr('class','graticule');
 g.append('g').attr('class','context').selectAll('path').data(view.id==='india'?neighbours():[]).join('path');
 dotLayer=g.append('g').attr('class','dots');
 zoomBeh=d3.zoom().scaleExtent([1,8]).filter(zoomFilter).wheelDelta(zoomWheelDelta).on('zoom',e=>{g.attr('transform',e.transform);utLayer?.selectAll('circle').attr('r',utR(e.transform.k));sizeDots(e.transform.k)}); svg.call(zoomBeh); svg.style('touch-action','pan-x pan-y');
 svg.on('wheel.hint',e=>{if(e.ctrlKey||e.metaKey)e.preventDefault();else if(!globeView)flashZoomHint()});
 g.selectAll('path.country').data(landFc.features).join('path').attr('class','country')
  .on('mousemove',showTip).on('mouseleave',()=>$('#tooltip').style.opacity=0)
  .on('click',(e,d)=>{stopSpin();chooseCountry(d.id,d.properties.name)});
 utLayer=g.append('g').attr('class','ut-dots');
 setGlobe(view.id==='world'&&wantGlobe);
 updateMap();
}
// States/UTs too small to see or click at full view (Chandigarh, Puducherry,
// Lakshadweep, Dadra & Nagar Haveli and Daman & Diu) also get a dot, placed on
// their largest piece. Like microstates on the world map, they are always in
// the table and the search too.
const zoomK=()=>svg?d3.zoomTransform(svg.node()).k:1;
const utR=(k=zoomK())=>4.5/k; // dots stay the same size on screen at any zoom
const sizeDots=(k=zoomK())=>dotLayer?.selectAll('circle').attr('r',function(){return this.dotR/k}).attr('stroke-width',.4/k);
const anchorOf=f=>{const polys=f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[f.geometry.coordinates];
 const big=polys.map(c=>({type:'Polygon',coordinates:c})).sort((a,b)=>d3.geoArea(b)-d3.geoArea(a))[0];return d3.geoCentroid(big)};
function placeUtDots(){
 if(!utLayer)return; let added=false;
 const small=view.id==='india'&&!globeView?landFc.features.filter(f=>path.area(f)<40):[];
 utLayer.selectAll('circle').data(small,d=>d.id).join(enter=>(added=enter.size()>0,enter.append('circle').attr('class','ut-dot country').attr('r',utR())
   .on('mousemove',showTip).on('mouseleave',()=>$('#tooltip').style.opacity=0)
   .on('click',(e,d)=>chooseCountry(d.id,d.properties.name))))
  .each(function(d){const p=projRef(anchorOf(d));d3.select(this).attr('cx',p[0]).attr('cy',p[1])});
 if(added&&vals)updateMap(); // a resize can turn a state into a dot; colour it now, not at the next year change
}
// The map sits in a long page, so it must not swallow page scrolling: a plain
// wheel scrolls the page and Ctrl/⌘+wheel zooms (a trackpad pinch sends
// ctrlKey, so it zooms too). On touch, one finger scrolls the page and two
// fingers pan/zoom the map.
const zoomFilter=e=>e.type==='wheel'?(e.ctrlKey||e.metaKey):e.type.startsWith('touch')?e.touches.length>1:(!e.button&&!e.ctrlKey);
const isPinch=e=>e.ctrlKey&&e.deltaMode===0&&Math.abs(e.deltaY)<50; // trackpad pinch: small pixel deltas
const zoomWheelDelta=e=>-e.deltaY*(e.deltaMode===1?.05:e.deltaMode?1:.002)*(isPinch(e)?10:1);
let zoomHintT;function flashZoomHint(){const h=$('#zoomHint');if(!h)return;h.classList.add('show');clearTimeout(zoomHintT);zoomHintT=setTimeout(()=>h.classList.remove('show'),1200)}
let globeView=false,gRot=[-80,-15],globeK=1;
// The world opens as a globe. Someone who chose the flat map gets it again on their next visit.
let wantGlobe=true; try{wantGlobe=localStorage.getItem('mm-flat')!=='1'}catch(e){}
let globeQueued=false;
function turnGlobe(dx,dy){stopSpin();gRot[0]+=dx*.35;gRot[1]=Math.max(-60,Math.min(60,gRot[1]-dy*.35));redrawGlobe()}
function redrawGlobe(){if(globeQueued)return;globeQueued=true;requestAnimationFrame(()=>{globeQueued=false;if(globeView)fitProjection(true)})}
const globeDrag=d3.drag().filter(e=>!e.touches&&!e.ctrlKey&&!e.button).on('drag',e=>turnGlobe(e.dx,e.dy));
// Touch: the first 10px decide. Up or down is left to the page (touch-action:
// pan-y), sideways turns the globe, and two fingers zoom it.
let globeTouch=null;
function globeSwipe(on){
 const end=()=>{globeTouch=null}, apart=e=>Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
 svg.on('touchstart.globe',on?e=>{const t=e.touches[0]; if(e.touches.length>1)stopSpin(); // one finger may only be scrolling the page
   globeTouch=e.touches.length===1?{x:t.clientX,y:t.clientY,turning:false}:e.touches.length===2?{apart:apart(e),k:globeK}:null}:null)
  .on('touchmove.globe',on?e=>{
   if(!globeTouch)return;
   if(globeTouch.apart){if(e.touches.length===2){zoomGlobe(globeTouch.k*apart(e)/globeTouch.apart);if(e.cancelable)e.preventDefault()}return}
   const t=e.touches[0],dx=t.clientX-globeTouch.x,dy=t.clientY-globeTouch.y;
   if(!globeTouch.turning){
    if(Math.hypot(dx,dy)<10)return;
    if(Math.abs(dx)<=Math.abs(dy)||!e.cancelable){globeTouch=null;return}
    globeTouch.turning=true;
   }else turnGlobe(dx,dy);
   if(e.cancelable)e.preventDefault();
   globeTouch.x=t.clientX;globeTouch.y=t.clientY}:null,{passive:false})
  .on('touchend.globe',on?end:null).on('touchcancel.globe',on?end:null);
}
function zoomGlobe(k){globeK=Math.max(.7,Math.min(5,k));redrawGlobe()}
// Turn the globe so that a country picked in the search or the table is in front.
const facing=iso=>{const f=geo.features.find(f=>f.id===iso); if(!f)return null; const [lon,lat]=anchorOf(f); return [-lon,Math.max(-60,Math.min(60,-lat*.8))]};
function faceCountry(iso){const to=globeView&&facing(iso); if(to)spinTo(to,700)}
let turnedAt=-1e9, spinFrame=0, spinGoal=null; // where a turn under way will end
function stopSpin(){cancelAnimationFrame(spinFrame);spinGoal=null}
function spinTo(to,ms){
 stopSpin();
 let from=[...gRot], t0=performance.now(), n=0; to=[from[0]+((to[0]-from[0])%360+540)%360-180,to[1]]; // the short way round
 if(calm.matches||document.hidden){gRot=to;fitProjection(true);return}
 spinGoal=to;
 const step=t=>{
  if(++n===6&&t-t0>360&&ms>800){from=[...gRot];t0=t;ms=400} // a slow phone gets there sooner
  const k=Math.min(1,Math.max(0,(t-t0)/ms)), e=1-Math.pow(1-k,3);
  gRot=[0,1].map(i=>from[i]+(to[i]-from[i])*e); fitProjection(true);
  if(k<1&&globeView)spinFrame=requestAnimationFrame(step);else spinGoal=null;
 };
 spinFrame=requestAnimationFrame(step);
}
// As the world opens, the globe turns to the visitor's country, or to India.
function openingSpin(iso){
 if(!globeView)return; const to=facing(iso)||facing('IND');
 if(!calm.matches){gRot=[to[0]+150,to[1]];fitProjection(true)}
 spinTo(to,2400);
}
function fitProjection(spin){
 const box=$('#map'); const W=Math.max(280,Math.round(box.clientWidth||960));
 // India: Lambert conformal conic (standard parallels 12°N/28°N), the
 // projection of Survey of India maps. World: Natural Earth.
 const india=view.id==='india'&&!globeView, flat=()=>india?d3.geoConicConformal().parallels([12,28]).rotate([-80,0]):d3.geoNaturalEarth1();
 let H;
 if(globeView)H=Math.round(Math.min(600,Math.max(240,innerHeight-120),Math.max(W*0.6,Math.min(W,440)))); // no taller than the window
 else{const b=d3.geoPath(flat().fitWidth(W-4,landFc)).bounds(landFc);H=Math.round(Math.min(600,Math.max(120,b[1][1]-b[0][1]+4)))}
 mapW=W; mapH=H;
 svg.attr('viewBox',`0 0 ${W} ${H}`).attr('height',H);
 let proj;
 if(globeView){proj=d3.geoOrthographic().fitExtent([[4,4],[W-4,H-4]],{type:'Sphere'}).rotate(gRot);proj.scale(proj.scale()*globeK)}
 else proj=flat().fitExtent(india?[[8,8],[W-8,H-8]]:[[2,2],[W-2,H-2]],landFc);
 projRef=proj; path=d3.geoPath(proj);
 // A conic projection has no finite outline of the globe: there the sea is the whole frame.
 g.select('.ocean').classed('frame',india).attr('d',india?`M0,0H${W}V${H}H0Z`:path({type:'Sphere'}));
 g.select('.graticule').attr('d',path(india?d3.geoGraticule().extent([[55,-5],[110,45]]).step([5,5])():d3.geoGraticule10()));
 g.selectAll('.context path').attr('d',path);
 g.selectAll('path.country').attr('d',path);
 g.selectAll('path.casing').attr('d',function(){return this.nextSibling.getAttribute('d')||''});
 // A new map's colours cross the world from west to east (style.css).
 if(!spin)g.selectAll('path.country').style('--wash',d=>{const x=path.centroid(d)[0];return isFinite(x)?Math.round(380*Math.max(0,Math.min(1,x/W)))+'ms':'0ms'});
 placeUtDots();
 renderPoints();
}
function showMapHint(){
 const touch=matchMedia('(pointer:coarse)').matches, end=`${touch?'Tap':'Click'} a ${view.unit} for details, sparkline & rankings`;
 $('#mapHint').textContent=`💡 ${touch?(globeView?'Swipe sideways to turn the globe, pinch to zoom':'Pinch with two fingers to zoom'):`Ctrl/⌘ + scroll (or pinch) to zoom • Drag to ${globeView?'turn the globe':'pan'}`} • ${end}`;
}
function setGlobe(on){
 stopSpin(); globeView=on; showMapHint(); $('#mapCtl').classList.toggle('globe',on);
 $('#globeBtn').textContent=on?'🗺️ Flat map':'🌐 Globe'; $$('.turn').forEach(b=>{b.hidden=!on});
 if(!svg)return; try{svg.call(zoomBeh.transform,d3.zoomIdentity)}catch(e){} g.attr('transform',null);
 if(on){svg.on('.zoom',null);svg.on('wheel.globe',e=>{if(!(e.ctrlKey||e.metaKey)){flashZoomHint();return}e.preventDefault();zoomGlobe(globeK*Math.pow(1.0015,-e.deltaY))});svg.call(globeDrag);globeSwipe(true);svg.style('touch-action','pan-y');fitProjection()}
 else{svg.on('wheel.globe',null);svg.on('.drag',null);globeSwipe(false);svg.call(zoomBeh);svg.style('touch-action','pan-x pan-y');fitProjection()}
}
// The far side, for a tap or the keyboard.
$$('.turn').forEach(b=>b.onclick=()=>{if(!svg)return;turnedAt=performance.now();const [lon,lat]=spinGoal||gRot;spinTo([lon+ +b.dataset.turn,lat],600)});
let resizeT;window.addEventListener('resize',()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>{if(svg&&g)fitProjection();renderCompare()},200)});
function resetZoom(){if(globeView){globeK=1;spinTo(facing(selected||'IND')||facing('IND'),700);return}if(svg)svg.transition().duration(calm.matches?0:500).call(zoomBeh.transform,d3.zoomIdentity)}
// The map frame clips its contents, so near the right or bottom edge the tooltip
// flips to the other side of the pointer, and never leaves the frame.
function placeTip(e){
 const tt=$('#tooltip'),m=$('#map'),r=m.getBoundingClientRect();
 tt.style.left=tt.style.top='0px'; // measure at full width, not squeezed against the edge
 const fit=(p,size,room)=>Math.max(4,Math.min(p+14+size>room-4?p-14-size:p+14,room-size-4));
 tt.style.left=fit(e.clientX-r.left-m.clientLeft,tt.offsetWidth,m.clientWidth)+'px';
 tt.style.top=fit(e.clientY-r.top-m.clientTop,tt.offsetHeight,m.clientHeight)+'px';
 tt.style.opacity=1}
function showTip(e,d){
 const tt=$('#tooltip'),name=esc(d.properties.name);
 if(quiz.open)tt.innerHTML=`<b>${name}</b>`; // the figure and its unit would give the map away
 else if(cur.type==='points'){
  const n=((P().byYear[year])||[]).length;
  tt.innerHTML=`<b>${name}</b><br>${cur.icon} ${n} ${cur.ptCount} worldwide in ${year}<br><small>Click for the year summary • hover a dot for details</small>`;
 }else{
  tt.innerHTML=`<b>${name}</b><br>${cur.label}: <b>${fmt(vals.get(d.id))}</b><br><small>${isSeries(cur)?yl(year):'Snapshot '+cur.snapshot} • ${cur.unit}</small>`;
 }
 placeTip(e);
}
/* ---------- local record + background revalidation ---------- */
const AGG=new Set('AFE AFW ARB CEB CSS EAP EAR EAS ECA ECS EMU EUU FCV HIC HPC IBD IBT IDA IDB IDX LAC LCN LDC LIC LMC LMY LTE MEA MIC MNA NAC OED OSS PRE PSS PST SAS SSA SSF SST TEA TEC TLA TMN TSA TSS UMC WLD'.split(' '));
function ingest(ds,payload,origin){
 const byYear={},ser={};
 const ok=ds.type==='in'?k=>/^IN-[A-Z]{2}$/.test(k):k=>k&&k.length===3&&!AGG.has(k);
 Object.entries(payload.countries||payload.states||{}).forEach(([iso,years])=>{if(!ok(iso))return;Object.entries(years).forEach(([y,v])=>{const n=+v;if(v==null||!isFinite(n))return;(byYear[y]=byYear[y]||new Map()).set(iso,n);(ser[iso]=ser[iso]||[]).push([+y,n])})});
 cache[ds.id]=byYear; series[ds.id]=ser;
 recordMeta[ds.id]={fetchedAt:payload.fetchedAt||null,origin,countries:payload.countries||{},note:payload.note||'',builtAt:payload.builtAt||null};
 return byYear;
}
const deriveRange=ds=>yearRange(ds,cache[ds.id]||{},view.fullCov);
// [first year, last year, year to open on]. byYear: {year: Map(place -> value)}. Also run by scripts/app-config.mjs.
function yearRange(ds,byYear,fullCov){
 const ys=Object.keys(byYear).map(Number).sort((a,b)=>a-b);
 if(!ys.length)return ds.range||[THIS_YEAR,THIS_YEAR,THIS_YEAR];
 const cnt=y=>byYear[y]?.size||0;
 const maxCnt=Math.max(...ys.map(cnt));
 const min=ys.find(y=>cnt(y)>=15) ?? ys[0];
 // Latest year with near-full coverage (avoids landing on a stub year with a handful of early reporters).
 const full=[...ys].reverse().find(y=>cnt(y)>=Math.max(fullCov,.6*maxCnt)) ?? ys[ys.length-1];
 // India's records are small and curated, so the slider runs to the latest year
 // (states that have not reported yet show as no data), but opens on `full`.
 return [min,ds.type==='in'?ys[ys.length-1]:full,full];
}
// The record is the committed file. A background check only asks the World
// Bank for the most recent years (WB_WINDOW years before the record's latest
// year, up to this year) — one or two requests instead of ~18 — and keeps any
// differences as a small patch in localStorage, applied over the file on load
// while it is newer than the file. Checks are throttled to one per dataset
// every CHECK_EVERY ms. Older-year revisions arrive via the maintainer refresh.
const THIS_YEAR=new Date().getFullYear(), WB_KEY='mm-wb4-', WB_WINDOW=6, CHECK_EVERY=12*3600e3, FETCH_TIMEOUT=30000;
try{Object.keys(localStorage).filter(k=>k.startsWith('mm-wb3-')).forEach(k=>localStorage.removeItem(k))}catch(e){} // old full copies (could fill the quota)
function readStored(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch(e){return null}}
function writeStored(key,v){try{localStorage.setItem(key,JSON.stringify(v))}catch(e){}}
function overlay(countries,patch){const out={};for(const [iso,ys] of Object.entries(countries||{}))out[iso]={...ys};for(const [iso,ys] of Object.entries(patch||{}))out[iso]={...(out[iso]||{}),...ys};return out}
function ago(ms){const m=Math.round(ms/60000);return m<1?'just now':m<60?m+' min ago':Math.round(m/60)+' h ago'}
async function getJSON(url,ms=FETCH_TIMEOUT){const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms);try{const r=await fetch(url,{signal:ac.signal});if(!r.ok)throw new Error('HTTP '+r.status);return await r.json()}catch(e){throw e.name==='AbortError'?new Error('timed out'):e}finally{clearTimeout(t)}}
async function loadRecord(ds){
 if(loaded(ds.id))return true;
 let file=null; try{const r=await fetch(`/data/wb/${ds.id}.json`);if(!r.ok)throw new Error(r.status);file=await r.json()}catch(e){}
 const stored=readStored(WB_KEY+ds.id);
 const patch=stored?.countries&&(!file?.fetchedAt||(stored.fetchedAt||'')>file.fetchedAt)?stored:null;
 if(!file&&!patch)return false;
 if(patch)ingest(ds,{fetchedAt:patch.fetchedAt,countries:overlay(file?.countries,patch.countries)},file?'saved record + browser refresh':'browser refresh only');
 else ingest(ds,file,'saved record');
 recordMeta[ds.id].patchApplied=!!patch; // a patch older than the file is ignored — and must not be merged back later
 return true;
}
const loaded=id=>cache[id]&&Object.keys(cache[id]).length>0; // a failed load leaves {} behind; retry it
async function loadIndiaRecord(ds){
 if(loaded(ds.id))return true;
 try{const r=await fetch(`/data/india/${ds.rec}.json`);if(!r.ok)throw new Error(r.status);ingest(ds,await r.json(),'saved record');return true}
 catch(e){return false}
}
// The year a timeline should show: the picked one if it has it, else its latest.
const yearToShow=(mn,mx,latest=mx,step=1)=>picked==null||picked<mn||picked>mx||(picked-mn)%step?latest:picked;
// The same when a refresh changes the range, but play goes on from where it is.
const yearAfterRefresh=(mn,mx)=>playing||race.on?Math.min(Math.max(year,mn),mx):yearToShow(mn,mx);
async function revalidate(ds){
 if(revalidated.has(ds.id)||revalidating.has(ds.id))return;
 revalidated.add(ds.id);
 const isCur=()=>cur.id===ds.id&&!quiz.on;
 const label=()=>`📦 saved record${recordMeta[ds.id]?.fetchedAt?' · '+recordMeta[ds.id].fetchedAt.slice(0,10):''}`;
 const stored=readStored(WB_KEY+ds.id), age=Date.now()-Date.parse(stored?.checkedAt||0);
 if(age<CHECK_EVERY){setDsStatus(ds,`${label()} · checked World Bank ${ago(age)}`);return}
 revalidating.add(ds.id);
 setDsStatus(ds,`${label()} · checking World Bank…`);
 try{
  const byYear=cache[ds.id]||{}, ys=Object.keys(byYear).map(Number);
  const from=Math.min(ys.length?Math.max(...ys):THIS_YEAR,THIS_YEAR)-WB_WINDOW;
  const url=pg=>`https://api.worldbank.org/v2/country/all/indicator/${ds.code}?format=json&per_page=2500&page=${pg}&date=${from}:${THIS_YEAR}`;
  const first=await getJSON(url(1));
  if(!Array.isArray(first)||first[0]?.pages==null)throw new Error('unexpected API response');
  const pages=[first,...await Promise.all(d3.range(2,first[0].pages+1).map(pg=>getJSON(url(pg))))];
  const fresh={};
  pages.forEach(j=>(j[1]||[]).forEach(row=>{const iso=row.countryiso3code;if(!iso||iso.length!==3||AGG.has(iso)||row.value==null||!isFinite(+row.value))return;(fresh[iso]=fresh[iso]||{})[row.date]=Math.round(row.value*10000)/10000}));
  // Truncation guard: the API must cover most of the countries the record has for the same years.
  const had=new Set(ys.filter(y=>y>=from).flatMap(y=>[...byYear[y].keys()]));
  if(Object.keys(fresh).length<.8*had.size)throw new Error(`incomplete API response (${Object.keys(fresh).length} of ${had.size} countries)`);
  const same=(a,b)=>a!=null&&Math.abs(a-b)<=1e-9*Math.max(Math.abs(a),Math.abs(b))+1e-9;
  const diff={}; let changes=0;
  for(const [iso,v] of Object.entries(fresh))for(const [y,n] of Object.entries(v))if(!same(byYear[y]?.get(iso),n)){(diff[iso]=diff[iso]||{})[y]=n;changes++}
  const now=new Date().toISOString();
  if(!changes){writeStored(WB_KEY+ds.id,recordMeta[ds.id]?.patchApplied?{...stored,checkedAt:now}:{checkedAt:now});recordMeta[ds.id].origin+=' (checked, up to date)';setDsStatus(ds,'✅ Saved record is up to date — checked World Bank just now.');return}
  writeStored(WB_KEY+ds.id,{fetchedAt:now,checkedAt:now,countries:overlay(recordMeta[ds.id]?.patchApplied?stored?.countries:{},diff)});
  ingest(ds,{fetchedAt:now,countries:overlay(recordMeta[ds.id]?.countries,diff)},'saved record + World Bank refresh'); recordMeta[ds.id].patchApplied=true;
  if(isCur()){const [mn,mx]=deriveRange(ds); const sl=$('#yearSlider'); sl.min=mn; sl.max=mx; $('#rangeLabel').textContent=`${mn} — ${mx}`; year=yearAfterRefresh(mn,mx); sl.value=year; $('#yearLabel').textContent=yl(year);
   applyYear()}
  setDsStatus(ds,`✨ Updated just now from the World Bank API — ${changes} newer value${changes>1?'s':''}.`);
 }catch(e){
  setDsStatus(ds,`📦 Showing saved record — update check unavailable (${e.message}).`);
 }finally{revalidating.delete(ds.id)}
}
/* ---------- generic point-dot layers (quakes live + curated static sets) ---------- */
function ingestPoints(id,list,origin,fetchedAt){
 const seen=new Map(); (list||[]).forEach(e=>{if(!e||!isFinite(+e.lat)||!isFinite(+e.lon))return;seen.set(e.id||e.n+'-'+e.y,e)});
 const events=[...seen.values()].sort((a,b)=>(a.t||0)-(b.t||0));
 const byYear={}; events.forEach(e=>{const y=e.y!=null?e.y:new Date(e.t).getUTCFullYear();(byYear[y]=byYear[y]||[]).push(e)});
 PT[id]={events,byYear,meta:{fetchedAt:fetchedAt||null,origin,count:events.length}};
}
async function loadPointRecord(ds){
 if(PT[ds.id])return true;
 if(ds.points.key){
  if(typeof POINT_DATA==='undefined'||!POINT_DATA[ds.points.key])return false;
  ingestPoints(ds.id,POINT_DATA[ds.points.key],'curated snapshot',null);
  return true;
 }
 let stored=null; try{stored=JSON.parse(localStorage.getItem('mm-pt3-'+ds.id)||'null')}catch(e){}
 try{
  const payload=await (await fetch('/'+ds.points.file)).json();
  if(stored&&stored.events&&(!payload.fetchedAt||(stored.fetchedAt||'')>payload.fetchedAt))ingestPoints(ds.id,stored.events,'browser cache (refreshed)',stored.fetchedAt);
  else ingestPoints(ds.id,payload.events,'saved record',payload.fetchedAt);
  return true;
 }catch(e){
  if(stored&&stored.events){ingestPoints(ds.id,stored.events,'browser cache (refreshed)',stored.fetchedAt);return true}
  return false;
 }
}
const liveFetchers={
 usgs:async ds=>{
  const st=PT[ds.id]; const last=new Date(Math.max(...st.events.map(e=>e.t))).toISOString().slice(0,10);
  const j=await getJSON(`https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${last}&minmagnitude=6&orderby=time&limit=2000`);
  return (j.features||[]).map(f=>({id:f.id,t:f.properties.time,m:Math.round(f.properties.mag*10)/10,lon:+f.geometry.coordinates[0].toFixed(3),lat:+f.geometry.coordinates[1].toFixed(3),d:f.geometry.coordinates[2]!=null?Math.round(f.geometry.coordinates[2]*10)/10:null,p:(f.properties.place||'Unknown location').replace(/[<>&"]/g,'').slice(0,120)}));
 }
};
async function revalidatePoints(ds){
 if(revalidated.has(ds.id))return; revalidated.add(ds.id);
 const st0=PT[ds.id];
 setDsStatus(ds,`📦 saved record • ${st0.meta.count} ${ds.ptCount||'points'} • checking for newer data…`);
 try{
  if(!ds.points.live)throw new Error('snapshot only');
  const have=new Set(st0.events.map(e=>e.id));
  const add=(await liveFetchers[ds.points.live](ds)).filter(e=>!have.has(e.id));
  if(add.length){
   const merged=[...st0.events,...add]; ingestPoints(ds.id,merged,'live refresh',new Date().toISOString());
   try{localStorage.setItem('mm-pt3-'+ds.id,JSON.stringify({fetchedAt:PT[ds.id].meta.fetchedAt,events:merged}))}catch(e){}
   if(cur.id===ds.id){const ys=Object.keys(PT[ds.id].byYear).map(Number).sort((a,b)=>a-b); const sl=$('#yearSlider'); sl.min=ys[0]; sl.max=ys[ys.length-1]; $('#rangeLabel').textContent=`${ys[0]} — ${ys[ys.length-1]}`; year=yearAfterRefresh(+sl.min,+sl.max); sl.value=year; $('#yearLabel').textContent=year; applyYear()}
   setDsStatus(ds,`✨ Added ${add.length} new ${ds.ptCount||'point'}${add.length>1?'s':''} just now.`);
  }else setDsStatus(ds,`✅ Point record is up to date — ${st0.meta.count} ${ds.ptCount||'points'}, checked just now.`);
 }catch(e){ setDsStatus(ds,`📦 Showing saved record — live check unavailable (${e.message}).`); }
}
function renderPoints(){
 if(!dotLayer||!projRef)return;
 if(cur.type!=='points'){dotLayer.selectAll('circle').remove();return}
 const evs=(P().byYear[year])||[];
 const cullGlobe=d=>{if(!globeView)return false;try{return d3.geoDistance([d.lon,d.lat],[-gRot[0],-gRot[1]])>Math.PI/2-.02}catch(e){return true}};
 dotLayer.selectAll('circle').data(evs,d=>d.id).join(
  enter=>enter.append('circle').attr('stroke','#0d0f1c').attr('opacity',.88)
   .on('mousemove',showPointTip).on('mouseleave',()=>$('#tooltip').style.opacity=0))
  .attr('cx',d=>{try{return projRef([d.lon,d.lat])[0]}catch(e){return -9999}})
  .attr('cy',d=>{try{return projRef([d.lon,d.lat])[1]}catch(e){return -9999}})
  .attr('fill',d=>cur.ptColor(d))
  .property('dotR',d=>cur.ptSize(d))
  .style('display',d=>cullGlobe(d)?'none':null);
 sizeDots();
 dotLayer.raise();
}
function showPointTip(e,d){$('#tooltip').innerHTML=cur.ptTip(d);placeTip(e)}
function zoomToPoint(id){const ev=P().events.find(e=>e.id===id);if(!ev||!projRef||!svg)return;
 if(globeView){stopSpin();gRot=[-ev.lon,Math.max(-60,Math.min(60,-ev.lat))];globeK=3;fitProjection();}
 else{const p=projRef([ev.lon,ev.lat]);svg.transition().duration(calm.matches?0:750).call(zoomBeh.transform,d3.zoomIdentity.translate(mapW/2-3.5*p[0],mapH/2-3.5*p[1]).scale(3.5))}
 goExplore()}
// Small trend line + first/last values, shared by the country and point panels.
function sparkSvg(s,color,yDomain){
 const w=260,h=70,x=d3.scaleLinear().domain(d3.extent(s,d=>d[0])).range([4,w-4]),y=d3.scaleLinear().domain(yDomain).range([h-6,yDomain[0]===0?14:6]);
 return `<svg class="spark" width="${w}" height="${h}" aria-hidden="true"><path d="${d3.line().x(d=>x(d[0])).y(d=>y(d[1]))(s)}" fill="none" stroke="${color}" stroke-width="2.5"/></svg>`;
}
function pointSpark(){
 const byYear=P().byYear, s=Object.keys(byYear).map(Number).sort((a,b)=>a-b).map(y=>[y,byYear[y].length]);
 if(s.length<2)return '';
 return sparkSvg(s,'#e8590c',[0,d3.max(s,d=>d[1])])
  +`<div class="kv"><span>${cur.ptCount} / year (first)</span><b>${s[0][1]}</b></div><div class="kv"><span>${cur.ptCount} / year (latest)</span><b>${s[s.length-1][1]}</b></div>`;
}
/* ---------- timeline visibility ---------- */
function playLabel(icon,label){const b=$('#playBtn');b.textContent=icon;b.setAttribute('aria-label',label)}
function stopPlay(){if(playing){clearInterval(playing);playing=null;playLabel('▶','Play timeline');$('#timelineBar').classList.remove('playing');syncAddress()}}
function setTimelineUI(){
 if(quiz.on)return;
 const bar=$('#timelineBar'),na=$('#timelineNA');
 bar.hidden=!hasTimeline;
 na.hidden=hasTimeline;
 if(!hasTimeline){
  const snap=cur.type==='curated'?cur.snapshot:cur.type==='in'?(k=>k?yl(k):'')(Object.keys(cache[cur.id]||{})[0]):'';
  $('#timelineNAYear').textContent=snap?` (${snap})`:'';
  $('#timelineNASource').textContent=cur.type==='curated'||cur.type==='in'?`Source: ${cur.source}.`:'This dataset has only one year of data in the record.';
 }
}
/* ---------- dataset loading ---------- */
let loadSeq=0;
// back: returning from the game, so the globe stays as the visitor left it.
async function loadDataset(ds,back){
 stopPlay(); stopRace(); keepError=false; cur=ds; const token=++loadSeq; // a later click supersedes this load
 $('#yearSlider').step=ds.step||1; // survey rounds: the slider only stops on years with data
 labelMap();
 if(!quiz.on){ // the page keeps quiet about the game's maps
  $('#mapTitle').textContent=`${ds.icon} ${ds.label}`; $('#mapSub').textContent=ds.desc;
  $('#sourceNote').textContent='Source: '+ds.source;
  $$('.ds-item').forEach(el=>{const on=el.dataset.id===ds.id;el.classList.toggle('active',on);el.setAttribute('aria-pressed',on)});
  // On small screens the list is a strip: bring the map on show into it.
  const strip=$('#datasetList'), active=strip.querySelector('.active');
  if(active&&narrow.matches)strip.scrollLeft+=active.getBoundingClientRect().left-strip.getBoundingClientRect().left-12;
  if(ds.face&&!chosen&&svg&&!back)faceCountry(ds.face); // Europe's maps open on Europe
 }
  if(ds.type==='points'){
   $('#mapLoading').style.display=P().events.length?'none':'flex';
   const ok=await loadPointRecord(ds);
   if(token!==loadSeq)return;
   $('#mapLoading').style.display='none';
   if(!ok){setStatus('⚠️ Could not load the point record for '+ds.id+'. '+RETRY);PT[ds.id]={events:[],byYear:{},meta:{}}}
   const ys=Object.keys(P().byYear).map(Number).sort((a,b)=>a-b);
   hasTimeline=ys.length>1; setTimelineUI();
   const sl=$('#yearSlider'); sl.min=ys[0]??2000; sl.max=ys[ys.length-1]??2000; year=yearToShow(+sl.min,+sl.max); sl.value=year;
   $('#rangeLabel').textContent=`${sl.min} — ${sl.max}`; $('#yearLabel').textContent=year;
   applyYear();
   if(statusMsg[ds.id])setStatus(statusMsg[ds.id]);
   if(ok)revalidatePoints(ds);
   return;
  }
   if(ds.type==='curated'){
  hasTimeline=false; setTimelineUI();
  const m=new Map();
  Object.entries(CURATED_EXTRA[ds.map]||{}).forEach(([k,v])=>m.set(k,+v));
  cache[ds.id]={'snap':m}; series[ds.id]={}; $('#yearLabel').textContent=ds.snapshot;
  setStatus(`◆ Curated snapshot (${ds.snapshot}) — ${cur.source}`);
  $('#mapLoading').style.display='none'; applyYear(); return;
 }
 $('#mapLoading').style.display=cache[ds.id]?'none':'flex';
 const india=ds.type==='in', ok=await (india?loadIndiaRecord(ds):loadRecord(ds));
 if(token!==loadSeq)return;
 $('#mapLoading').style.display='none';
 if(!ok){setStatus(`⚠️ Could not load the saved record (data/${india?'india/'+ds.rec:'wb/'+ds.id}.json). ${RETRY}`);cache[ds.id]={};series[ds.id]={}}
 const [mn,mx,start=mx]=deriveRange(ds);
 hasTimeline=Object.keys(cache[ds.id]||{}).length>1; setTimelineUI();
 const sl=$('#yearSlider'); sl.min=mn; sl.max=mx; year=yearToShow(mn,mx,start,ds.step||1); sl.value=year; // off-step: e.g. 2021 between NFHS rounds
 $('#rangeLabel').textContent=`${yl(mn)} — ${yl(mx)}`; $('#yearLabel').textContent=yl(year);
 applyYear();
 if(india){if(ok)setStatus(`📦 Saved record${recordMeta[ds.id].builtAt?' · built '+recordMeta[ds.id].builtAt:''} from official statistics — there is no live source to re-check.`);return}
 if(statusMsg[ds.id])setStatus(statusMsg[ds.id]);
 if(ok&&!quiz.on)revalidate(ds); // newer figures don't arrive in the middle of a question
}
// What a screen reader calls the map.
function labelMap(){
 $('#map svg')?.setAttribute('aria-label',quiz.open?'Mystery world map. “Give me a hint” has a clue in words.':`${cur.label} ${view.id==='india'?'map of India by state':'world map'}${quiz.on?'':` — use the ${view.unit} search or the table below to explore by keyboard`}`);
}
let rafQueued=false, shownDs=null;
function scheduleApplyYear(){if(rafQueued)return;rafQueued=true;requestAnimationFrame(()=>{rafQueued=false;applyYear(true)})}
function applyYear(light){
 const c=cache[cur.id];
 if(race.on&&!light)planRace(); // newer figures may have arrived
 $('#map').classList.toggle('steady',!!light||!!playing||race.on||shownDs===cur.id); shownDs=cur.id;
 vals=cur.type==='points'?new Map():isSeries(cur)?(c?.[year]||c?.[String(year)]||new Map()):(c?.snap||new Map());
 buildScale();updateMap();renderPoints();
 if(quiz.on)return; // the rest of the page is put away, and stays as it was
 renderRankings();
 if(!light)renderTable();
 if(race.on)drawRace();else raceButton();
 if(selected&&names[selected])selectCountry(selected,names[selected]);
 else renderCompare();
 if(acted&&!light)syncAddress();
}
function buildScale(){
 const arr=[...vals.values()].filter(v=>v!=null);
 $('#legend').hidden=false;$('#legendLabels').classList.remove('legend-swatches');
 if(cur.type==='points'){colorScale=()=>NODATA;$('#legend').style.background=cur.ptLegendCSS();const lb=cur.ptLegendLabels();$('#legendLabels').innerHTML=`<span>${lb[0]}</span><span>${lb[1]}</span>`;return}
 if(cur.discrete){const cols=cur.discrete;colorScale=v=>v==null?NODATA:(cols[v]??NODATA);
  // Categories get one swatch each — a gradient would blend unrelated colours.
  $('#legend').hidden=true;$('#legendLabels').classList.add('legend-swatches');
  $('#legendLabels').innerHTML=discreteLegend(cur).map(([k,label])=>`<span><i style="background:${cols[k]}"></i>${label}</span>`).join('');return}
 const sc=race.on?race.scale:numberScale(quiz.on?{...cur,color:QUIZ_COLOR}:cur,arr); // one scale for a whole race, so growth shows as colour
 if(!sc){colorScale=()=>NODATA;$('#legend').style.background='none';$('#legendLabels').innerHTML='<span>No data for this view</span>';return}
 colorScale=v=>v==null?NODATA:sc.color(v);
 $('#legend').style.background=`linear-gradient(90deg,${d3.range(0,1.0001,.1).map(t=>sc.color(sc.at(t))).join(',')})`;
 $('#legendLabels').innerHTML=(quiz.open?['Less','More']:legendTicks(sc,cur)).map(t=>`<span>${t}</span>`).join('');
}
// Colours for a map of numbers: color(value), at(0…1) for the legend, and the legend's ticks.
// Also run by scripts/app-config.mjs, so preview pictures match the map.
function numberScale(ds,arr){
 const min=d3.min(arr),max=d3.max(arr); if(min==null)return null;
 // tf maps a value into scale space and inv maps back, so the legend is
 // sampled in the same space the map is coloured in (log legends used to be
 // sampled linearly and showed almost nothing but the darkest colour).
 // Log scales with zeros use log(1+v), so 0 and 1 stay distinguishable.
 let tf=v=>v,inv=t=>t;
 if(ds.log){if(min<=0){tf=v=>Math.log1p(Math.max(0,v));inv=Math.expm1}else{tf=Math.log;inv=Math.exp}}
 // The ends of the scale leave out the most extreme places, which take the end colour and are
 // covered by "or less" and "or more" in the legend (cut). Otherwise a handful of tiny countries
 // would use up half the colours, and the rest of the world would look alike.
 const s=arr.map(tf).sort(d3.ascending); let lo=s[0],hi=s.at(-1),cut=[false,false];
 if(ds.diverging){const a=Math.max(d3.quantile(s,.97),-d3.quantile(s,.03),1e-9);lo=-a;hi=a;cut=[s[0]<lo,s.at(-1)>hi]}
 else if(ds.log){const a=d3.quantile(s,.12),b=d3.quantile(s,.98);if(b>a){cut=[a>lo,b<hi];lo=a;hi=b}}
 // The middle place gets the middle colour; the legend's middle figure moves with it.
 let k=1; if(ds.log&&hi>lo){const m=(d3.median(s)-lo)/(hi-lo);if(m>0&&m<1)k=Math.max(.6,Math.min(2,Math.log(.5)/Math.log(m)))}
 const at=t=>inv(lo+(hi-lo)*Math.pow(t,1/k)), paint=nightRamp(ds.color);
 return {at,cut,color:v=>paint(Math.pow(Math.max(0,Math.min(1,hi===lo?.5:(tf(v)-lo)/(hi-lo))),k)),ticks:hi===lo?[min]:[at(0),at(.5),at(1)]};
}
// On the dark map more is brighter, like city lights, so colours that run from pale to deep are
// turned round. The start of a ramp is skipped where it would melt into the sea (contrast under 2:1).
function nightRamp(color){
 const l=t=>d3.lab(color(t)).l, turned=color!==LOW_HIGH&&l(0)>l(1), at=u=>color(turned?1-Math.pow(u,1.4):u);
 const light=c=>{const {r,g,b}=d3.rgb(c);return [[r,.2126],[g,.7152],[b,.0722]].reduce((sum,[v,w])=>sum+w*(v/255<=.04045?v/255/12.92:Math.pow((v/255+.055)/1.055,2.4)),0)};
 let lo=.08; while(lo<.5&&light(at(lo))+.05<2*(light('#0f1226')+.05))lo+=.02;
 return t=>at(lo+(1-lo)*t);
}
const legendTicks=(sc,ds)=>sc.ticks.map((v,i,all)=>fmt(v,ds)+(i===0&&sc.cut[0]?' or less':i&&i===all.length-1&&sc.cut[1]?' or more':''));
// [key, label] per category, in legend order.
function discreteLegend(ds){return Object.keys(ds.discrete).map(Number).map(k=>[k,fmt(k,ds).replace(/^— /,'')])}
const PT_BASE='#2f3352';
function updateMap(){
 if(!g)return;
 const marked=d=>!quiz.on&&(d.id===selected||(d.id===compare&&cur.type!=='points')); // dot maps have no comparison
 g.selectAll('.country')
  .attr('fill',d=>{if(cur.type==='points')return PT_BASE;const v=vals.get(d.id);return v==null?NODATA:colorScale(v)})
  .classed('sel',marked);
 // Bring the picked places above their neighbours, but never above India, whose official outline stays on top.
 g.selectAll('path.casing').remove();
 let next=g.selectAll('path.country').filter(d=>d.id==='IND').node()||utLayer.node(); const top=next;
 g.selectAll('path.country.sel').nodes().reverse().forEach(n=>{if(n===top)return;if(n.nextSibling!==next)next.parentNode.insertBefore(n,next);next=n});
 // A dark edge under each white outline, or it would be lost between two pale countries.
 g.selectAll('path.country.sel').each(function(){const c=document.createElementNS(this.namespaceURI,'path');c.setAttribute('class','casing');c.setAttribute('d',this.getAttribute('d')||'');this.before(c)});
}
function sortedVals(){return [...vals.entries()].filter(([,v])=>v!=null).map(([iso,v])=>({iso,name:names[iso]||iso,v})).sort((a,b)=>b.v-a.v)}
function renderRankings(){if(cur.type==='points')return renderPointRankings();
 $$('#data th')[1].textContent=view.Unit;$$('#data th')[3].textContent='Year';$('#thMetric').textContent=cur.label+' ('+cur.unit+')';
 const s=sortedVals(), when=isSeries(cur)?'in '+yl(year):'in '+cur.snapshot;
 if(cur.discrete){
  // Categories have no "highest": show how many countries fall in each, and who is in the rarest one.
  const groups=discreteLegend(cur).map(([k,label])=>({k,label,members:s.filter(x=>x.v===k)})).filter(g=>g.members.length).sort((a,b)=>b.members.length-a.members.length);
  const chip=k=>`<i class="chip" style="background:${cur.discrete[k]}"></i>`;
  $$('.rank-col h4')[0].textContent='📊 Breakdown';$$('.rank-col h4')[1].textContent='🔎 Rarest group';
  $('#topList').innerHTML=groups.map(g=>`<li>${chip(g.k)}<b>${g.label}</b> — ${g.members.length}</li>`).join('')||'No data';
  const rare=groups[groups.length-1];
  $('#bottomList').innerHTML=rare?rare.members.slice(0,5).map(x=>`<li><b>${esc(x.name)}</b> — ${rare.label}</li>`).join('')+(rare.members.length>5?`<li>…and ${rare.members.length-5} more</li>`:''):'';
  $('#insight').textContent=groups.length?`Most common: ${groups[0].label} (${groups[0].members.length} of ${s.length} ${view.units} with data, ${when}). Rarest: ${rare.label} (${rare.members.length}). Hatched grey = no data — we never fill gaps with guesses.`:'No data loaded for this view.';
  return}
 $$('.rank-col h4')[0].textContent='🏆 Highest';$$('.rank-col h4')[1].textContent='Lowest (with data)';
 $('#topList').innerHTML=s.slice(0,5).map(x=>`<li><b>${esc(x.name)}</b> — ${fmt(x.v)}</li>`).join('')||'No data';
 $('#bottomList').innerHTML=s.slice(-5).reverse().map(x=>`<li><b>${esc(x.name)}</b> — ${fmt(x.v)}</li>`).join('');
 const top=s[0], partial=s.length<view.partial?(isSeries(cur)?' — ⚠️ partial coverage for this year; try a different year.':` — ⚠️ this snapshot only covers some ${view.units}.`):'.';
 $('#insight').textContent=top?`${top.name} leads on ${cur.label} (${fmt(top.v)} ${when}). ${s.length} ${view.units} have data for this view${partial} Hatched grey = no data reported — we never fill gaps with guesses.`:(isSeries(cur)?'No data loaded for this year. Try another year — many series (especially literacy) are only measured in survey years.':'No data loaded for this snapshot.')}
function renderPointRankings(){const evs=(P().byYear[year])||[];const val=x=>cur.ptVal(x);
 const big=[...evs].sort((a,b)=>val(b)-val(a)).slice(0,5);
 const small=cur.ptSortBottomDesc?[...evs].filter(x=>cur.ptVal2(x)!=null).sort((a,b)=>cur.ptVal2(b)-cur.ptVal2(a)).slice(0,5):[...evs].sort((a,b)=>val(a)-val(b)).slice(0,5);
 $$('.rank-col h4')[0].textContent=cur.ptTopT();$$('.rank-col h4')[1].textContent=cur.ptBotT();
 $$('#data th')[1].textContent=cur.ptHead()[0];$$('#data th')[3].textContent=cur.ptHead()[2];
 $('#thMetric').textContent=cur.ptHead()[1];
 $('#topList').innerHTML=big.map(x=>`<li><b>${cur.ptValFmt(val(x))}</b> — ${cur.ptPlace(x)}</li>`).join('')||('No '+cur.ptCount+' this year');
 $('#bottomList').innerHTML=small.map(x=>`<li><b>${cur.ptSortBottomDesc?cur.ptVal2Fmt(cur.ptVal2(x)):cur.ptValFmt(val(x))}</b> — ${cur.ptPlace(x)}</li>`).join('')||'—';
 $('#insight').textContent=evs.length?`${evs.length} ${cur.ptCount} in ${year}${big[0]?`, top: ${cur.ptValFmt(val(big[0]))} — ${cur.ptPlace(big[0])}`:''}. ${cur.desc} Click a table row to fly to it.`:`No ${cur.ptCount} recorded this year.`}
// On a phone the map is a long way below the top of the explorer, so go to the map itself.
const goExplore=()=>$(narrow.matches?'#map':'#explore').scrollIntoView({behavior:calm.matches?'instant':'smooth'});
function renderTable(){
 const body=$('#tableBody'), row=(attr,cells)=>`<tr ${attr} tabindex="0">${cells.map(c=>`<td>${c}</td>`).join('')}</tr>`;
 if(cur.type==='points'){
  $('#tableSub').textContent='Largest first. Click a row (or press Enter) to fly to it on the map.';
  const evs=[...((P().byYear[year])||[])].sort((a,b)=>cur.ptVal(b)-cur.ptVal(a));
  body.innerHTML=evs.map((x,i)=>row(`data-qid="${esc(x.id)}"`,[i+1,...cur.ptRow(x)])).join('')||`<tr><td colspan="4">No ${cur.ptCount} this year.</td></tr>`;
  $$('#tableBody tr[data-qid]').forEach(tr=>tr.onclick=()=>zoomToPoint(tr.dataset.qid));
  return;
 }
 const order=cur.discrete?Object.keys(cur.discrete).map(Number):null;
 const s=order?sortedVals().sort((a,b)=>order.indexOf(a.v)-order.indexOf(b.v)||a.name.localeCompare(b.name)):sortedVals();
 $('#tableSub').textContent=(order?'Grouped by category.':'Ranked highest-first.')+` Click a row (or press Enter) to spotlight the ${view.unit} on the map.`;
 let rank=0; // equal values share a rank, as in the spotlight
 body.innerHTML=s.map((x,i)=>row(`data-iso="${x.iso}"`,[order||!i||x.v!==s[i-1].v?rank=i+1:rank,`<b>${esc(x.name)}</b> <small>${x.iso}</small>`,`<b>${fmt(x.v)}</b>`,isSeries(cur)?yl(year):cur.snapshot])).join('');
 $$('#tableBody tr[data-iso]').forEach(tr=>tr.onclick=()=>{faceCountry(tr.dataset.iso);chooseCountry(tr.dataset.iso,names[tr.dataset.iso]);if(!narrow.matches)goExplore()});
}
// Keyboard: Enter / Space on a focused table row acts like a click.
$('#tableBody').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[tabindex]')){e.preventDefault();e.target.click()}});
function sparkline(iso){
 const s=(series[cur.id]?.[iso]||[]).sort((a,b)=>a[0]-b[0]);
 if(s.length<2)return `<p class="hint">Timeline unavailable for this ${view.unit} in this dataset (snapshot / single year only).</p>`;
 return sparkSvg(s,'#0e7a5f',d3.extent(s,d=>d[1]))
  +`<div class="kv"><span>${yl(s[0][0])}</span><b>${fmt(s[0][1])}</b></div><div class="kv"><span>${yl(s[s.length-1][0])}</span><b>${fmt(s[s.length-1][1])}</b></div>`;
}

// The "related fact" shows a DIFFERENT dataset that pairs with the current
// one (current dataset id → curated dataset id). Showing the current
// dataset's own value again would just repeat the big number above it.
const RELATED_PAIR={population:'medianAge',birthRate:'medianAge',fertility:'medianAge',lifeExpect:'medianAge',elderly:'medianAge',ageDep:'medianAge',
 coffee:'coffeeProd',coffeeProd:'coffee',tea:'coffee',choco:'coffee',beer:'wine',wine:'beer',olympics:'olympicsPC',olympicsPC:'olympics',
 mammals:'birds',birds:'mammals',amphibians:'reptiles',reptiles:'amphibians',forest:'mammals',protected:'birds',
 volcanoes:'peak',peak:'volcanoes',lakes:'coastline',coastline:'lakes',rainfall:'lakes',landlocked:'coastline',
 languages:'langfam',langfam:'languages',eu:'nato',nato:'eu',democracy:'gov',gov:'democracy',
 commonwealth:'driving',driving:'commonwealth',legal:'commonwealth',renewable:'nuclear',electricity:'nuclear',tourism:'unesco'};
function relatedFact(iso){
 let ds,v,when='';
 if(view.id==='india'){
  // Latest year of the paired India dataset (all India records load with the view).
  ds=INDIA_DATASETS.find(d=>d.id===INDIA_RELATED[cur.id]);
  const s=ds&&[...(series[ds.id]?.[iso]||[])].sort((a,b)=>a[0]-b[0]).pop();
  if(s){v=s[1];when=` (${yl(s[0],ds)})`}
 }else{ds=DATASETS.find(d=>d.id===RELATED_PAIR[cur.id]);v=ds&&CURATED_EXTRA[ds.map]?.[iso]}
 if(v==null)return '';
 const unit=ds.discrete||!unitText(ds)?'':' '+unitText(ds);
 return `<div class="panel-h related">RELATED FACT</div><div class="kv"><span>${ds.icon} ${ds.label}${when}</span><b>${fmt(v,ds)}${unit}</b></div><p class="hint">Source: ${esc(ds.source)} — see Sources.</p>`;
}
function pointPanel(name){
 const evs=(P().byYear[year])||[], big=[...evs].sort((a,b)=>cur.ptVal(b)-cur.ptVal(a))[0];
 $('#detailBody').innerHTML=`<div class="panel-h">YEAR IN ${cur.ptCount.toUpperCase()}</div><h3>${year} • ${evs.length} ${cur.ptCount}</h3>`
  +`<p class="hint">${cur.label} • selected: ${esc(name)}</p><div class="big">${big?cur.ptPanelBig(big):'—'}</div>`
  +`<p>${cur.ptBig}${big?' — '+cur.ptPlace(big):''}</p>${placeLinks(selected)}${pointSpark()}<p class="hint">${cur.desc} Source: ${esc(cur.source)} — see Sources.</p>`;
}
/* ---------- addresses ---------- */
// Every map has its own address: /map/<slug>/ in the World view and /india/<slug>/ in the
// India view, then ?year=1990&country=JPN (or &state=KA). scripts/build-pages.mjs makes a page
// for each. The slug comes from the label, so links break if a label changes: then keep
// the old address with slug:'…' on the dataset. scripts/app-config.mjs also runs these five.
// placePath is the page with everything the site holds on a country or state.
const slugify=t=>t.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,' and ').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const slugOf=ds=>ds.slug||slugify(ds.label);
const mapPath=ds=>`/${ds.type==='in'?'india':'map'}/${slugOf(ds)}/`;
const placePath=iso=>`/${iso.startsWith('IN-')?'state':'country'}/${slugify(names[iso])}/`;
const mapTitle=ds=>`${ds.label}: ${ds.type==='in'?'map of India by state':'world map'} | Maps Mania`;
// chosen = the place the visitor picked (unlike `selected`, which starts on India).
// acted = they have done something: until then the address stays as they opened it.
let chosen=null, acted=false;
const mapLoading=()=>$('#mapLoading').style.display==='flex';
function readAddress(){
 const q=new URLSearchParams(location.search), m=location.pathname.match(/^\/(map|india)\/([^/]+)/);
 const v=(m?m[1]==='india':q.get('view')==='india')?'india':'world'; // ?view=india: links from before maps had addresses
 const y=q.get('year'), p=(q.get(v==='india'?'state':'country')||'').toUpperCase();
 const code=p=>v==='india'&&p?'IN-'+p.replace(/^IN-/,''):p;
 return {view:v,ds:m&&VIEWS[v].datasets.find(d=>slugOf(d)===m[2]),year:/^\d{4}$/.test(y)?+y:null,place:code(p),compare:code((q.get('compare')||'').toUpperCase())};
}
// The year is in the address once it isn't the one the map opens on, so other links keep
// opening on the latest. A link made with Share always has it: it should open on what the sender saw.
function address(forShare){
 const q=new URLSearchParams();
 if(hasTimeline){
  const opensOn=cur.type==='points'?+$('#yearSlider').max:deriveRange(cur)[2];
  if(forShare||picked===year||year!==opensOn)q.set('year',year);
 }
 if(chosen)q.set(view.id==='india'?'state':'country',chosen.replace(/^IN-/,''));
 if(compare&&cur.type!=='points')q.set('compare',compare.replace(/^IN-/,''));
 return mapPath(cur)+(String(q)&&'?'+q);
}
// Chrome on Android shares the page's canonical link, not its address, so that follows too.
// It is untouched until a visitor does something, so search engines see the page's own.
function setCanonical(){
 const l=$('link[rel=canonical]'), q=new URLSearchParams(location.search); if(!l)return;
 [...q.keys()].forEach(k=>{if(!['view','year','country','state','compare'].includes(k))q.delete(k)}); // no tracking tags
 l.href=new URL(location.pathname+(String(q)&&'?'+q),l.href);
}
let addressT;
function syncAddress(){
 clearTimeout(addressT);
 addressT=setTimeout(()=>{ // browsers limit how often the address may change, and a drag changes the year fast
  if(!acted||playing||race.timer||quiz.on||mapLoading())return; // loading, Play, a race and the game all end in another call
  history.replaceState(null,'',address()); document.title=mapTitle(cur); setCanonical();
 },300);
}
function touched(){acted=true;syncAddress()}
document.addEventListener('pointerdown',setCanonical,{once:true});
window.addEventListener('popstate',()=>{if(acted)syncAddress()}); // Back over a #section link: the map on show hasn't changed
async function share(btn){
 const flash=t=>{btn.textContent=t;clearTimeout(btn.resetT);btn.resetT=setTimeout(()=>{btn.textContent='🔗 Share'},2000)};
 if(mapLoading()){flash('⏳ Still loading');return}
 const url=location.origin+address(true);
 const title=[cur.label,chosen&&names[chosen]+(compare&&cur.type!=='points'?' and '+names[compare]:''),hasTimeline&&yl(year)].filter(Boolean).join(', ')+' | Maps Mania';
 if(navigator.share&&matchMedia('(pointer:coarse)').matches){
  try{await navigator.share({title,url});return}catch(e){if(e.name==='AbortError')return} // closed the share sheet
 }
 try{await navigator.clipboard.writeText(url)}catch(e){prompt('Copy this link:',url);return}
 flash('✓ Link copied'); say('Link copied');
}
$$('.share-btn').forEach(b=>b.onclick=()=>share(b));
/* ---------- the spotlight as a card on small screens ---------- */
// Under 1050px there is no room beside the map, so the spotlight is a card at the bottom of
// the screen, over the page (style.css), and the search sits above the map.
const narrow=matchMedia('(max-width:1050px)');
function placeSearch(){
 const box=$('#search'), focused=document.activeElement===box;
 (narrow.matches?$('#searchSlot'):$('.detail')).prepend(box); if(focused)box.focus({preventScroll:true});
}
narrow.addEventListener('change',()=>{placeSearch();if(chosen&&!cardShut)openCard(false,false)}); // turning a tablet keeps the details open
// Where the focus was before the card took it; the timer of a card about to open; closed by the visitor.
let cardFrom=null, cardT, cardShut=false;
const cardOpen=on=>{$('#detailCard').classList.toggle('open',on);document.body.classList.toggle('card-open',on)};
function openCard(focus,scroll=true){
 if(!narrow.matches||quiz.on)return;
 const card=$('#detailCard'), from=document.activeElement; cardShut=false; cardOpen(true); card.scrollTop=0; $('#tooltip').style.opacity=0;
 if(focus){if(from!==document.body&&!card.contains(from))cardFrom=from;card.focus({preventScroll:true})}
 if(!scroll)return;
 // Scroll until the map is between the header and the card; if it is too tall, the picked place.
 const rect=el=>el.getBoundingClientRect(), top=rect($('.nav')).bottom, end=rect(card).top, map=rect($('#map'));
 const fits=map.height<=end-top, el=fits?null:g?.selectAll('.country').filter(d=>d.id===selected).node(), shape=el&&rect(el).width>0||!fits&&spinGoal; // no width: behind the globe
 const mid=map.top+map.height/2, r=!fits&&spinGoal?{top:mid-60,bottom:mid+60}:shape?rect(el):map; // a globe turning to the place will have it in the middle
 if(r.top>=top&&r.bottom<=end)return;
 const by=shape?(r.top+r.bottom)/2-(top+end)/2:map.top-top-Math.min(12,end-top-map.height);
 scrollBy({top:by,behavior:calm.matches?'instant':'smooth'});
}
function closeCard(){
 const had=$('#detailCard').contains(document.activeElement); cardOpen(false); clearTimeout(cardT); cardShut=true;
 // A table row is drawn again when the map changes, so go to the new one. On a phone the
 // search box would bring the keyboard back up, over the map.
 if(had&&cardFrom&&!(cardFrom.id==='search'&&matchMedia('(pointer:coarse)').matches))(cardFrom.isConnected?cardFrom:$(`#tableBody tr[data-iso="${selected}"]`))?.focus({preventScroll:true});
 cardFrom=null;
}
$('#closeCard').onclick=closeCard;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&narrow.matches&&$('#detailCard').classList.contains('open'))closeCard()});
// A visitor's own pick, from the map, the table or the search.
function chooseCountry(iso,name,card=true){
 if(quiz.on)return;
 if(iso===compare)compare=selected; // picked the other one of the pair: they trade places
 chosen=iso;selectCountry(iso,name,true);touched();if(race.on)drawRace();if(card&&!race.timer)openCard(true);
}
/* ---------- compare two places ---------- */
let compare=null; // the second place, beside `selected`
const PAIR=['#2a9fd0','#d9781a']; // told apart with any colour vision, on the panel's dark blue
const seriesOf=iso=>[...(series[cur.id]?.[iso]||[])].sort((a,b)=>a[0]-b[0]);
function setCompare(iso){
 compare=iso; if(iso){chosen=selected;say(`Comparing ${names[selected]} and ${names[iso]}: ${cur.label}`)}
 updateMap();renderCompare();touched();
}
function renderCompare(){
 if(quiz.on)return;
 const box=$('#compare'), input=$('#compareWith'), india=view.id==='india', many=india?'states':'countries';
 box.hidden=cur.type==='points'; if(box.hidden)return; // dots belong to places on the map, not to countries
 $('#compareTitle').textContent=`⚖️ Compare two ${many}`;
 $('#compareFirst').textContent=selected?names[selected]:`Pick a ${india?'state':'country'} on the map first, then a second one here.`;
 $('#comparePick').hidden=!selected; $('#compareClear').hidden=!compare;
 input.placeholder=`Add a ${india?'state':'country'}…`;
 if(document.activeElement!==input){input.value=compare?names[compare]:'';input.classList.remove('nomatch');input.title=''}
 const body=$('#compareBody'); if(!selected||!compare){body.innerHTML='';pairDrawn=null;return}
 const pair=[selected,compare].map((iso,i)=>({name:esc(names[iso]),color:PAIR[i],s:isSeries(cur)?seriesOf(iso):[],v:vals.get(iso)}));
 const years=[...new Set(pair.flatMap(p=>p.s.map(d=>d[0])))].sort((a,b)=>a-b);
 // Only the year on the map changed: move the marker, and leave the chart and an open table alone.
 const key=JSON.stringify([cur.id,body.clientWidth,pair.map(p=>[p.name,p.s])]), chart=hasTimeline&&years.length>1;
 if(chart&&pairDrawn?.key===key){pairDrawn.readout(year);return}
 const table=body.querySelector('details'), open=table?.open, focused=table?.contains(document.activeElement);
 pairDrawn=null;
 if(!chart)return compareOnce(body,pair,years);
 pairDrawn={key,readout:compareChart(body,pair,years)};
 if(open)body.querySelector('details').open=true;
 if(focused)body.querySelector('summary').focus({preventScroll:true});
}
let pairDrawn=null; // the chart on show: what it was drawn from, and how to move its marker
const pairRow=(p,value,bar='')=>`<div class="pair-row"><i style="background:${p.color}"></i><span>${p.name}</span><b>${value}</b>${bar}</div>`;
// One year only: the two values, with bars where a length means something (0 °C isn't "no temperature").
function compareOnce(body,pair,years){
 let why='This map has one year only, so there is no line over time.', when=isSeries(cur)?yl(year):cur.snapshot;
 if(hasTimeline){ // the map has more years, but these two places have one at most
  if(!years.length){body.innerHTML=`<p class="hint">${cur.label}: no figures for either, in any year.</p>`;return}
  when=yl(years[0]); why='The only year with figures here, so there is no line over time.'; pair.forEach(p=>p.v=p.s[0]?.[1]);
 }
 const max=d3.max(pair,p=>p.v), bars=!cur.discrete&&cur.unit!=='°C'&&max>0&&pair.every(p=>p.v==null||p.v>=0);
 body.innerHTML=`<p class="hint">${cur.label}, ${when}. ${why}</p>`
  +pair.map(p=>pairRow(p,`${fmt(p.v)}${p.v==null||cur.discrete?'':` <small>${unitFor(p.v,cur)}</small>`}`,bars?`<div class="pair-bar"><div style="width:${100*(p.v||0)/max}%;background:${p.color}"></div></div>`:'')).join('');
}
// A line each. Years without data are a gap bridged by dashes: the ends are data, the way between isn't.
function compareChart(body,pair,years){
 body.innerHTML=`<svg role="img" aria-label="${cur.label} over time: ${pair.map(p=>p.name).join(' and ')}, ${yl(years[0])} to ${yl(years.at(-1))}. The figures are in the table below."></svg>`
  +`<div id="pairReadout"></div>`
  +`<details><summary>Show the figures</summary><div class="tablewrap"><table><thead><tr><th>Year</th>${pair.map(p=>`<th>${p.name}</th>`).join('')}</tr></thead><tbody>${[...years].reverse().map(y=>`<tr><td>${yl(y)}</td>${pair.map(p=>{const d=p.s.find(d=>d[0]===y);return `<td>${d?fmt(d[1]):'No data'}</td>`}).join('')}</tr>`).join('')}</tbody></table></div></details>`;
 const W=Math.max(260,body.clientWidth||600), H=230, all=pair.flatMap(p=>p.s.map(d=>d[1]));
 const x=d3.scaleLinear().domain([years[0],years.at(-1)]).range([64,W-12]), y=d3.scaleLinear().domain(d3.extent(all)).nice(4).range([H-26,10]);
 let [low,high]=y.domain(); if(low===high){low--;high++}
 if(d3.min(all)>=0)low=Math.max(0,low); if(/^pct/.test(cur.fmt)&&d3.max(all)<=100)high=Math.min(100,high); // no axis to 101%
 y.domain([low,high]);
 const marks=y.ticks(4).filter((v,i,t)=>!i||fmt(v)!==fmt(t[i-1])); // rounded labels can repeat
 const svg=d3.select(body).select('svg').attr('viewBox',`0 0 ${W} ${H}`).attr('height',H);
 const row=svg.selectAll('g').data(marks).join('g').attr('transform',v=>`translate(0,${y(v)})`);
 row.append('line').attr('class','grid').attr('x1',64).attr('x2',W-12);
 row.append('text').attr('x',57).attr('dy','.32em').attr('text-anchor','end').text(v=>fmt(v));
 const ticks=cur.rounds?years:x.ticks(Math.min(7,Math.floor(W/80))).filter(Number.isInteger);
 svg.append('g').selectAll('text').data(ticks).join('text').attr('x',t=>x(t)).attr('y',H-6).attr('text-anchor',t=>x(t)>W-34?'end':'middle').text(t=>yl(t));
 const cross=svg.append('line').attr('class','cross').attr('y1',10).attr('y2',H-26);
 const step=cur.step||1;
 pair.forEach(p=>{
  let solid='',gap='';
  p.s.forEach((d,i)=>{if(!i)return;const a=p.s[i-1],seg=`M${x(a[0])},${y(a[1])}L${x(d[0])},${y(d[1])}`;if(d[0]-a[0]>step)gap+=seg;else solid+=seg});
  svg.append('path').attr('class','gap').attr('d',gap).attr('stroke',p.color);
  svg.append('path').attr('class','line').attr('d',solid).attr('stroke',p.color);
  // A year with no data on either side would be invisible without a dot.
  const alone=p.s.filter((d,i)=>p.s.length<=15||!((i&&d[0]-p.s[i-1][0]<=step)||(i<p.s.length-1&&p.s[i+1][0]-d[0]<=step)));
  svg.append('g').selectAll('circle').data(alone).join('circle').attr('cx',d=>x(d[0])).attr('cy',d=>y(d[1])).attr('r',4).attr('fill',p.color);
 });
 // The readout follows the pointer, and otherwise shows the year on the map.
 const readout=at=>{
  cross.attr('x1',x(at)).attr('x2',x(at)).style('display',at<years[0]||at>years.at(-1)?'none':null);
  $('#pairReadout').innerHTML=`<p class="hint">${cur.label}, ${yl(at)}</p>`+pair.map(p=>{const d=p.s.find(d=>d[0]===at);return pairRow(p,d?`${fmt(d[1])} <small>${unitFor(d[1],cur)}</small>`:'No data')}).join('');
 };
 readout(year);
 svg.on('pointermove pointerdown',e=>{const at=x.invert(d3.pointer(e)[0]);readout(years.reduce((a,b)=>Math.abs(b-at)<Math.abs(a-at)?b:a))}).on('pointerleave',()=>readout(year));
 return readout;
}
// A name that matched nothing doesn't stay beside a chart of someone else.
$('#compareWith').addEventListener('blur',()=>{if(compare&&$('#compareWith').classList.contains('nomatch'))renderCompare()});
$('#compareClear').onclick=()=>{setCompare(null);$('#compareWith').value='';$('#compareWith').focus()};
$('#detailBody').addEventListener('click',e=>{if(!e.target.closest('[data-compare]'))return;closeCard();$('#compare').scrollIntoView({block:'center'});$('#compareWith').focus({preventScroll:true})});
// Under the spotlight: everything on this place, and the chart with another.
const NO_FIGURES=['ATA','CYN','SOL']; // on the map, but in none of the sources: no page of their own
const placeLinks=iso=>NO_FIGURES.includes(iso)?'':`<p class="spot-links"><a href="${placePath(iso)}">📋 All data for ${esc(names[iso])}</a>${cur.type==='points'?'':'<button data-compare>⚖️ Compare</button>'}</p>`;
// Screen-reader announcement for a user's own selection. The region is cleared
// first and refilled a moment later, so choosing the same country again (same
// text) is still read out.
let announceT;
function say(msg){const a=$('#announce');a.textContent='';clearTimeout(announceT);announceT=setTimeout(()=>{a.textContent=msg},100)}
// A unit in words, without the symbol the number already carries: "per person", "labour force".
function unitText(ds){
 const u=ds.fmt==='money'||ds.fmt==='inr'?ds.unit.replace(/^(US\$|₹)\s*/,''):ds.fmt==='pct1'||ds.fmt==='pctfine'?ds.unit.replace(/^%\s*/,''):ds.unit;
 return u.replace(/\s*\/\s*/g,' per ').trim().replace(/\byr\b/g,'year').replace(/\bM people\b/,'million people');
}
// The unit after one value: "1 zones" → "1 zone" (first word of the unit; "species" is the same either way).
function unitFor(v,ds){
 const unit=unitText(ds); if(v!==1||ds.fmt==='pct1'||ds.fmt==='pctfine')return unit;
 return unit.replace(/^(\w+?)(ies|oes|s)\b/,(m,w,end)=>m==='species'?m:w+(end==='ies'?'y':end==='oes'?'o':''));
}
// A value with its unit, read naturally: "40 km", "5.2% labour force", "$2,592 per person".
function spoken(v,ds=cur){
 if(v==null||isNaN(v)||ds.discrete)return fmt(v,ds);
 const unit=unitFor(v,ds);
 let num;
 if(ds.fmt==='compact'||ds.fmt==='money'){
  // Say amounts in words ("1.46 billion", "$30.77 trillion") or in full ("796,682"), never "797k" / "1.46G".
  // The scale is picked after rounding, so 999,999,999 is "1 billion", not "1000 million".
  const r=n=>+(v/n).toFixed(2), sc=[[1e12,'trillion'],[1e9,'billion'],[1e6,'million']].find(([n])=>Math.abs(r(n))>=1);
  num=(ds.fmt==='money'?(v<0?'-$':'$'):'')+(sc?`${Math.abs(r(sc[0]))} ${sc[1]}`:d3.format(',')(Math.round(Math.abs(v))));
  if(ds.fmt!=='money'&&v<0)num='-'+num;
 }else num=fmt(v,ds);
 return unit?`${num} ${unit}`:num;
}
// `announce` is true only for a user's own selection (click, table, search), so a
// screen reader isn't read the whole panel again on every Play step or dataset switch.
function selectCountry(iso,name,announce){
 selected=iso;updateMap();renderCompare(); $('#detailCard').setAttribute('aria-label',`${name||iso}: details`);
 if(cur.type==='points'){pointPanel(name||iso);if(announce)say(`${name||iso}: ${((P().byYear[year])||[]).length} ${cur.ptCount} worldwide in ${year}`);return}
 const v=vals.get(iso), s=sortedVals(), rank=v==null?0:s.filter(x=>x.v>v).length+1, shared=s.filter(x=>x.v===v).length>1;
 const standing=cur.discrete?(v!=null?`• shared by ${s.filter(x=>x.v===v).length} of ${s.length} ${view.units}`:''):(rank?`• Rank #${rank}${shared?' (shared)':''} of ${s.length}`:'');
 const note=cur.type==='in'&&recordMeta[cur.id]?.note?`<p class="hint data-note">ℹ️ ${esc(recordMeta[cur.id].note)}</p>`:'';
 $('#detailBody').innerHTML=`<div class="panel-h">${view.unit.toUpperCase()} SPOTLIGHT</div><h3>${esc(name||iso)}</h3><p class="hint">${iso} • ${isSeries(cur)?yl(year):'Snapshot '+cur.snapshot}${view.id==='world'&&OFF_MAP[iso]?' • too small to draw on this map':''}</p>`
  +`<div class="big">${fmt(v)}</div><p>${cur.label} ${standing}</p>${placeLinks(iso)}${sparkline(iso)}${relatedFact(iso)}${note}`;
 if(announce)say(`${name||iso}: ${cur.label} ${spoken(v)}${standing?', '+standing.replace('• ',''):''}`);
}
// UI build
const cats=['All','People','Health','Economy','Society','Planet','Curiosities']; // a view hides the pills it has no datasets for
$('#catPills').innerHTML=cats.map((c,i)=>`<button class="pill ${i==0?'active':''}" data-cat="${c}" aria-pressed="${i==0}">${c}</button>`).join('');
let curCat='All';
function renderDatasetList(cat=curCat,q=($('#dsSearch')?.value||'').trim().toLowerCase()){
 const all=view.datasets, list=all.filter(d=>(cat==='All'||d.cat===cat)&&(!q||(d.label+' '+d.desc).toLowerCase().includes(q)));
 const multi=d=>d.type==='in'&&Object.keys(cache[d.id]||{}).length>1;
 const badge=d=>`<span class="badge ${d.type==='curated'||(d.type==='in'&&!multi(d))?'cur':''}">${d.type==='wb'?'● Live':d.type==='points'?'● Dots':multi(d)?'● Timeline':'◆ Snap'}</span>`;
 $('#datasetList').innerHTML=list.map(d=>`<button class="ds-item ${d.id===cur.id?'active':''}" data-id="${d.id}" aria-pressed="${d.id===cur.id}"><span class="ic" aria-hidden="true">${d.icon}</span><span><b>${d.label} ${badge(d)}</b><small>${d.desc}</small></span></button>`).join('')
  ||'<p class="hint">No datasets match — clear the filter.</p>';
 $('#dsCount').textContent=`• ${list.length} of ${all.length}`;
 $$('.ds-item').forEach(el=>el.onclick=()=>{loadDataset(clicked=all.find(d=>d.id===el.dataset.id));touched()});
}
$$('#catPills .pill').forEach(p=>p.onclick=()=>{$$('#catPills .pill').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-pressed','false')});p.classList.add('active');p.setAttribute('aria-pressed','true');curCat=p.dataset.cat;renderDatasetList()});
$('#dsSearch').addEventListener('input',()=>renderDatasetList());
// Country search: alias → exact name → ISO code → name prefix → word prefix → substring.
const COUNTRY_ALIAS={
 usa:'USA',us:'USA',america:'USA','united states':'USA',uk:'GBR',britain:'GBR','great britain':'GBR',england:'GBR',
 uae:'ARE',emirates:'ARE',drc:'COD','dr congo':'COD','congo-kinshasa':'COD','republic of the congo':'COG','congo-brazzaville':'COG',
 russia:'RUS',korea:'KOR','south korea':'KOR','north korea':'PRK',czechia:'CZE','ivory coast':'CIV',"cote d'ivoire":'CIV',"côte d'ivoire":'CIV',
 burma:'MMR',holland:'NLD',eswatini:'SWZ',tanzania:'TZA',bahamas:'BHS',serbia:'SRB',macedonia:'MKD','north macedonia':'MKD',
 kosovo:'XKX',palestine:'PSE','west bank':'PSE',gaza:'PSE',vietnam:'VNM',laos:'LAO',syria:'SYR',iran:'IRN',
 'timor-leste':'TLS','türkiye':'TUR',turkiye:'TUR','cabo verde':'CPV',macau:'MAC',curacao:'CUW','sao tome':'STP','sao tome and principe':'STP',
 'virgin islands':'VIR','us virgin islands':'VIR','saint martin':'MAF','sint maarten':'SXM'};
// What the search box can find: the map's shapes, plus the places too small to draw.
const searchable=()=>view.id==='world'?[...geo.features,...Object.entries(OFF_MAP).map(([id,name])=>({id,properties:{name}}))]:geo.features;
// Old names and short forms for the India view; codes like "MH" or "IN-MH" work too.
const STATE_ALIAS={orissa:'IN-OD',pondicherry:'IN-PY',uttaranchal:'IN-UK','j&k':'IN-JK','j & k':'IN-JK',kashmir:'IN-JK',
 andaman:'IN-AN',nicobar:'IN-AN','andaman and nicobar':'IN-AN',dadra:'IN-DH','nagar haveli':'IN-DH',daman:'IN-DH',diu:'IN-DH',dnh:'IN-DH',
 'new delhi':'IN-DL',ncr:'IN-DL','nct of delhi':'IN-DL',bengal:'IN-WB',pondy:'IN-PY'};
function findCountry(raw){
 const q=raw.trim().toLowerCase().replace(/^st\.?\s+/,'saint '), india=view.id==='india', alias=india?STATE_ALIAS:COUNTRY_ALIAS;
 if(!q||!geo)return null;
 const fs=searchable(),nm=f=>f.properties.name.toLowerCase(),byId=id=>fs.find(f=>f.id===id);
 return (alias[q]&&byId(alias[q]))
  ||fs.find(f=>nm(f)===q)
  ||(india?/^(in-)?[a-z]{2}$/.test(q)&&byId('IN-'+q.slice(-2).toUpperCase()):q.length===3&&q!=='chi'&&byId(q.toUpperCase()))
  ||fs.find(f=>nm(f).startsWith(q))
  ||fs.find(f=>nm(f).split(/[\s-]+/).some(w=>w.startsWith(q)))
  ||fs.find(f=>nm(f).includes(q))||null;
}
// Leaving the box by pressing something else also fires "change". The globe must not
// turn then, or the country being pressed moves away from under the pointer.
let pressedAway=false;
document.addEventListener('pointerdown',e=>{pressedAway=e.target.id!=='search'},true);
$('#search').addEventListener('keydown',()=>{pressedAway=false});
function runSearch(e){
 const q=e.target.value.trim(), f=findCountry(q), miss=!!q&&!f;
 e.target.classList.toggle('nomatch',miss);
 e.target.title=miss?`No ${view.unit} matches`:'';
 if(!f)return;
 if(!pressedAway)faceCountry(f.id);
 chooseCountry(f.id,f.properties.name,!pressedAway);
 // The press that left the box must land first: the card would slide in under the finger.
 clearTimeout(cardT);
 if(pressedAway)cardT=setTimeout(()=>{if(selected!==f.id)return;if(performance.now()-turnedAt>500)faceCountry(f.id);if(!race.timer)openCard(false)},400);
}
$('#search').addEventListener('change',runSearch);
// Picked from the suggestion list, or typed in full. Not while a longer name is still
// possible: the card would take the focus at "Niger" from someone typing "Nigeria".
function nameComplete(e){
 const q=e.target.value, all=geo?searchable().map(f=>f.properties.name):[], fromList=!e.inputType||e.inputType==='insertReplacementText';
 return all.includes(q)&&(fromList||!all.some(n=>n!==q&&n.startsWith(q)));
}
$('#search').addEventListener('input',e=>{pressedAway=false;e.target.classList.remove('nomatch');if(nameComplete(e))runSearch(e)});
function runCompare(e){
 const box=e.target, q=box.value.trim(), f=findCountry(q), same=f?.id===selected, miss=!!q&&(!f||same);
 box.classList.toggle('nomatch',miss); box.title=miss?(same?`That is the ${view.unit} already on show`:`No ${view.unit} matches`):'';
 if(miss||(f?.id??null)===compare)return;
 setCompare(f?.id??null); if(f)box.value=names[f.id];
}
$('#compareWith').addEventListener('change',runCompare);
$('#compareWith').addEventListener('input',e=>{e.target.classList.remove('nomatch');if(nameComplete(e))runCompare(e)});
$('#yearSlider').addEventListener('input',e=>{stopPlay();if(race.timer)pauseRace();year=picked=+e.target.value;$('#yearLabel').textContent=yl(year);scheduleApplyYear();touched()});
$('#yearSlider').addEventListener('change',()=>{applyYear();if(race.on)sayRace()});
function showYear(y){const sl=$('#yearSlider');year=y;sl.value=y;$('#yearLabel').textContent=yl(y);applyYear()}
function togglePlay(){
 if(playing){stopPlay();return}
 if(!hasTimeline||mapLoading())return; // still loading: the slider is the last map's
 stopRace(); const sl=$('#yearSlider');
 touched();showYear(picked=+sl.value>=+sl.max?+sl.min:+sl.value); // a pause keeps its year when the dataset changes
 playLabel('⏸','Pause timeline');$('#timelineBar').classList.add('playing');
 playing=setInterval(()=>{const sl=$('#yearSlider'),max=+sl.max;showYear(picked=Math.min(year+(+sl.step||1),max));if(year>=max){stopPlay();picked=null}},700);
}
$('#playBtn').onclick=togglePlay;
$('#latestBtn').onclick=()=>{stopPlay();if(race.timer)pauseRace();touched();picked=null;showYear(+$('#yearSlider').max);if(race.on)sayRace()};
$('#globeBtn').onclick=()=>{
 if(!svg)return;
 setGlobe(wantGlobe=!globeView); if(globeView&&selected)faceCountry(selected);
 try{if(wantGlobe)localStorage.removeItem('mm-flat');else localStorage.setItem('mm-flat','1')}catch(e){}
};
/* ---------- the race ---------- */
// The leading places as bars that overtake each other year by year, under a map that keeps one
// colour scale throughout. The place in the spotlight always runs, whatever its rank.
const race={on:false,timer:null,from:0,to:0,scale:null}, RACE_STEP=520, RACE_ROW=32;
const racePlans=new WeakMap(); // a dataset's figures → its plan; a refresh replaces the figures
// The first and last year of a fair race on this map, or null where there is none.
function racePlan(){
 const c=cache[cur.id]; if(!isSeries(cur)||!hasTimeline||cur.step||cur.diverging||!c)return null; // gains and losses don't race
 if(racePlans.has(c))return racePlans.get(c);
 const [min,,max]=deriveRange(cur), years=d3.range(min,max+1), n=years.map(y=>c[y]?.size||0), full=d3.max(n)*.5;
 let i=n.length; while(i&&n[i-1]>=full)i--; const from=years[i]; let plan=null; // from here on, every year covers enough places
 if(from!=null&&max-from>=7){
  let gone=0; // leaders that drop out for lack of a figure
  for(let y=from;y<max;y++)[...c[y]].sort((a,b)=>b[1]-a[1]).slice(0,5).forEach(([iso])=>{if(!c[y+1].has(iso))gone++});
  const last=[...c[max].values()], top=d3.max(last);
  if(gone<=2&&last.filter(v=>v===top).length<5)plan={from,to:max}; // no race where many share the lead, as with 100% electricity
 }
 racePlans.set(c,plan); return plan;
}
function planRace(){
 const p=racePlan(); if(!p){stopRace();return false}
 const c=cache[cur.id]; Object.assign(race,p,{scale:numberScale(cur,d3.range(p.from,p.to+1).flatMap(y=>[...c[y].values()]))}); return true;
}
function raceButton(){
 const can=race.on||!!racePlan(), game=!race.on&&view.id==='world';
 $('.race').hidden=!can&&!game; $('#raceBtn').hidden=!can; $('#quizBtn').hidden=!game; $('#raceEnd').hidden=$('#raceBars').hidden=!race.on;
 $('#raceBtn').textContent=!race.on?'🏁 Start the race':race.timer?'Pause the race':year>=race.to?'Race again':'Carry on';
}
function raceYear(y){year=y;$('#yearSlider').value=y;$('#yearLabel').textContent=yl(y);applyYear(true)}
function runRace(){
 picked=null; clearInterval(race.timer); if(narrow.matches)closeCard();
 race.timer=setInterval(()=>{if(year<race.to)raceYear(Math.max(year+1,race.from));if(year>=race.to){pauseRace();sayRace()}},RACE_STEP);
 raceButton();
}
function pauseRace(){
 clearInterval(race.timer); race.timer=null; picked=year<race.to?year:null;
 raceButton(); renderTable(); touched();
}
function startRace(){
 if(mapLoading())return; stopPlay(); if(!planRace())return;
 race.on=true; document.body.classList.add('racing'); $('#raceBars').replaceChildren();
 if(selected)faceCountry(selected);
 raceYear(year>=race.to||year<race.from?race.from:year); runRace(); touched(); sayRace(true);
 scrollBy({top:$('.mapwrap').getBoundingClientRect().top-$('.nav').offsetHeight-4,behavior:calm.matches?'instant':'smooth'});
}
function stopRace(){
 if(!race.on)return; clearInterval(race.timer); Object.assign(race,{on:false,timer:null,scale:null});
 document.body.classList.remove('racing'); raceButton();
}
$('#raceBtn').onclick=()=>{
 if(!race.on)startRace(); else if(race.timer){pauseRace();sayRace()} else{if(year>=race.to)raceYear(race.from);runRace();touched()}
};
$('#raceEnd').onclick=()=>{stopRace();picked=null;showYear(deriveRange(cur)[2]);touched();$('#raceBtn').focus({preventScroll:true})};
const RACE_NAMES={USA:'United States',COD:'DR Congo',TZA:'Tanzania',SRB:'Serbia',ARE:'UAE'}; // the long ones
// Said when it starts and stops, not every half second.
function sayRace(start){
 const all=sortedVals(), me=all.find(x=>x.iso===selected), top=all.slice(0,3);
 say(`${start?'The race has started. ':''}${yl(year)}: ${[...top,...(me&&!top.includes(me)?[me]:[])].map(x=>`${raceRank(all,x)} ${x.name}, ${spoken(x.v)}`).join('; ')}`);
}
const raceRank=(all,x)=>all.filter(y=>y.v>x.v).length+1; // equal values share a rank, as in the spotlight
const beside=matchMedia('(max-height:720px) and (min-width:600px) and (max-width:1050px),(max-height:720px) and (min-width:1280px)'); // the bars stand beside the map (style.css)
function drawRace(){
 $('#bigYear').textContent=yl(year); raceButton();
 const n=beside.matches?Math.max(4,Math.min(8,Math.floor((innerHeight-150)/RACE_ROW)-2)):narrow.matches?7:8;
 const all=sortedVals(), rows=all.slice(0,n).map((x,i)=>({...x,row:i,rank:raceRank(all,x)})), mine=all.findIndex(x=>x.iso===selected);
 if(mine>=n)rows.push({...all[mine],row:n,rank:raceRank(all,all[mine])});
 const box=$('#raceBars'), max=all[0]?.v||1, at=row=>`translateY(${row*RACE_ROW}px)`, wide=x=>Math.max(.4,100*x.v/max)+'%';
 box.style.height=(n+1)*RACE_ROW+'px';
 box.setAttribute('aria-label',`${cur.label}, ${yl(year)}: `+rows.map(x=>`${x.rank} ${x.name} ${fmt(x.v)}`).join(', '));
 const old=new Map([...box.children].map(el=>[el.dataset.iso,el]));
 for(const x of rows){
  let el=old.get(x.iso); old.delete(x.iso);
  if(!el){
   el=document.createElement('div'); el.className='racer'; el.dataset.iso=x.iso;
   el.innerHTML=`<i></i><b>${esc(RACE_NAMES[x.iso]||x.name)}</b><em></em><span></span>`;
   el.style.cssText=`opacity:0;transform:${at(n+.6)}`; el.children[2].style.width=wide(x); box.append(el); el.getBoundingClientRect(); // so that it slides in from below
  }
  el.classList.toggle('me',x.iso===selected); el.children[0].textContent=x.rank; el.children[3].textContent=fmt(x.v);
  el.style.opacity=1; el.style.transform=at(x.row); el.children[2].style.width=wide(x);
 }
 for(const el of old.values()){el.style.opacity=0;el.style.transform=at(n+.6);setTimeout(()=>{if(el.style.opacity==='0')el.remove()},500)}
}
/* ---------- guess the map ---------- */
// Five world maps without their names, four answers each. While a question is open nothing on the
// page, in the address or in what a screen reader reads says what the map is: loadDataset() and
// applyYear() draw it and leave the rest of the page alone. It plays on the flat map, where the
// whole pattern shows at once, in one set of colours, because a green map would say "forest".
// Each line is a family of maps that look alike, so an answer never stands beside one of its own family.
const QUIZ=[
 ['gdpCap','internet','lifeExpect','medianAge','co2','fertility','renewable','urban','beer','wine','coffee'],
 ['population','gdp','olympics','nobel','unesco','birds','mammals','reptiles','languages','lakes','coastline'],
 ['forest','rainfall'],['volcanoes','peak'],['temperature'],['density'],['dino'],['tea'],['coffeeProd'],
];
const QUIZ_COLOR=d3.interpolateRgbBasis(['#4b3b86','#a2477f','#ff8a6b','#ffe9b0']), QUIZ_ROUNDS=5;
// open: a question waits for its answer. left: maps not asked yet, so that games differ.
// seen: this game's maps, and the one the visitor came from. last: the game's before it. was: how they left the page.
const quiz={on:false,open:false,seq:0,n:0,score:0,ds:null,left:[],seen:[],last:[],was:null};
const quizDraw=ids=>ids.splice(Math.floor(Math.random()*ids.length),1)[0];
const quizButtons=(...list)=>$('#quizNext').replaceChildren(...list.map(([text,go,main])=>{const b=document.createElement('button');b.textContent=text;b.onclick=go;b.classList.toggle('main',!!main);return b}));
const KEEP_SCROLL=['#datasetList','#catPills','#data .tablewrap']; // lists lose their place when they are put away
function startQuiz(){
 if(quiz.on||view.id!=='world'||!svg||mapLoading())return;
 stopPlay(); stopRace(); if(spinGoal)gRot=[...spinGoal]; stopSpin();
 quiz.was={ds:cur,picked,title:document.title,globe:globeView,gRot:[...gRot],globeK,zoom:d3.zoomTransform(svg.node()),card:$('#detailCard').classList.contains('open'),cardY:$('#detailCard').scrollTop,cardShut,y:scrollY,lists:KEEP_SCROLL.map(s=>[$(s).scrollTop,$(s).scrollLeft])};
 closeCard(); quiz.on=true; document.body.classList.add('quizzing'); $('#quizHead').hidden=$('#quiz').hidden=false;
 document.title='Guess the map | Maps Mania'; setGlobe(false); newGame();
}
function newGame(){
 quiz.n=quiz.score=0; quiz.last=quiz.seen; quiz.seen=[quiz.was.ds.id]; nextQuestion();
}
function nextQuestion(){quiz.n++;return ask()}
async function ask(tries=2){
 const all=QUIZ.flat(), fresh=ids=>ids.filter(id=>!quiz.seen.includes(id)), family=id=>QUIZ.find(f=>f.includes(id)), find=id=>DATASETS.find(d=>d.id===id), token=++quiz.seq;
 quiz.left=fresh(quiz.left); if(!quiz.left.length)quiz.left=fresh(all).filter(id=>!quiz.last.includes(id)); // every map has had its turn: start over
 const id=quizDraw(quiz.left), wrong=[], other=x=>family(x)!==family(id); let rest=fresh(all).filter(other); quiz.seen.push(id);
 while(wrong.length<3){if(!rest.length)rest=all.filter(other);const w=quizDraw(rest);if(!wrong.some(x=>family(x)===family(w)))wrong.push(w)}
 quiz.ds=find(id); quiz.open=true; picked=null; $('#tooltip').style.opacity=0; svg.call(zoomBeh.transform,d3.zoomIdentity);
 $('#quizN').textContent=`Map ${quiz.n} of ${QUIZ_ROUNDS}`; $('#quizQ').textContent='What does this map show?';
 $('#quizOpts').replaceChildren(); $('#quizSay').textContent=''; quizButtons();
 await loadDataset(quiz.ds); if(token!==quiz.seq)return; // they left, or went on
 if(!drawnVals().length){ // it didn't load
  if(tries)return ask(tries-1);
  await leaveQuiz(); keepError=true; setStatus('⚠️ The game stopped because its next map could not load. '+RETRY); return;
 }
 $('#quizOpts').replaceChildren(...d3.shuffle([id,...wrong]).map(find).map(ds=>{const b=document.createElement('button');b.textContent=`${ds.icon} ${ds.label}`;b.dataset.id=ds.id;b.onclick=()=>answer(b);return b}));
 $('#quizSay').textContent='Brighter means more. Hatched means no data.';
 quizButtons(['Give me a hint',hint]); toQuestion();
}
function toQuestion(){
 scrollBy({top:$('#quizHead').getBoundingClientRect().top-$('.nav').getBoundingClientRect().height-6,behavior:'instant'});
 $('#quizQ').focus({preventScroll:true});
}
// Highest first, only the places that can be seen on the map: Bermuda and Malta are drawn, but as less than a dot.
const drawnVals=()=>sortedVals().filter(x=>!OFF_MAP[x.iso]&&!['BMU','MLT'].includes(x.iso));
function hint(){
 const s=drawnVals(), top=s.slice(0,3).map(x=>x.name), tie=s[2].v===s[3].v;
 $('#quizSay').textContent=`${tie?'Among the highest':'Highest'} on this map: ${top.join(', ')}.${s.at(-1).v===s.at(-2).v?'':` Lowest: ${s.at(-1).name}.`}`;
}
// "Highest: China, Nepal, 8,849 m." Many curated lists are rounded or approximate, and say so in their source.
function highest(){
 const s=sortedVals(), same=s.filter(x=>x.v===s[0].v), about=/rounded|approx/.test(cur.source)?'about ':'';
 const v=about?about+spoken(s[0].v).replace('.0 ',' '):/^pct/.test(cur.fmt)?fmt(s[0].v):spoken(s[0].v).replace(/^\d{4,}/,n=>d3.format(',')(n));
 if(same.length>3)return `${same.length} places share the highest figure, ${v}.`;
 return `Highest: ${same.map(x=>x.name+(OFF_MAP[x.iso]?' (too small to draw here)':'')).join(', ')}, ${v}.`;
}
function answer(b){
 if(!quiz.open)return; const ds=quiz.ds, right=b.dataset.id===ds.id, last=quiz.n===QUIZ_ROUNDS;
 quiz.open=false; if(right)quiz.score++;
 $$('#quizOpts button').forEach(x=>{
  x.disabled=true; const mark=x.dataset.id===ds.id?'right':x===b?'wrong':''; if(!mark)return;
  x.classList.add(mark); x.textContent=(mark==='right'?'✓ ':'✕ ')+x.textContent;
 });
 buildScale(); labelMap(); // now with the real figures
 $('#quizSay').textContent=`${right?'Yes, it’s':'No, it’s'} ${ds.label}${isSeries(ds)?` (${yl(year)})`:''}. ${highest()}`; // a snapshot's year is its source's, not always the figures'
 quizButtons([last?'See your score':'Next map',last?endGame:nextQuestion,true],['Open this map',()=>leaveQuiz(true)]);
 const next=$('#quizNext button'); next.setAttribute('aria-describedby','quizSay'); next.focus({preventScroll:true}); // the focus can cut the result short
}
function endGame(){
 $('#quizN').textContent='The end'; $('#quizQ').textContent=`You got ${quiz.score} out of ${QUIZ_ROUNDS}`; $('#quizOpts').replaceChildren();
 $('#quizSay').textContent=['That was a hard set. Play again for five more maps.','One right. Play again for five more maps.','Two right. Play again for five more maps.','More right than wrong. Well read.','Very good, only one missed.','All five. You can read a map.'][quiz.score];
 quizButtons(['Play again',newGame,true]); toQuestion();
}
// Back to the page as they left it, or, with `open`, to the map of the question on show.
async function leaveQuiz(open){
 if(!quiz.on)return; const w=quiz.was, top=$('.mapwrap');
 quiz.on=quiz.open=false; quiz.seq++; $('#tooltip').style.opacity=0;
 document.body.classList.remove('quizzing'); $('#quizHead').hidden=$('#quiz').hidden=true; document.title=w.title;
 picked=open?null:w.picked; gRot=w.gRot; globeK=w.globeK; setGlobe(w.globe); if(!w.globe)svg.call(zoomBeh.transform,w.zoom);
 const load=loadDataset(open?quiz.ds:w.ds,!open), token=loadSeq; await load; if(token!==loadSeq)return; // they have gone on to another map
 KEEP_SCROLL.forEach((s,i)=>{if(!open||s!=='#datasetList')[$(s).scrollTop,$(s).scrollLeft]=w.lists[i]});
 cardShut=w.cardShut; if(w.card&&!open){openCard(false,false);$('#detailCard').scrollTop=w.cardY}
 if(open){touched();say(mapTitle(cur).replace(' | Maps Mania',''))}
 scrollTo({top:open?scrollY+top.getBoundingClientRect().top-$('.nav').offsetHeight-4:w.y,behavior:'instant'});
 $('#quizBtn').focus({preventScroll:true});
}
$('#quizBtn').onclick=startQuiz;
$('#quizEnd').onclick=()=>leaveQuiz();
/* ---------- World ⇄ India ---------- */
// Switching rebuilds the map from the other view's shapes and dataset list.
// `at` comes from the address: the dataset, year and place to open on.
let viewSeq=0, clicked=null; const lastDs={}; // clicked: a dataset picked since the view changed. lastDs: view id -> the dataset last shown there
async function setView(id,at={}){
 const v=VIEWS[id]; if(!v)return;
 if(geo)lastDs[view.id]=cur;
 const token=++viewSeq; stopPlay(); view=v; selected=chosen=compare=null; picked=at.year??null; clicked=null; closeCard();
 stopRace(); stopSpin(); globeK=1; $('#mapCtl').hidden=id!=='world';
 $('#viewTitle').textContent=v.title; $('#explore .sec-head p').textContent=v.lead;
 $('#data .sec-head h2').textContent=v.table;
 const sb=$('#search'); sb.placeholder=v.search; sb.setAttribute('aria-label',v.search.replace(/^🔍\s*|….*$/g,'')); sb.value=''; sb.classList.remove('nomatch');
 $$('#viewSwitch button').forEach(b=>{const on=b.dataset.view===id;b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)});
 // Hide category filters that would come up empty in this view.
 $$('#catPills .pill').forEach(p=>{p.hidden=p.dataset.cat!=='All'&&!v.datasets.some(d=>d.cat===p.dataset.cat)});
 if($(`#catPills .pill[data-cat="${curCat}"]`)?.hidden)$('#catPills .pill[data-cat="All"]').click();
 $('#detailBody').innerHTML=`<div class="panel-h">${v.unit.toUpperCase()} SPOTLIGHT</div>${v.intro}`;
 showMapHint();
 $('#dsSearch').value=''; renderDatasetList();
 $('#mapLoading').style.display='flex';
 // The India map draws its neighbours from the world shapes, so it needs both.
 let gj;
 try{[gj]=await Promise.all([loadGeo(id),id==='india'?loadGeo('world'):null,id==='india'?Promise.all(INDIA_DATASETS.map(loadIndiaRecord)):null])}
 catch(e){
  if(token!==viewSeq)return;
  $('#mapLoading').style.display='none';
  const msg=`⚠️ Could not load the ${v.title.replace(' Explorer','')} map (${e.message}). ${RETRY}`;
  setStatus(msg);
  if(id!=='world')setView('world').then(()=>{keepError=true;setStatus(msg)}); // fall back to the world map
  return;
 }
 if(token!==viewSeq)return;
 geo=gj; names=id==='world'?{...OFF_MAP}:{}; geo.features.forEach(f=>{names[f.id]=f.properties.name});
 $('#countryList').innerHTML=searchable().map(f=>f.properties.name).sort((a,b)=>a.localeCompare(b)).map(n=>`<option value="${esc(n)}">`).join('');
 $('#map svg')?.remove(); svg=null; utLayer=null; drawMap(); openingSpin(at.place);
 renderDatasetList();
 // A dataset clicked in the new list while the map loaded wins; else the one last shown in this view.
 const pick=clicked||at.ds||(v.datasets.includes(lastDs[id])?lastDs[id]:v.datasets.find(d=>d.id===v.first));
 if(names[at.place])chosen=at.place;
 await loadDataset(pick);
 if(token!==viewSeq)return;
 if(selected)return; // picked while the data loaded
 const from=names[at.place]?at.place:v.select?.[0], other=from&&names[at.compare]&&at.compare!==from&&cur.type!=='points';
 if(other)compare=at.compare;
 if(from)selectCountry(from,names[from]);
 if(other)$('#compare').scrollIntoView({block:'center'}); // the comparison is what the link is about
 else if(chosen)openCard(false);
}
$$('#viewSwitch button').forEach(b=>b.onclick=()=>{if(b.dataset.view!==view.id)setView(b.dataset.view).then(touched)});
// init
placeSearch();
{const {view:v,...at}=readAddress();setView(v,at)}
