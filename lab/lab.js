/* DESIGN PREVIEW, not for merging. Loaded after app.js; wraps a few of its functions.
   "today" leaves the site exactly as it is. */
{
const root=document.documentElement, $id=i=>document.getElementById(i), calm=matchMedia('(prefers-reduced-motion:reduce)');
const LOOKS={
 today:{name:'Today'},
 chart:{name:'Sea chart',fonts:'Besley:wght@500;700&family=Archivo:wght@400;600;700;800',sea:'#e6f2f7',ramp:['#f3c9de','#a3156f','#3b0a35']},
 night:{name:'Night globe',fonts:'Red+Hat+Display:wght@700;800&family=Red+Hat+Text:wght@400;600;700',sea:'#0f1226',dark:true,ramp:['#4b3b86','#a2477f','#ff8a6b','#ffe9b0']},
 play:{name:'Game board',fonts:'Baloo+2:wght@700;800&family=Mukta:wght@400;600;700;800',sea:'#c4eef2',ramp:['#ffd98a','#ee7434','#7b1d5b']}};
let look='today', opened=false, labGlobe=false, spin=0;
const L=()=>look==='today'?null:LOOKS[look];
const race={on:false,timer:null,from:0,to:0,pool:null}, quiz={on:false};
// Fixed text and controls
$('.mapwrap').insertAdjacentHTML('beforeend',`<div class="labGo"><button id="goRace">Start the race</button><button id="goQuiz" class="two">Guess the map</button><button id="goAny" class="two">Surprise me</button><button id="endRace" class="two">Close the race</button></div>
<p id="labFact" role="status"></p><div id="labRace" role="img"></div>
<div id="quizQ"><h2 tabindex="-1">What does this map show?</h2><span id="quizN"></span></div><div id="quiz"><div class="opts"></div><p role="status"></p><div class="row"></div></div>`);
$('#map').insertAdjacentHTML('beforeend','<div id="bigYear" aria-hidden="true"></div>');
document.body.insertAdjacentHTML('beforeend',`<div id="labBar" role="group" aria-label="Preview: choose a look">${Object.entries(LOOKS).map(([k,v])=>`<button data-look="${k}">${v.name}</button>`).join('')}<button class="rev">Review</button></div>`);

/* ---------- data colours that suit each sea ---------- */
const lum=c=>d3.lab(c).l, dE=(a,b)=>{const x=d3.lab(a),y=d3.lab(b);return Math.hypot(x.l-y.l,x.a-y.a,x.b-y.b)};
// Orange to teal in place of red to green, which about 1 man in 12 can't tell apart.
const twoWay=d3.interpolateRgbBasis(['#a63a1c','#ec9152','#f8e3b0','#6cb49b','#0b6660']);
const memo=new Map();
function ramp(color){
 const key=look; if(!memo.has(key))memo.set(key,new Map()); const m=memo.get(key); if(m.has(color))return m.get(color);
 let f;
 if(color===d3.interpolateRdYlGn)f=twoWay;
 else{
  // At night more is brighter, as with city lights. By day the palest steps are skipped where they would melt into the sea.
  const g=L().dark&&lum(color(0))>lum(color(1))?t=>color(1-Math.pow(t,1.4)):color; let lo=L().dark?.08:.16;
  if(!L().dark)for(let t=.7;t>=.16;t-=.02)if(dE(g(t),L().sea)<15){lo=t+.02;break}
  f=t=>g(lo+(1-lo)*t);
 }
 m.set(color,f); return f;
}
const scale0=numberScale;
numberScale=function(ds,arr){
 if(!L())return scale0(ds,arr);
 if(race.on&&race.pool)arr=race.pool; // one scale for the whole race, so growth shows as colour
 const min=d3.min(arr),max=d3.max(arr); if(min==null)return null;
 let tf=v=>v,inv=t=>t;
 if(ds.log){if(min<=0){tf=v=>Math.log1p(Math.max(0,v));inv=Math.expm1}else{tf=Math.log;inv=Math.exp}}
 const s=arr.map(tf).sort(d3.ascending); let lo=s[0],hi=s.at(-1),cut=[false,false];
 if(ds.diverging){const a=Math.max(d3.quantile(s,.97),-d3.quantile(s,.03),1e-9);lo=-a;hi=a;cut=[s[0]<lo,s.at(-1)>hi]}
 else if(ds.log){ // a handful of tiny places no longer use up half the colours
  const a=d3.quantile(s,.12),b=d3.quantile(s,.98); if(b>a){cut=[a>lo,b<hi];lo=a;hi=b}}
 // The middle place gets the middle colour, so a map isn't nearly all one shade. The legend's middle figure moves with it.
 let k=1; if(ds.log&&hi>lo){const m=(d3.median(s)-lo)/(hi-lo); if(m>0&&m<1)k=Math.max(.6,Math.min(2,Math.log(.5)/Math.log(m)))}
 const at=t=>inv(lo+(hi-lo)*Math.pow(t,1/k)), f=quiz.on?d3.interpolateRgbBasis(L().ramp):ramp(ds.color);
 return {at,cut,color:v=>f(Math.pow(Math.max(0,Math.min(1,hi===lo?.5:(tf(v)-lo)/(hi-lo))),k)),ticks:hi===lo?[min]:[at(0),at(.5),at(1)]};
};
const NON_MEMBER={chart:'#e3cc8d',play:'#dcc488'}; // the site's pale blue for "not a member" is too close to a pale sea
const build0=buildScale;
buildScale=function(){
 const keep=cur.discrete, swap=NON_MEMBER[look];
 if(keep&&swap)cur.discrete=Object.fromEntries(Object.entries(keep).map(([k,c])=>[k,c==='#dbeafe'?swap:c]));
 build0(); const cols=cur.discrete; if(keep&&swap){colorScale=v=>v==null?NODATA:(cols[v]??NODATA);cur.discrete=keep}
 if(!L()||cur.discrete||cur.type==='points')return;
 const sc=numberScale(cur,[...vals.values()].filter(v=>v!=null)), lab=$$('#legendLabels span'); if(!sc||lab.length<3)return;
 if(quiz.on){lab[0].textContent='Low';lab[1].textContent='';lab[2].textContent='High';return}
 if(sc.cut[0])lab[0].textContent+=' or less'; if(sc.cut[1])lab[2].textContent+=' or more';
};
const upd0=updateMap;
updateMap=function(){
 upd0(); if(!g)return; $('#map').classList.toggle('pts',cur.type==='points');
 // The site sets the outline of the picked place as an attribute, which its own style sheet overrules, so it never shows.
 const shown=g.selectAll('path.country').classed('sel',d=>!!L()&&!quiz.on&&(d.id===selected||(d.id===compare&&cur.type!=='points')));
 if(!L())return;
 // Bring it above its neighbours, but never above India, whose official outline has to stay on top.
 const last=g.selectAll('path.country').filter(d=>d.id==='IND').node();
 const before=last||utLayer?.node();
 shown.filter('.sel').each(function(){if(before&&this!==before&&this.nextSibling!==before)before.parentNode.insertBefore(this,before)});
};
const fit0=fitProjection;
fitProjection=function(turning){
 fit0(turning); if(!svg)return;
 if(turning===true){g.selectAll('.coast').remove();return}
 g.selectAll('.coast').remove();
 if(look==='chart'&&!globeView){
  const d=path({type:'FeatureCollection',features:view.id==='india'?[...neighbours(),...geo.features]:geo.features});
  for(const c of ['a','b'])g.insert('path','.context').attr('class','coast '+c).attr('d',d);
 }
 if(L())g.selectAll('path.country').style('--d',d=>{const x=path.centroid(d)[0];return isFinite(x)?Math.round(380*x/mapW)+'ms':'0ms'});
};
const load0=loadDataset;
loadDataset=async function(ds){
 stopRace(); $('#labFact').classList.remove('on'); $('#map').classList.remove('steady');
 await load0(ds); goButtons(); if(!opened&&L()){opened=true;opening()}
};
const apply0=applyYear;
applyYear=function(light){apply0(light);if(race.on)drawRace()};
const sync0=syncAddress; syncAddress=function(){if(!quiz.on&&!window.LAB_STATIC)sync0()};
const choose0=chooseCountry;
chooseCountry=function(...a){
 choose0(...a); if(!L())return; if(race.on)drawRace();
 const el=g.selectAll('.country.sel').classed('hit',false); requestAnimationFrame(()=>el.classed('hit',true));
};
const view0=setView; setView=function(...a){leaveQuiz(false);stopRace();labGlobe=false;cancelAnimationFrame(spin);return view0(...a)};
$$('#viewSwitch button').forEach(b=>b.addEventListener('click',()=>setTimeout(goButtons,0)));
const range0=()=>{$('#map').classList.add('steady');if(race.on)pauseRace()};
$('#yearSlider').addEventListener('input',range0);
const toggle0=togglePlay; togglePlay=function(){$('#map').classList.add('steady');stopRace();toggle0()};
$('#playBtn2').onclick=()=>togglePlay();

/* ---------- opening moment ---------- */
function opening(){
 if(quiz.on||view.id!=='world')return;
 if(look==='night'){
  if(!globeView){labGlobe=true;setGlobe(true)}
  const f=geo.features.find(f=>f.id===(selected||'IND')), [lon,lat]=anchorOf(f), to=[-lon,-lat*.7]; cancelAnimationFrame(spin);
  if(calm.matches){gRot=to;fitProjection(true);return}
  const t0=performance.now(), ms=2600; const step=t=>{const k=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-k,3);gRot=[to[0]+200*(1-e),to[1]];fitProjection(true);if(k<1&&globeView)spin=requestAnimationFrame(step)};
  spin=requestAnimationFrame(step);
 }else if(!calm.matches){ // the colours sweep in from the west
  const p=g.selectAll('path.country'); p.style('transition','none').style('fill','var(--land)'); p.node().getBoundingClientRect(); p.style('transition',null).style('fill',null);
 }
}
$('#map').addEventListener('pointerdown',()=>cancelAnimationFrame(spin),true);

