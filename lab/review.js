/* DESIGN PREVIEW, not for merging. The written review, opened from the preview's bar. */
{
const item=(t,cost,go)=>`<li>${t}${cost?`<span class="cost">${cost}</span>`:''}${go?`<button class="tryit" data-go="${go}">Try it</button>`:''}</li>`;
document.body.insertAdjacentHTML('beforeend',`<dialog id="labSheet" aria-labelledby="revT"><div class="in"><button class="x">Close</button>
<h2 id="revT">Maps Mania design review</h2>
<p><b>I suggest Night globe, the map moved to the top on phones, and the race first.</b> Guess the map would come next. This is a private preview, and the live site hasn’t changed.</p>
<h3>What already works, and should stay</h3>
<ul>${[
 'There are 125 maps, and each one names its source. The honesty box and the hatched “no data” set the site apart.',
 'The parts of a good explorer are all here: globe, timeline, comparison, country pages and links to any view.',
 'Tapping a country on a phone opens a clear card without losing the map.'].map(t=>item(t)).join('')}</ul>
<h3>What holds it back</h3>
<ol>${[
 'On a phone, the map starts almost at the bottom of the first screen: 776 of 844 pixels down on a common screen size. In the new looks it starts at about 320 to 350.',
 'The first map people see is nearly all one red. Tuvalu, with about 9,500 people, sets the low end, so nine in ten countries share less than half of the colours.',
 'The country you pick never gets its outline on the map. The site draws one, but its own style sheet cancels it.',
 'Playing the timeline sets the colours afresh for each year. A world that is growing richer or healthier barely changes colour.',
 'Life Expectancy, GDP Growth and Population Growth run from red to green, which many colour-blind people can’t tell apart. The new looks use orange to teal.',
 'The globe sits still in a black box until someone drags it. Nothing on the page moves when it opens.',
 'On a phone, 77 maps sit in one sideways strip, with nothing to suggest where to start.',
 'Country pages are thorough but all table. India’s has 70 figures and no picture. A small map or a few highlights at the top would help.',
 'The smallest grey text is a little too faint, at 3 to 4 to 1 where 4.5 to 1 is the usual minimum. Some buttons fall back to a different typeface.',
 'Sources take up about two fifths of the page on a phone. They could fold away and stay one tap from every map.'].map(t=>item(t)).join('')}</ol>
<h3>Three looks</h3>
<ul>
<li><b>Night globe.</b> The Earth turns to face India as the page opens, and on most maps higher figures glow brighter. Data stands out from the sea most clearly here, on almost every map. It’s also nearest to today’s dark look. The drawback is that half the world is out of sight until you turn the globe or tap Map. <button class="tryit" data-look="night">Open Night globe</button></li>
<li><b>Sea chart.</b> A printed chart, with a scale-bar frame and pale shallows along the coasts. It’s calm, and easiest to read in sunlight. It’s also the quietest of the three. <button class="tryit" data-look="chart">Open Sea chart</button></li>
<li><b>Game board.</b> Bright yellow, round lettering and buttons that press down. It suits the quiz and younger visitors. It’s less at home with maps such as Child Mortality. <button class="tryit" data-look="play">Open Game board</button></li></ul>
<h3>What to add, in the order I’d do it</h3>
<ol>${[
 item('<b>Map first, and clearer colours.</b> People see the map at once, and see differences on it. The outline fix belongs here.','Small change. No cost in speed.'),
 item('<b>The race.</b> Countries overtake each other year by year, under a map that keeps one colour scale throughout. The country you picked always runs. On Population, watch India pass China.','Medium change. It uses power only while it runs, for up to about half a minute. It needs a map with figures for every year.','race'),
 item('<b>Guess the map.</b> Five mystery maps, four answers each, and a hint in words. It teaches people to read a map, and gives them a reason to play again.','Medium change. No cost in speed.','quiz'),
 item('<b>An opening moment.</b> The globe turns to face you, or the colours sweep in from the west.','Small change. The globe redraws for under three seconds. An older phone may show it less smoothly.','open'),
 item('<b>Surprise me.</b> One tap opens a map you wouldn’t have looked for, with one fact and where your country stands.','Small change. No cost in speed.','any'),
 item('<b>Colours that flow between maps.</b> A new map washes across the world instead of blinking in.','Small change. Already in all three looks.'),
 item('<b>Guided stories.</b> Five or six taps through one idea, such as how phones reached Africa. Not built here.','Medium change, and most of it is writing.'),
 item('<b>A daily map to guess and share.</b> Worth adding only if people enjoy the game. Not built here.','Medium change.')].join('')}</ol>
<p>I left out a globe that never stops turning, because it drains batteries and moves countries away from the finger. I also left out sound, moving backgrounds and 3D bars, because they get in the way of the data.</p>
<h3>Good to know</h3>
<ul>${[
 'Animations stop for people who have asked their device for less motion. The race still steps from year to year for them.',
 'Shared links show 126 drawn pictures in today’s colours. A new look means drawing them again, which one script does once its design is updated to match.',
 'India’s boundary is the same in every look. It always draws on top of its neighbours.',
 'The country and state pages aren’t restyled in this preview. Links to them open the live site.',
 'I tested in Chrome at phone, tablet and desktop sizes, and two independent checks went over it. I haven’t tried a real phone, Safari or a screen reader.'].map(t=>item(t)).join('')}</ul>
<p>Tell me in the chat which look you like, and which additions you want.</p></div></dialog>`);
const sheet=document.getElementById('labSheet');
sheet.addEventListener('click',e=>{
 const b=e.target.closest('button'); if(!b)return; sheet.close(); const d=b.dataset; if(!d.look&&!d.go)return; scrollTo({top:0,behavior:'instant'});
 if(d.look)return LAB.setLook(d.look);
 if(document.documentElement.dataset.look==='today')LAB.setLook('night');
 ({race:LAB.tryRace,quiz:LAB.tryQuiz,open:()=>LAB.setLook('night'),any:LAB.any})[d.go]();
});
}
