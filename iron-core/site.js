const $=q=>document.querySelector(q);
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
const version=new URL(import.meta.url).search;
let data,cards,loading;
function loadData(){
  return loading??=fetch('snapshot.json'+version).then(r=>r.json()).then(snapshot=>{
    data=snapshot;cards=data.cards;
  });
}
const phases=$('.filters select'),search=$('.filters input');

function board(){
  const list=cards.filter(c=>(!phases.value||c.phase===phases.value)&&Object.values(c).join(' ').toLowerCase().includes(search.value.toLowerCase()));
  $('output').textContent=list.filter(c=>c.state==='Verified').length+' verified / '+list.length+' cards';
  const lanes=$('#lanes');lanes.replaceChildren();
  const complete=cards.every(c=>c.state==='Verified');
  const groups=complete?[...new Set(list.map(c=>c.phase))].map(name=>[name,'#067357']):
    Object.entries({Next:'#56617a',Ready:'#276bb2',Active:'#a24d13',Verified:'#067357'});
  if(!list.length){lanes.append(make('p','No matching cards. Try another ID or workstream.'));return;}
  for(const [state,color] of groups){
    const lane=make('div',''),group=list.filter(c=>(complete?c.phase:c.state)===state);
    lane.className='lane';lane.style.setProperty('--c',color);
    lane.append(make('h3',state+'  ·  '+group.length));
    for(const c of group){
      const d=make('details',''),title=make('summary','');
      title.append(make('small',c.id+'  /  '+(complete?c.state:c.phase.split(' · ')[1])),c.title);
      const a=make('a','Related demo →');a.href=['B06','E03','E04','E05','F03','F05','F06','G08','G09','G10','H08','H11','H13','H14','H15','H17'].includes(c.id)?'#labs':'#demo-'+(c.id==='G02'?7:c.id.startsWith('U')?0:Math.min(6,c.id.charCodeAt(0)-65));
      d.append(title);
      if(c.blocked.length)d.append(make('p','Waiting on '+c.blocked.join(', ')));
      else if(c.needs!=='—')d.append(make('p','Prerequisites verified · '+c.needs));
      d.append(make('b','Acceptance test'),make('p',c.test));
      if(c.evidence)d.append(make('b','Observed scope'),make('p',c.evidence[1]),make('pre',c.evidence[0]));
      d.append(a);
      lane.append(d);
    }
    lanes.append(lane);
  }
}
search.oninput=phases.onchange=board;
function setupSpec(){
for(const line of data.spec.split('\n')){
  if(!line||line.startsWith('[')||line.startsWith('# '))continue;
  $('#spec').append(make(line.startsWith('## ')?'h2':'p',line.replace(/^## /,'').replace(/^\* /,'• ')));
}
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
const source=$('#demo textarea'),lang=$('#lang'),values=$('#values'),view=$('#target');
function orbit(){
  const n=run?.result,k=Number($('#factor').value),r=Number.isFinite(n)?Math.min(100,Math.max(12,n*k)):0;
  $('#radius').textContent=r?n+' × '+k+' → '+r+' units'+(n*k===r?'':' (limited)'):'Check source';
  $('#orbit-label').textContent=r?'SATELLITE   /   r = '+r:'No current result';
  $('#ring').setAttribute('r',r);$('#dot').setAttribute('cx',r);
}
$('#factor').oninput=orbit;
const labels={ruby:'Ruby',python:'Python',rust:'Rust',go:'Go',javascript:'JavaScript',typescript:'TypeScript',c:'C',cpp:'C++',csharp:'C#',java:'Java',kotlin:'Kotlin',swift:'Swift',lua:'Lua',crystal:'Crystal',elixir:'Elixir',pseudo:'Pseudocode',up:'UP Lang'};
function setupJournal(){
const runtime=new Set(['ruby','rust','python','go','javascript','typescript','c','cpp','csharp']);
const matrix=data.matrix;
const {warm,cold}=data;
const {reduction,metrics}=data.verification;
$('#audit').textContent='Seed '+reduction.seed+' produced a disagreement between two different programs. The smallest retained input was ['+reduction.values+'], returning '+reduction.results.join(' and ')+'. No translation differences were observed on this corpus. Java, Kotlin, Swift, Lua, Elixir and Crystal still lack runtime results. The richer UP collection grammar runs in the interpreter only.';
$('#batches').textContent=metrics.map(m=>m.method+'   '+m.p95Ms+' ms').join('\n');
$('#performance').textContent=warm.clients+' readers made '+warm.requests.toLocaleString('en-US')+' requests with '+warm.bad+' invalid replies. The median edit took '+warm.totalMs[0]+' ms and p95 took '+warm.totalMs[1]+' ms. The host’s sampled working set peaked at '+(warm.serverWorkingSetBytes.peak/1048576).toFixed(1)+' MiB. Across '+cold.completed+' fresh processes with cached Cargo artifacts, the first correct HTTP response took '+cold.hostMs[0]+' ms at the median and '+cold.hostMs[1]+' ms at p95.';
$('#coverage').textContent=matrix.passed+' of '+matrix.pairs+' directed pairs passed '+matrix.checks.toLocaleString('en-US')+' interpreter checks through pseudocode and another '+matrix.upChecks.toLocaleString('en-US')+' through UP. Each pair used four programs and 36 inputs. Runtime checks compare generated code to the original Ruby on the same inputs.';
for(const [name,row] of Object.entries(matrix.rows)){
  for(const field of [labels[name],Object.values(row).filter(c=>c.programs===4).length+' / 14 targets',runtime.has(name)?'144 runtime checks':'IR checks only'])$('#matrix').append(make('span',field));
}
}
for(const select of [lang,view])for(const key of Object.keys(labels)){
  if(![...select.options].some(o=>o.value===key))select.add(new Option(labels[key],key));
}
let engine,ir,mode='ruby',run,step=0,pinned=null,error,undo,alternate;
const drafts=new Map();
function locate(line){
  if(!line)return;
  const rows=source.value.split('\n'),offset=rows.slice(0,line-1).reduce((n,s)=>n+s.length+1,0);
  source.focus();source.setSelectionRange(offset,offset+(rows[line-1]?.length||0));
  source.scrollTop=Math.max(0,(line-3)*parseFloat(getComputedStyle(source).lineHeight));
}
function explain(){
  $('#diagnostic').hidden=!error;
  $('#apply').hidden=true;
  if(!error)return;
  $('#jump').hidden=!error.line;
  $('#preview').hidden=!error.fix;
  $('#reason').textContent=engine.explain(error,source.value,$('#level').value);
}
$('#level').onchange=explain;
$('#jump').onclick=()=>locate(error.line);
$('#preview').onclick=()=>{
  const next=engine.previewFix(source.value,error);
  const line=error.code==='BORROW'?error.origin:error.line;
  $('#reason').textContent='Line '+line+'\n− '+source.value.split('\n')[line-1]+'\n+ '+next.split('\n')[line-1];
  $('#apply').hidden=false;
};
$('#apply').onclick=()=>{
  undo=source.value;source.value=engine.previewFix(undo,error);$('#undo').hidden=false;render();
};
$('#undo').onclick=()=>{source.value=undo;$('#undo').hidden=true;render();};
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(source.value);$('#copy').textContent='Copied';}
  catch{source.select();$('#copy').textContent='Selected';}
  setTimeout(()=>$('#copy').textContent='Copy source',1200);
};
function explore(i){
  const event=run.trace[i],box=$('#explore');
  const prior=event.stack?run.trace.findLast((row,j)=>j<i&&row.stack.at(-1).frame===event.stack.at(-1).frame):run.trace[i-1];
  const previous=prior?.locals[event.name];
  const local=event.op==='set'||event.op==='each';
  const title=local?event.name+'   '+(previous??'unassigned')+' → '+event.value:
    event.op==='if'?(event.value?'Branch taken':'Branch skipped'):'Return '+event.value;
  box.querySelector('h3').textContent='L'+event.line+'   ·   '+title;
  const node=operations.get(event.id);
  if(event.heap){
    const prev=run.trace[i-1]?.heap||[];
    const changes=event.heap.filter((obj,j)=>JSON.stringify(obj)!==JSON.stringify(prev[j]));
    box.querySelector('p').textContent=event.stack.map(f=>f.name+' #'+f.frame).join(' → ')+' · Eager · '+(changes.length?'Heap changed':'No heap change');
    const grid=box.querySelector('div');grid.replaceChildren();
    for(const obj of event.heap){
      const aliases=Object.entries(event.locals).filter(([,value])=>value===obj.id).map(([key])=>key);
      const old=prev.find(item=>item.id===obj.id);
      const fields=JSON.stringify(obj.fields);
      const before=changes.includes(obj)?(old?JSON.stringify(old.fields):'allocated')+' → ':'';
      grid.append(make('strong',obj.id+' '+obj.type),make('code',aliases.join(' = ')+'  '+before+fields));
    }
    return;
  }
  const scans=JSON.stringify(node?.test||node?.value||{}).includes('"op":"sum"');
  const cost=event.op==='each'?'O(n) iterations':scans?'O(n) first scan, then O(1) in Iron':'O(1) per evaluation';
  box.querySelector('p').textContent=cost+' · Eager · '+(local?'Updates a local':'Reads only')+' · Input unchanged';
  const grid=box.querySelector('div');grid.replaceChildren();
  for(const [target,lines] of equivalents){
    const text=lines.get(event.id);
    if(text)grid.append(make('strong',labels[target]),make('code',text));
  }
}
const operations=new Map(),equivalents=new Map();
function indexViews(){
  operations.clear();equivalents.clear();
  function visit(nodes){for(const n of nodes){operations.set(n.id,n);if(n.body)visit(n.body);}}
  if(ir.version===2){
    for(const fn of ir.functions)visit(fn.body);
    return;
  }
  visit(ir.body);
  for(const target of ['ruby','python','rust']){
    const out=engine.emit(ir,target),rows=out.code.split('\n'),lines=new Map();
    for(const {id,line} of out.mapping)if(!lines.has(id))lines.set(id,rows[line-1].trim());
    equivalents.set(target,lines);
  }
}
function show(i,replay=false){
  if(!run)return;
  step=Math.max(0,Math.min(i,run.trace.length-1));
  if(replay||ir.version===2&&view.value!=='ir')view.value='trace';
  const event=run.trace[step];
  explore(step);
  for(const b of $('#bars').children){
    b.classList.toggle('active',step>=+b.dataset.i&&step<+b.dataset.end);
    b.classList.toggle('pinned',pinned!==null&&run.trace.slice(+b.dataset.i,+b.dataset.end).some(e=>e.id===pinned));
  }
  $('#back').disabled=step===0;$('#next').disabled=step===run.trace.length-1;
  $('#pin').textContent=pinned===event.id?'Clear breakpoint':'Set breakpoint';
  $('#resume').hidden=pinned===null;
  const code=$('#code');
  code.replaceChildren();
  if(view.value==='trace'){
    code.textContent='Step '+(step+1)+' / '+run.steps+'    L'+event.line+'    '+event.op+' → '+event.value+'\n\n'+source.value.split('\n')[event.line-1]+'\n\n'+JSON.stringify(event.locals,null,2)+(run.truncated?'\nTrace capped at 512 events.':'');
  }else if(view.value==='ir')code.textContent=JSON.stringify(ir,null,2);
  else{
    const out=engine.emit(ir,view.value),lines=out.code.split('\n');
    for(const row of out.mapping){
      const b=make('button',lines[row.line-1]);
      b.title='Source line '+row.source;
      b.className=row.id===event.id?'mapped':'';
      b.onmouseenter=b.onfocus=()=>{
        const index=run.trace.findLastIndex((e,j)=>j<=step&&e.id===row.id);
        if(index>=0)explore(index);
      };
      b.onmouseleave=b.onblur=()=>{if(run)explore(step);};
      b.onclick=()=>locate(row.source);
      code.append(b);
    }
  }
  if(alternate){
    const other=alternate.trace[step];
    const describe=e=>e?'L'+e.line+' '+e.op+' → '+e.value+(e.heap?'  '+JSON.stringify(e.heap.map(o=>[o.id,o.fields])):''):'End of trace';
    $('#fork').textContent='Step '+(step+1)+'\nA   '+describe(event)+'   · result '+run.result+'\nB   '+describe(other)+'   · result '+alternate.result;
  }
}
$('#next').onclick=()=>show(step+1,true);
$('#back').onclick=()=>show(step-1,true);
$('#locate').onclick=()=>locate(run.trace[step].line);
$('#pin').onclick=()=>{pinned=run.trace[step].id===pinned?null:run.trace[step].id;show(step);};
$('#resume').onclick=()=>{
  const at=run.trace.findIndex((e,i)=>i>step&&e.id===pinned);
  show(at<0?run.trace.length-1:at,true);
};
$('#compare').onclick=()=>{
  $('#fork').hidden=false;
  try{
    alternate=engine.execute(ir,JSON.parse($('#other').value));
    const i=run.trace.findIndex((e,j)=>e.id!==alternate.trace[j]?.id||e.value!==alternate.trace[j]?.value||e.heap&&JSON.stringify(e.heap)!==JSON.stringify(alternate.trace[j]?.heap));
    show(i<0?step:i,true);
  }catch(e){alternate=null;$('#fork').textContent=e.detail?.message||'Enter a JSON integer array.';}
};
$('#other').oninput=()=>{alternate=null;$('#fork').hidden=true;};
function render(keep=false){
  if(!engine)return;
  $('#error').textContent='';
  const bars=$('#bars');bars.replaceChildren();
  error=null;alternate=null;$('#fork').hidden=true;
  try{
    ir=engine.compile(source.value,mode);run=engine.execute(ir,JSON.parse(values.value));orbit();indexViews();
    $('#result').textContent='Interpreted → '+(run.result!==null&&typeof run.result==='object'?run.trace.at(-1)?.value:run.result);
    const stride=Math.ceil(run.trace.length/48)||1;
    const magnitude=e=>typeof e.value==='number'?Math.abs(e.value):e.stack?.length||0;
    const max=Math.max(1,...run.trace.map(magnitude));
    for(const opt of view.options)opt.disabled=ir.version===2&&!['ir','trace'].includes(opt.value);
    for(let i=0;i<run.trace.length;i+=stride){
      const e=run.trace[i],b=make('button','');
      b.style.setProperty('--h',(18+80*magnitude(e)/max)+'%');
      b.title='Step '+(i+1)+' · L'+e.line+' → '+e.value;b.ariaLabel=b.title;b.dataset.i=i;b.dataset.end=i+stride;
      if(e.value===false)b.className='skip';
      b.onmouseenter=b.onfocus=()=>explore(i);
      b.onmouseleave=b.onblur=()=>{if(run)explore(step);};
      b.onclick=()=>show(i,true);bars.append(b);
    }
    show(keep?step:run.trace.length-1);
  }catch(e){
    ir=run=null;orbit();$('#result').textContent='Check input';
    error=e.detail||{code:'INPUT',message:e.message};
    $('#code').textContent=error.message;
  }
  explain();
  $('#explore').hidden=!run;
  for(const name of ['pin','resume','locate','compare'])$('#'+name).disabled=!run;
  if(!run)$('#back').disabled=$('#next').disabled=true;
}
function reset(net=false){
  drafts.clear();pinned=null;$('#undo').hidden=true;
  lang.value=mode='ruby';source.value=net?data.net:data.source;values.value='[2,-3,5]';$('#other').value='[2,3,5]';render();
}
lang.onchange=()=>{
  if(!ir){lang.value=mode;return;}
  try{
    drafts.set(mode,source.value);
    const text=engine.switchSource(ir,lang.value,drafts.get(lang.value));
    mode=lang.value;source.value=text;$('#undo').hidden=true;render(true);
  }catch(e){lang.value=mode;$('#error').textContent=e.message;}
};
source.oninput=()=>{$('#undo').hidden=true;render();};
values.oninput=()=>render();
view.onchange=()=>show(step);
$('#graph').onclick=()=>{
  drafts.clear();pinned=null;$('#undo').hidden=true;lang.value=mode='up';view.value='trace';
  source.value=data.graph;values.value='[[2,-3,5],"café🌏"]';$('#other').value='[[2,3,5],"café🌏"]';render();
};
$('#reset').onclick=()=>reset();$('#net').onclick=()=>reset(true);
stories.forEach(([label],i)=>{const b=make('button',(i+1)+' · '+label);b.onclick=()=>location.hash='demo-'+i;$('.guide').append(b);});
let labs,showcase,pendingDebug;
async function route(){
  const [,name,num]=location.hash.match(/^#(board|demo|spec|journal|labs|up|showcase)(?:-([0-7]))?$/)||['','showcase',0];
  const headings={up:'Learn UP in one example.',demo:'Step through the same program.',labs:'Learn from a running program.',board:'What has been tested?',journal:'Build notes and measurements.',spec:'How Iron and UP fit together.'};
  $('h1').textContent=headings[name]||'Write Ruby. Run Rust.';
  $('main>p').textContent=name==='board'?'Each card lists its acceptance test, command and measured limits.':name==='up'?'One editable language connects your source, the trace and the compiled app.':'Iron builds the program. Codefield shows how it works. Change one line and watch UP carry the edit across languages.';
  if(location.pathname.includes('/app/iron-engine/')){
    const back=$('header a');back.href='../index.html';back.textContent='← Codefield';
  }
  for(const s of document.querySelectorAll('main>section'))s.hidden=s.id!==name;
  for(const a of document.querySelectorAll('nav a'))a.classList.toggle('active',a.hash==='#'+name);
  if(name==='showcase'){
    showcase??=Promise.all([import('./core.js'+version),import('./showcase.js'+version)]).then(([core,ui])=>
      ui.start(core,labels,state=>{pendingDebug=state;location.hash='demo-1';}));
    await showcase;
    return;
  }
  if(name==='up')return;
  await loadData();
  if(name==='board'&&phases.options.length===1){
    for(const s of new Set(cards.map(c=>c.phase)))phases.add(new Option(s,s));
    board();
  }
  if(name==='journal'&&!$('#matrix').childElementCount)setupJournal();
  if(name==='spec'&&!$('#spec').childElementCount)setupSpec();
  if(name==='labs'){
    if(!labs){
      labs=Promise.all([import('./core.js'+version),import('./labs.js'+version)]).then(([core,lab])=>lab.start(core,data));
      await labs;
    }
    return;
  }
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
  try{engine??=await import('./core.js'+version);if(pendingDebug){
      drafts.clear();pinned=null;$('#undo').hidden=true;
      mode=lang.value=pendingDebug.mode;source.value=pendingDebug.source;values.value=pendingDebug.input;
      step=pendingDebug.step;pendingDebug=null;render(true);
    }else if(!source.value)reset();else render();}
  catch{$('#error').textContent='Unable to load the browser compiler. See Source for the local walkthrough.';}
}
window.onhashchange=route;route();
