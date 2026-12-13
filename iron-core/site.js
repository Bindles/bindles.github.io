const $=q=>document.querySelector(q);
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
const version=new URL(import.meta.url).search;
const data=await (await fetch('snapshot.json'+version)).json();
const {cards}=data;
const phases=$('.filters select'),search=$('.filters input');
for(const s of new Set(cards.map(c=>c.phase)))phases.add(new Option(s,s));
function board(){
  const list=cards.filter(c=>(!phases.value||c.phase===phases.value)&&Object.values(c).join(' ').toLowerCase().includes(search.value.toLowerCase()));
  $('output').textContent=list.filter(c=>c.state==='Verified').length+' verified / '+list.length+' cards';
  const lanes=$('#lanes');lanes.replaceChildren();
  for(const [state,color] of Object.entries({Next:'#56617a',Ready:'#276bb2',Active:'#a24d13',Verified:'#067357'})){
    const lane=make('div',''),group=list.filter(c=>c.state===state);
    lane.className='lane';lane.style.setProperty('--c',color);
    lane.append(make('h3',state+'  ·  '+group.length));
    for(const c of group){
      const d=make('details',''),title=make('summary','');
      title.append(make('small',c.id+'  /  '+c.phase.split(' · ')[1]),c.title);
      const a=make('a','Related demo →');a.href='#demo-'+(c.id==='G02'?7:c.id.startsWith('U')?0:Math.min(6,c.id.charCodeAt(0)-65));
      d.append(title,make('p','Depends on '+c.needs),make('b','Acceptance test'),make('p',c.test),a);
      lane.append(d);
    }
    lanes.append(lane);
  }
}
search.oninput=phases.onchange=board;board();
for(const line of data.spec.split('\n')){
  if(!line||line.startsWith('[')||line.startsWith('# '))continue;
  $('#spec').append(make(line.startsWith('## ')?'h2':'p',line.replace(/^## /,'').replace(/^\* /,'• ')));
}
const stories=[
  ['Parse','Edit Ruby or its plan','Choose UP Lang or Pseudocode on the left. Change > to < and watch 7 become −3. Invalid operations stop translation.','pseudo'],
  ['Replay','Follow the skipped branch','Pick the orange bar. The test fails for −3 and the running total stays at 2. Click a neighboring step to see what changes.','trace'],
  ['Compile','Inspect native lowering','Rust uses checked arithmetic. Compare the generated function with Ruby. The local harness matched 144 fixture cases.','rust','node verify.mjs'],
  ['Serve','Serve an Iron endpoint','The local controller returns 7 for [2,−3,5]. Bad input and overflow produce HTTP 400. Run the integration test from the Iron checkout.','rust','cargo test --locked -p iron-ruby-endpoint'],
  ['Inventory','Plan a Rails migration','The recorded fixture contains four reconstructed files. Open the report and distinguish the eligible service from the framework-dependent files.','ruby','node cli.mjs scan fixtures/shop'],
  ['Translate','Change your view','Switch the generated view between Go, Python and Ruby. Edit a number and then inspect the trace.','go'],
  ['Reload','Change a live service','Choose Try net sum. The interpreter changes to 4. A separate test on the real Iron host observed 7 → 4 → 4 after a refused dynamic call → 7 after restore. Start the demo host with --ruby on port 8792 before running the test.','trace','node test-live.mjs']
];
stories.push(['Scene','Turn a number into an orbit','The method result drives the radius. Move the multiplier or edit the input. Try net sum to see the orbit shrink on the same data. The radius is limited to 12–100 scene units.']);
const source=$('textarea'),lang=$('#lang'),values=$('#values'),view=$('#target');
function orbit(){
  const n=run?.result,k=Number($('#factor').value),r=Number.isFinite(n)?Math.min(100,Math.max(12,n*k)):0;
  $('#radius').textContent=r?n+' × '+k+' → '+r+' units'+(n*k===r?'':' (limited)'):'Check source';
  $('#orbit-label').textContent=r?'SATELLITE   /   r = '+r:'No current result';
  $('#ring').setAttribute('r',r);$('#dot').setAttribute('cx',r);
}
$('#factor').oninput=orbit;
let engine,ir,mode='ruby',run;
function render(){
  if(!engine)return;
  const bars=$('#bars');bars.replaceChildren();
  try{
    ir=engine.compile(source.value,mode);run=engine.execute(ir,JSON.parse(values.value));orbit();
    $('#result').textContent='Interpreted → '+run.result;
    const stride=Math.ceil(run.trace.length/48)||1;
    const max=Math.max(1,...run.trace.map(e=>Math.abs(e.value)));
    function show(e,i){
      view.value='trace';
      for(const b of bars.children)b.classList.toggle('active',+b.dataset.i===i);
      $('#code').textContent='Step '+(i+1)+' / '+run.steps+'    L'+e.line+'    '+e.op+' → '+e.value+'\n\n'+source.value.split('\n')[e.line-1]+'\n\n'+JSON.stringify(e.locals,null,2)+(run.truncated?'\nTrace capped at 512 events.':'');
    }
    for(let i=0;i<run.trace.length;i+=stride){
      const e=run.trace[i],b=make('button','');
      b.style.setProperty('--h',(18+80*Math.abs(e.value)/max)+'%');
      b.title='Step '+(i+1)+' · L'+e.line+' → '+e.value;b.ariaLabel=b.title;b.dataset.i=i;
      if(e.value===false)b.className='skip';
      b.onclick=()=>show(e,i);bars.append(b);
    }
    if(view.value==='trace')show(run.trace.at(-1),run.trace.length-1);
    else $('#code').textContent=view.value==='ir'?JSON.stringify(ir,null,2):engine.emit(ir,view.value).code;
  }catch(e){
    ir=run=null;orbit();$('#result').textContent='Check input';
    $('#code').textContent=(e.detail?.line?'Line '+e.detail.line+' · ':'')+(e.detail?.message||e.message);
  }
}
function reset(net=false){
  lang.value=mode='ruby';source.value=net?data.net:data.source;values.value='[2,-3,5]';render();
}
lang.onchange=()=>{
  if(!ir){lang.value=mode;return;}
  mode=lang.value;source.value=engine.emit(ir,mode).code;render();
};
source.oninput=values.oninput=view.onchange=render;
$('#reset').onclick=()=>reset();$('#net').onclick=()=>reset(true);
stories.forEach(([label],i)=>{const b=make('button',(i+1)+' · '+label);b.onclick=()=>location.hash='demo-'+i;$('.guide').append(b);});
async function route(){
  const [,name,num]=location.hash.match(/^#(board|demo|spec|journal)(?:-([0-7]))?$/)||['','board',0];
  for(const s of document.querySelectorAll('main>section'))s.hidden=s.id!==name;
  for(const a of document.querySelectorAll('nav a'))a.classList.toggle('active',a.hash==='#'+name);
  if(name!=='demo')return;
  const i=Number(num||0),[,title,body,target,cmd]=stories[i];
  [...$('.guide').children].forEach((b,j)=>b.classList.toggle('active',j===i));
  const story=$('#story');story.replaceChildren(make('h2',title),make('p',body));
  if(cmd)story.append(make('pre',cmd));
  if(i===4){
    const report=make('details','');report.append(make('summary','Fixture report'),make('pre',JSON.stringify(data.scan,null,2)));story.append(report);
  }
  $('#orbit').hidden=i!==7;
  view.value=target||'trace';
  try{engine??=await import('./core.js'+version);if(!source.value)reset();else render();}
  catch{$('#error').textContent='Unable to load the browser compiler. See Source for the local walkthrough.';}
}
window.onhashchange=route;route();