/* ---------- the race ---------- */
function racePlan(){
 if(!isSeries(cur)||cur.diverging||cur.step||!hasTimeline)return null;
 const c=cache[cur.id]||{}, [mn,,mx]=deriveRange(cur), ys=d3.range(mn,mx+1), n=ys.map(y=>c[y]?.size||0), top=d3.max(n);
 let i=n.length; while(i&&n[i-1]>=top*.5)i--; const from=ys[i]; // from here on, every year covers enough places to be fair
 return from!=null&&mx-from>=7?{from,to:mx}:null;
}
function goButtons(){
 const p=racePlan(), b=$id('goRace'); b.setAttribute('aria-disabled',!p); if(!race.on)b.textContent='Start the race';
 b.title=p?'':'This map has too few years for a race'; $id('goQuiz').hidden=view.id!=='world';
}
function startRace(){
 const p=racePlan(); if(!p||mapLoading()){fact(p?'Still loading.':'This map has too few years for a race. Try Population, GDP or CO₂ per Capita.');return}
 stopPlay(); cancelAnimationFrame(spin); const c=cache[cur.id]; Object.assign(race,p,{on:true,pool:d3.range(p.from,p.to+1).flatMap(y=>[...(c[y]?.values()||[])])});
 root.classList.add('racing'); $('#map').classList.add('steady'); $id('labRace').replaceChildren(); if(narrow.matches)closeCard();
 setYear(year>=race.to||year<race.from?race.from:year); runRace(); $('.mapwrap').scrollIntoView({block:'start',behavior:calm.matches?'instant':'smooth'});
}
const setYear=y=>{year=y;$('#yearSlider').value=y;$('#yearLabel').textContent=yl(y);applyYear(true)};
function runRace(){
 clearInterval(race.timer); $id('goRace').textContent='Pause the race';
 race.timer=setInterval(()=>{if(year>=race.to){pauseRace(true);return}setYear(year+1)},520);
}
function pauseRace(done){clearInterval(race.timer);race.timer=null;$id('goRace').textContent=done?'Race again':'Carry on'; if(done){picked=null;renderTable()}}
function stopRace(){if(!race.on)return;clearInterval(race.timer);race.timer=null;race.on=false;race.pool=null;root.classList.remove('racing');$id('goRace').textContent='Start the race'}
$id('goRace').onclick=()=>{if(!race.on)startRace();else if(race.timer)pauseRace();else{if(year>=race.to)setYear(race.from);runRace()}};
$id('endRace').onclick=()=>{stopRace();picked=null;setYear(+$('#yearSlider').max);renderTable();$id('goRace').focus({preventScroll:true})};
const SHORT={USA:'United States',COD:'DR Congo',TZA:'Tanzania',SRB:'Serbia',ARE:'UAE'};
function drawRace(){
 $id('bigYear').textContent=yl(year);
 const all=sortedVals(), n=narrow.matches?7:8, rows=all.slice(0,n).map((x,i)=>({...x,i,rank:i+1})), mine=all.findIndex(x=>x.iso===selected);
 if(mine>=n)rows.push({...all[mine],i:n,rank:mine+1}); // your country always runs, whatever its place
 const box=$id('labRace'), max=all[0]?.v||1, H=32; box.style.height=(n+1)*H+'px';
 box.setAttribute('aria-label',`${cur.label}, ${yl(year)}: `+rows.map(x=>`${x.rank} ${x.name} ${fmt(x.v)}`).join(', '));
 const old=new Map([...box.children].map(e=>[e.dataset.iso,e]));
 for(const x of rows){
  let e=old.get(x.iso); old.delete(x.iso);
  if(!e){e=document.createElement('div');e.className='rr';e.dataset.iso=x.iso;e.innerHTML='<i></i><b></b><em></em><span></span>';e.children[1].textContent=SHORT[x.iso]||x.name;e.style.opacity=0;e.style.transform=`translateY(${(n+.6)*H}px)`;e.children[2].style.width=`${Math.max(.4,100*x.v/max)}%`;box.append(e);e.getBoundingClientRect()}
  e.style.opacity=1; e.classList.toggle('me',x.iso===selected); e.children[0].textContent=x.rank; e.children[3].textContent=fmt(x.v);
  e.style.transform=`translateY(${x.i*H}px)`; e.children[2].style.width=`${Math.max(.4,100*x.v/max)}%`;
 }
 for(const e of old.values()){e.style.opacity=0;e.style.transform=`translateY(${(n+.6)*H}px)`;const k=e;clearTimeout(k.t);k.t=setTimeout(()=>{if(k.style.opacity==='0')k.remove()},500)}
}

