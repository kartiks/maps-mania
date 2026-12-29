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
const race={on:false,timer:null,from:0,to:0,year:0,scale:null}, quiz={on:false};
// Fixed text and controls
$('.mapwrap').insertAdjacentHTML('beforeend',`<div class="labGo"><button id="goRace">Start the race</button><button id="goQuiz" class="two">Guess the map</button><button id="goAny" class="two">Surprise me</button><button id="endRace" class="two">Close the race</button></div>
<p id="labFact"></p><div id="labRace" role="img"></div>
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
 if(race.on)return race.scale; // one scale for the whole race, so growth shows as colour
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
// Colours of the site's yes-or-no maps that don't suit a look: its pale "not a member" melts into a pale sea and glares at night.
const SWAP={chart:{'#dbeafe':'#e3cc8d'},play:{'#dbeafe':'#dcc488'},night:{'#dbeafe':'#5d6290','#1d4ed8':'#8fb3ff','#93c5fd':'#d9b8ff','#0e7a5f':'#ffd08a','#475569':'#d3d7f5','#b45309':'#ff9a6a'}};
function swapped(f){
 const keep=cur.discrete, sw=SWAP[look]; if(!keep||!sw)return f();
 cur.discrete=Object.fromEntries(Object.entries(keep).map(([k,c])=>[k,sw[c]||c])); try{f()}finally{cur.discrete=keep}
}
const rank0=renderRankings; renderRankings=function(){swapped(rank0)};
const build0=buildScale;
buildScale=function(){
 swapped(build0); if(!L())return;
 if(cur.type==='points'){const c=SWAP[look][cur.ptLegendCSS()];if(c)$('#legend').style.background=c;return}
 if(cur.discrete)return;
 const sc=numberScale(cur,[...vals.values()].filter(v=>v!=null)), lab=$$('#legendLabels span'); if(!sc||lab.length<3)return;
 if(quiz.on){lab[0].textContent='Low';lab[1].textContent='';lab[2].textContent='High';return}
 if(sc.cut[0])lab[0].textContent+=' or less'; if(sc.cut[1])lab[2].textContent+=' or more';
};
const points0=renderPoints;
renderPoints=function(){points0();if(L()&&cur.type==='points')dotLayer?.selectAll('circle').attr('fill',d=>{const c=cur.ptColor(d);return SWAP[look][c]||c})};
const upd0=updateMap;
updateMap=function(){
 upd0(); if(!g)return; $('#map').classList.toggle('pts',cur.type==='points');
 // The site sets the outline of the picked place as an attribute, which its own style sheet overrules, so it never shows.
 g.selectAll('.country').classed('sel',d=>!!L()&&!quiz.on&&(d.id===selected||(d.id===compare&&cur.type!=='points')));
 if(!L())return;
 // Bring it above its neighbours, but never above India, whose official outline has to stay on top.
 let next=g.selectAll('path.country').filter(d=>d.id==='IND').node()||utLayer?.node(); const stop=next;
 g.selectAll('path.country.sel').nodes().reverse().forEach(n=>{if(n===stop)return;if(n.nextSibling!==next)next.parentNode.insertBefore(n,next);next=n});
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
 await load0(ds); goButtons();
 if(narrow.matches){const list=$('#datasetList'),on=list.querySelector('.active');if(on)list.scrollLeft+=on.getBoundingClientRect().left-list.getBoundingClientRect().left-12}
 if(!opened&&L()&&!quiz.on){opened=true;setTimeout(opening)} // after setView has marked the place in the address
};
const apply0=applyYear;
applyYear=function(light){
 if(race.on&&!light&&year!==race.year){ // newer figures arrived from the World Bank: they must not move the race
  year=race.year;$('#yearSlider').value=year;$('#yearLabel').textContent=yl(year);
  const p=racePlan();if(p.from!=null){race.to=p.to;race.scale=raceScale(p)}
 }
 apply0(light);if(race.on)drawRace()};
const sync0=syncAddress; syncAddress=function(){if(!quiz.on&&!window.LAB_STATIC)sync0()};
const choose0=chooseCountry;
chooseCountry=function(...a){
 if(L())cancelAnimationFrame(spin); choose0(...a); if(!L())return; if(race.on)drawRace();
 const el=g.selectAll('.country.sel').classed('hit',false); requestAnimationFrame(()=>el.classed('hit',true));
};
const view0=setView; setView=function(...a){leaveQuiz(false);stopRace();labGlobe=false;opened=false;cancelAnimationFrame(spin);return view0(...a)};
// Anything the visitor does with the globe ends the opening spin.
const face0=faceCountry; faceCountry=function(iso){cancelAnimationFrame(spin);face0(iso)};
const globe0=setGlobe; setGlobe=function(on){cancelAnimationFrame(spin);labGlobe=false;globe0(on)};
const reset0=resetZoom; resetZoom=function(){cancelAnimationFrame(spin);reset0()};
$$('#viewSwitch button').forEach(b=>b.addEventListener('click',()=>setTimeout(goButtons,0)));
const range0=()=>{$('#map').classList.add('steady');if(race.on){race.year=+$('#yearSlider').value;pauseRace()}};
$('#yearSlider').addEventListener('input',range0);
const toggle0=togglePlay; togglePlay=function(){$('#map').classList.add('steady');stopRace();toggle0()};
$('#playBtn2').onclick=()=>togglePlay();

/* ---------- opening moment ---------- */
function opening(){
 if(quiz.on||view.id!=='world')return;
 if(look==='night'){
  if(!globeView){setGlobe(true);labGlobe=true}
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
// {from,to}, or {why} when a race would be empty or unfair.
const plans=new Map();
function racePlan(){
 if(!isSeries(cur)||!hasTimeline||cur.step)return {why:'This map has too few years for a race.'};
 if(cur.diverging)return {why:'This map shows gains and losses, which don’t make a race.'};
 const c=cache[cur.id]||{}; if(plans.get(cur.id)?.c===c)return plans.get(cur.id).p;
 const [mn,,mx]=deriveRange(cur), ys=d3.range(mn,mx+1), n=ys.map(y=>c[y]?.size||0), top=d3.max(n);
 let i=n.length; while(i&&n[i-1]>=top*.5)i--; const from=ys[i]; let p={from,to:mx}, gone=0; // from here on, every year covers enough places to be fair
 if(from==null||mx-from<7)p={why:'This map has too few years for a race.'};
 else{
  for(let y=from;y<mx;y++)[...c[y]].sort((a,b)=>b[1]-a[1]).slice(0,5).forEach(([iso])=>{if(!c[y+1].has(iso))gone++});
  if(gone>2)p={why:'Leading countries have years without figures here, so a race would be unfair.'};
 }
 plans.set(cur.id,{c,p}); return p;
}
function raceScale(p){const c=cache[cur.id], was=race.on; race.on=false; const sc=numberScale(cur,d3.range(p.from,p.to+1).flatMap(y=>[...(c[y]?.values()||[])])); race.on=was; return sc}
function goButtons(){
 const p=racePlan(), b=$id('goRace'); b.setAttribute('aria-disabled',!!p.why); if(!race.on)b.textContent='Start the race';
 b.title=p.why||''; $id('goQuiz').hidden=view.id!=='world';
}
function startRace(){
 if(mapLoading()){fact('Still loading.');return}
 const p=racePlan(); if(p.why){fact(`${p.why} ${view.id==='india'?'Try Infant Mortality, Birth Rate or Income per Person.':'Try Population, GDP or CO₂ per Capita.'}`);return}
 stopPlay(); cancelAnimationFrame(spin); Object.assign(race,{from:p.from,to:p.to,scale:raceScale(p),on:true});
 $('#labFact').classList.remove('on'); root.classList.add('racing'); $('#map').classList.add('steady'); $id('labRace').replaceChildren(); if(narrow.matches)closeCard();
 setYear(year>=race.to||year<race.from?race.from:year); runRace(); toTop();
}
const toTop=()=>{const y=$('.mapwrap').getBoundingClientRect().top+scrollY-$('.nav').offsetHeight-4;scrollTo({top:y,behavior:calm.matches?'instant':'smooth'})};
const setYear=y=>{year=race.year=y;$('#yearSlider').value=y;$('#yearLabel').textContent=yl(y);applyYear(true)};
function runRace(){
 clearInterval(race.timer); if(year<race.from)setYear(race.from); $id('goRace').textContent='Pause the race';
 race.timer=setInterval(()=>{if(year>=race.to){pauseRace(true);return}setYear(year+1)},520);
}
function pauseRace(done){clearInterval(race.timer);race.timer=null;$id('goRace').textContent=done?'Race again':'Carry on';picked=done?null:year;renderTable()}
function stopRace(){if(!race.on)return;clearInterval(race.timer);race.timer=null;race.on=false;race.scale=null;root.classList.remove('racing');$id('goRace').textContent='Start the race'}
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
function fact(t){const f=$id('labFact');f.textContent=t;f.classList.add('on');say(t)}
// "X is highest", unless several places share the figure as shown.
function highest(ds,s){
 const same=s.filter(x=>fmt(x.v,ds)===fmt(s[0].v,ds)), v=spoken(s[0].v,ds);
 return same.length===1?`${s[0].name} is highest, with ${v}.`:same.length<4?`${same.map(x=>x.name).join(' and ')} share the highest figure, ${v}.`:`${same.length} places share the highest figure, ${v}.`;
}
const HEAVY=/Violence|childMarriage|deathRate|undernourish|maternal|childMort|in-(hindu|muslim|christian|sikh|buddhist)/; // not for a playful button
$id('goAny').onclick=async()=>{
 const pool=view.datasets.filter(d=>d.id!==cur.id&&d.type!=='points'&&!d.discrete&&!HEAVY.test(d.id)), ds=pool[Math.floor(Math.random()*pool.length)];
 picked=null; clicked=ds; await loadDataset(ds); if(cur!==ds)return; touched();
 const s=sortedVals(), when=isSeries(ds)?yl(year):ds.snapshot; if(!s.length)return;
 const me=s.findIndex(x=>x.iso===selected), tail=me>0?` ${names[selected]} is number ${s.filter(x=>x.v>s[me].v).length+1} of ${s.length}, with ${spoken(s[me].v)}.`:'';
 fact(`${ds.icon} ${ds.label}, ${when}: ${highest(ds,s)}${tail}`);
};

/* ---------- guess the map ---------- */
// id: group. The wrong answers never come from the right one's group, because those maps look alike.
const POOL={gdpCap:'rich',internet:'rich',lifeExpect:'rich',medianAge:'rich',co2:'rich',fertility:'rich',urban:'rich',beer:'rich',wine:'rich',choco:'rich',coffee:'rich',
 forest:'trees',rainfall:'wet',temperature:'heat',tea:'tea',languages:'lang',volcanoes:'rim',peak:'rim',lakes:'lake',coastline:'coast',dino:'dino',
 olympics:'size',nobel:'size',unesco:'size',population:'size',density:'dens',military:'arms',birds:'wild',reptiles:'wild'};
const pickOne=a=>a.splice(Math.floor(Math.random()*a.length),1)[0], ROUNDS=5;
async function startQuiz(){
 if(quiz.on||view.id!=='world'||mapLoading())return; stopPlay();stopRace();cancelAnimationFrame(spin);closeCard();
 quiz.back=cur; quiz.picked=picked; quiz.wasGlobe=globeView; quiz.on=true; quiz.n=0; quiz.score=0; quiz.left=Object.keys(POOL); root.classList.add('quizzing'); if(globeView)setGlobe(false); updateMap(); await nextQ();
}
const MYSTERY='Mystery world map. Press Give me a hint for a clue in words.';
async function nextQ(tries=0){
 const id=pickOne(quiz.left), ds=DATASETS.find(d=>d.id===id), groups=new Set([POOL[id]]), rest=Object.keys(POOL), wrong=[];
 while(wrong.length<3){const w=pickOne(rest); if(w===id||groups.has(POOL[w]))continue; groups.add(POOL[w]); wrong.push(DATASETS.find(d=>d.id===w))}
 quiz.ds=ds; quiz.n++; quiz.hint=false; picked=null; $('#quizN').textContent=`${quiz.n} of ${ROUNDS}`; $('#quizQ h2').textContent='What does this map show?';
 $('#quiz .opts').replaceChildren(); $('#quiz p').textContent=''; $('#quiz .row').replaceChildren();
 const done=loadDataset(ds); $('#map svg').setAttribute('aria-label',MYSTERY); await done; if(!quiz.on||quiz.ds!==ds)return; $('#map svg').setAttribute('aria-label',MYSTERY);
 if(!ends().length){if(tries<2&&quiz.left.length){quiz.n--;return nextQ(tries+1)}await leaveQuiz();fact('The next map couldn’t load. Please try again.');return}
 for(const d of d3.shuffle([ds,...wrong])){const b=document.createElement('button');b.textContent=`${d.icon} ${d.label}`;b.dataset.id=d.id;b.onclick=()=>answer(b);$('#quiz .opts').append(b)}
 $('#quiz p').textContent=L().dark?'Brighter means more.':'Darker means more.';
 rowBtns(['Give me a hint',hint],['Leave the game',()=>leaveQuiz()]);
 $('#quizQ').scrollIntoView({block:'start',behavior:'instant'}); scrollBy(0,-$('.nav').offsetHeight-8); $('#quizQ h2').focus({preventScroll:true});
}
const rowBtns=(...bs)=>$('#quiz .row').replaceChildren(...bs.map(([t,f,go])=>{const b=document.createElement('button');b.textContent=t;b.onclick=f;if(go)b.className='go';return b}));
function ends(){const s=sortedVals().filter(x=>geo.features.some(f=>f.id===x.iso));return s}
function hint(){
 const s=ends(); if(!s.length)return;
 $('#quiz p').textContent=`Highest: ${s.slice(0,3).map(x=>x.name).join(', ')}.${s.at(-1).v===s.at(-2).v?'':` Lowest: ${s.at(-1).name}.`}`;
}
function answer(b){
 const ok=b.dataset.id===quiz.ds.id, ds=quiz.ds; if(ok)quiz.score++;
 $$('#quiz .opts button').forEach(x=>{x.disabled=true;if(x.dataset.id===ds.id){x.className='right';x.textContent='✓ '+x.textContent}else if(x===b){x.className='wrong';x.textContent='✕ '+x.textContent}});
 $('#quiz p').textContent=`${ok?'Yes.':'It’s '+ds.label+'.'} ${highest(ds,sortedVals())}`;
 rowBtns([quiz.n<ROUNDS?'Next map':'See your score',()=>quiz.n<ROUNDS?nextQ():endQuiz(),true],['Open this map',()=>{quiz.back=ds;leaveQuiz()}]); $('#quiz .go').focus({preventScroll:true});
}
function endQuiz(){
 $('#quizQ h2').textContent=`${quiz.score} out of ${ROUNDS}`; $('#quizN').textContent=''; $('#quiz .opts').replaceChildren();
 $('#quiz p').textContent=['Tough maps. The next five will be different.','One for the board. The next five will be different.','Two right. The next five will be different.','Good reading of the map.','Very good. One away from all five.','All five. You can read a map.'][quiz.score];
 rowBtns(['Play again',()=>{quiz.n=0;quiz.score=0;if(quiz.left.length<ROUNDS)quiz.left=Object.keys(POOL);nextQ()},true],['Back to the maps',()=>leaveQuiz()]); $('#quizQ h2').focus({preventScroll:true});
}
async function leaveQuiz(reload=true){
 if(!quiz.on)return; quiz.on=false; root.classList.remove('quizzing'); if(!reload)return;
 picked=quiz.picked; if(quiz.wasGlobe)setGlobe(true); await loadDataset(quiz.back); $id('goQuiz').focus({preventScroll:true});
}
$id('goQuiz').onclick=startQuiz;

/* ---------- switching looks ---------- */
const fontsIn=new Set();
function setLook(k){
 if(!LOOKS[k])k='night'; const back=quiz.on&&quiz.back, raced=race.on; leaveQuiz(false); stopRace(); stopPlay(); if(raced){picked=null;year=+$('#yearSlider').max;$('#yearSlider').value=year;$('#yearLabel').textContent=yl(year)} cancelAnimationFrame(spin); look=k; const l=L();
 if(l&&!fontsIn.has(k)){fontsIn.add(k);const e=document.createElement('link');e.rel='stylesheet';e.href=`https://fonts.googleapis.com/css2?family=${l.fonts}&display=swap`;document.head.append(e)}
 root.classList.toggle('lab',!!l); root.dataset.look=k; $id('themeLink').disabled=!!l;
 $$('#labBar [data-look]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.look===k));
 try{history.replaceState(null,'',location.pathname+location.search+'#'+k)}catch(e){}
 try{sessionStorage.setItem('mm-look',k)}catch(e){}
 if(!svg)return; // the first map draws itself in this look
 if(labGlobe&&globeView&&k!=='night')setGlobe(false);
 fitProjection(); opened=false;
 if(back){picked=quiz.picked;loadDataset(back);return}
 if(mapLoading())return; // loadDataset goes on from here
 applyYear(); goButtons(); if(l){opened=true;opening()}
}
$('#labBar').addEventListener('click',e=>{const k=e.target.closest('button[data-look]')?.dataset.look; if(k)setLook(k); else if(e.target.closest('.rev')){if(race.timer)pauseRace();$id('labSheet')?.showModal()}});
if(window.LAB_STATIC){ // the private copy: no address changes, no live checks, and links lead to the real site
 const SITE='https://maps-mania.k4tech.in'; revalidate=async ds=>setDsStatus(ds,'📦 Saved record. This preview does not check for newer figures.'); revalidatePoints=revalidate;
 readAddress=()=>({view:'world',ds:null,year:null,place:'',compare:''});
 share=async btn=>{try{await navigator.clipboard.writeText(SITE+address(true));btn.textContent='✓ Link copied';say('Link copied')}catch(e){btn.textContent='Could not copy'}clearTimeout(btn.resetT);btn.resetT=setTimeout(()=>{btn.textContent='🔗 Share'},2000)};
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="/"]');if(a){a.href=SITE+a.getAttribute('href');a.target='_blank';a.rel='noopener'}},true);
}
let last=null; try{last=sessionStorage.getItem('mm-look')}catch(e){}
setLook([location.hash.slice(1),new URLSearchParams(location.search).get('look'),last].find(k=>LOOKS[k])||'night');
const world=async()=>{await leaveQuiz();if(view.id!=='world')await setView('world')};
window.LAB={setLook,race,quiz,startQuiz,any:async()=>{await leaveQuiz();$id('goAny').click()},
 async tryQuiz(){await world();startQuiz()},
 async tryRace(){await world();if(cur.id!=='population'){clicked=DATASETS[0];picked=null;await loadDataset(clicked)}if(selected!=='IND')selectCountry('IND',names.IND);startRace()}};
}