/* ---------- surprise me ---------- */
function fact(t){const f=$id('labFact');f.textContent=t;f.classList.add('on')}
const HEAVY=/Violence|childMarriage|deathRate|undernourish|maternal|childMort|in-(hindu|muslim|christian|sikh|buddhist)/; // not for a playful button
$id('goAny').onclick=async()=>{
 const pool=view.datasets.filter(d=>d.id!==cur.id&&d.type!=='points'&&!d.discrete&&!HEAVY.test(d.id)), ds=pool[Math.floor(Math.random()*pool.length)];
 picked=null; clicked=ds; await loadDataset(ds); if(cur!==ds)return; touched();
 const s=sortedVals(), when=isSeries(ds)?yl(year):ds.snapshot; if(!s.length)return;
 const me=s.findIndex(x=>x.iso===selected), tail=me>0?` ${names[selected]} is number ${s.filter(x=>x.v>s[me].v).length+1} of ${s.length}, with ${spoken(s[me].v)}.`:'';
 fact(`${ds.icon} ${ds.label}, ${when}: ${s[0].name} is highest, with ${spoken(s[0].v)}.${tail}`);
};

/* ---------- guess the map ---------- */
// id: group. The wrong answers never come from the right one's group, because those maps look alike.
const POOL={gdpCap:'rich',internet:'rich',lifeExpect:'rich',medianAge:'rich',co2:'rich',fertility:'rich',urban:'rich',beer:'rich',wine:'rich',choco:'rich',coffee:'rich',
 forest:'trees',rainfall:'wet',temperature:'heat',tea:'tea',languages:'lang',volcanoes:'rim',peak:'rim',lakes:'lake',coastline:'coast',nuclear:'reactor',dino:'dino',
 olympics:'size',nobel:'size',unesco:'size',population:'size',density:'dens',timezones:'zones',driving:'side',coffeeProd:'grow',military:'arms',birds:'wild',reptiles:'wild'};
const pickOne=a=>a.splice(Math.floor(Math.random()*a.length),1)[0], ROUNDS=5;
async function startQuiz(){
 if(view.id!=='world'||mapLoading())return; stopPlay();stopRace();cancelAnimationFrame(spin);closeCard();
 quiz.back=cur; quiz.wasGlobe=globeView; quiz.on=true; quiz.n=0; quiz.score=0; quiz.left=Object.keys(POOL); root.classList.add('quizzing'); if(globeView)setGlobe(false); updateMap(); await nextQ();
}
async function nextQ(){
 const id=pickOne(quiz.left), ds=DATASETS.find(d=>d.id===id), groups=new Set([POOL[id]]), rest=Object.keys(POOL), wrong=[];
 while(wrong.length<3){const w=pickOne(rest); if(w===id||groups.has(POOL[w]))continue; groups.add(POOL[w]); wrong.push(DATASETS.find(d=>d.id===w))}
 quiz.ds=ds; quiz.n++; quiz.hint=false; picked=null; $('#quizN').textContent=`${quiz.n} of ${ROUNDS}`; $('#quizQ h2').textContent='What does this map show?';
 $('#quiz .opts').replaceChildren(); $('#quiz p').textContent=''; $('#quiz .row').replaceChildren();
 await loadDataset(ds); if(!quiz.on||quiz.ds!==ds)return;
 $('#map svg').setAttribute('aria-label','Mystery world map. Press Give me a hint for a clue in words.');
 for(const d of d3.shuffle([ds,...wrong])){const b=document.createElement('button');b.textContent=`${d.icon} ${d.label}`;b.dataset.id=d.id;b.onclick=()=>answer(b);$('#quiz .opts').append(b)}
 $('#quiz p').textContent=ds.discrete?'Two colours, two groups of countries.':L().dark?'Brighter means more.':'Darker means more.';
 rowBtns(['Give me a hint',hint],['Leave the game',()=>leaveQuiz()]);
 $('#quizQ').scrollIntoView({block:'start',behavior:'instant'}); scrollBy(0,-$('.nav').offsetHeight-8); $('#quizQ h2').focus({preventScroll:true});
}
const rowBtns=(...bs)=>$('#quiz .row').replaceChildren(...bs.map(([t,f,go])=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;if(go)b.className='go';return b}));
function ends(){const s=sortedVals().filter(x=>geo.features.some(f=>f.id===x.iso));return s}
function hint(){
 const s=ends(), ds=quiz.ds; if(!s.length)return;
 $('#quiz p').textContent=ds.discrete?`${names.IND}, ${names.JPN} and ${names.GBR} are in one group; ${names.USA} and ${names.FRA} are in the other.`:`Highest: ${s.slice(0,3).map(x=>x.name).join(', ')}. ${s.at(-1).v===s.at(-2).v?'':`Lowest: ${s.at(-1).name}.`}`;
}
function answer(b){
 const ok=b.dataset.id===quiz.ds.id, s=ends(), ds=quiz.ds; if(ok)quiz.score++;
 $$('#quiz .opts button').forEach(x=>{x.disabled=true;if(x.dataset.id===ds.id){x.className='right';x.textContent='✓ '+x.textContent}else if(x===b){x.className='wrong';x.textContent='✕ '+x.textContent}});
 const more=ds.discrete?ds.desc+'.':`${s[0].name} is highest, with ${spoken(s[0].v,ds)}.`;
 $('#quiz p').textContent=`${ok?'Yes.':'It’s '+ds.label+'.'} ${more}`;
 rowBtns([quiz.n<ROUNDS?'Next map':'See your score',quiz.n<ROUNDS?nextQ:endQuiz,true],['Open this map',()=>{quiz.back=ds;leaveQuiz()}]); $('#quiz .go').focus({preventScroll:true});
}
function endQuiz(){
 $('#quizQ h2').textContent=`${quiz.score} out of ${ROUNDS}`; $('#quizN').textContent=''; $('#quiz .opts').replaceChildren();
 $('#quiz p').textContent=['Tough maps. The next five will be different.','One for the board. The next five will be different.','Two right. The next five will be different.','Good reading of the map.','Very good. One away from all five.','All five. You can read a map.'][quiz.score];
 rowBtns(['Play again',()=>{quiz.on=false;quiz.on=true;quiz.n=0;quiz.score=0;if(quiz.left.length<ROUNDS)quiz.left=Object.keys(POOL);nextQ()},true],['Back to the maps',()=>leaveQuiz()]);
}
async function leaveQuiz(reload=true){
 if(!quiz.on)return; quiz.on=false; root.classList.remove('quizzing'); if(!reload)return;
 if(quiz.wasGlobe)setGlobe(true); await loadDataset(quiz.back); $id('goQuiz').focus({preventScroll:true});
}
$id('goQuiz').onclick=startQuiz;

/* ---------- switching looks ---------- */
const fontsIn=new Set();
function setLook(k){
 if(!LOOKS[k])k='night'; leaveQuiz(false); stopRace(); stopPlay(); cancelAnimationFrame(spin); look=k; const l=L();
 if(l&&!fontsIn.has(k)){fontsIn.add(k);const e=document.createElement('link');e.rel='stylesheet';e.href=`https://fonts.googleapis.com/css2?family=${l.fonts}&display=swap`;document.head.append(e)}
 root.classList.toggle('lab',!!l); root.dataset.look=k; $id('themeLink').disabled=!!l;
 $$('#labBar [data-look]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.look===k));
 try{history.replaceState(null,'',location.pathname+location.search+'#'+k)}catch(e){}
 if(!svg||!cache[cur.id])return; // still loading: the first dataset draws itself
 if(labGlobe&&globeView&&k!=='night'){labGlobe=false;setGlobe(false)}
 fitProjection(); applyYear(); goButtons(); opened=!!l; if(l)opening();
}
$('#labBar').addEventListener('click',e=>{const k=e.target.closest('button[data-look]')?.dataset.look; if(k)setLook(k); else if(e.target.closest('.rev'))$id('labSheet')?.showModal()});
if(window.LAB_STATIC){ // the private copy: no address changes, no live checks, and links lead to the real site
 const SITE='https://maps-mania.k4tech.in'; revalidate=async ds=>setDsStatus(ds,'📦 Saved record. This preview does not check for newer figures.'); revalidatePoints=async()=>{};
 readAddress=()=>({view:'world',ds:null,year:null,place:'',compare:''});
 share=async btn=>{const t=btn.textContent;try{await navigator.clipboard.writeText(SITE+address(true));btn.textContent='✓ Link copied'}catch(e){btn.textContent='Could not copy'}setTimeout(()=>{btn.textContent=t},2000)};
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="/"]');if(a){a.href=SITE+a.getAttribute('href');a.target='_blank';a.rel='noopener'}},true);
}
setLook(LOOKS[location.hash.slice(1)]?location.hash.slice(1):new URLSearchParams(location.search).get('look')||'night');
window.LAB={setLook,race,quiz,startQuiz,async tryRace(){if(view.id!=='world')return startRace();if(!racePlan()||cur.id!=='population'){const p=DATASETS[0];clicked=p;await loadDataset(p)}if(selected!=='IND')selectCountry('IND',names.IND);startRace()}};
}
