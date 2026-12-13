const get=id=>document.getElementById(id);
const put=(id,value)=>{get(id).textContent=value;};
const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const local=location.origin==='http://127.0.0.1:8793';
const version=new URL(import.meta.url).search;
const tips=[
  '2 + 5 gives 7 because the filter skips −3. Change > to < to keep only −3. Watch all three views.',
  'The same three numbers now total 4. Try replacing the input or choose another output language.',
  'Each number contributes its square. Step through the additions to see why −3 contributes 9.',
  'Try five numbers. The length check will skip the sum.',
  'The sum exceeds the signed 32-bit limit. Switch languages to see the diagnostic follow the failing operation.'
];
async function loadProof(report){
  const bytes=await (await fetch('programs.wasm'+version)).arrayBuffer();
  if(await digest(bytes)!==report.sha256)throw Error('Rust artifact changed. Refresh this page.');
  return (await WebAssembly.instantiate(bytes)).instance.exports;
}
function download(name,text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export async function start(engine,labels,debug){
  const report=await (await fetch('programs.json'+version)).json();
  const draft=get('draft'),from=get('from'),to=get('to'),input=get('sample'),drafts=new Map();
  const extension=lang=>Object.keys(engine.extensions).find(k=>engine.extensions[k]===lang);
  let mode='ruby',locked,run,step=0,revision=0,wasm,timer,playing,previous,selection=0;
  for(const select of [from,to])for(const [key,label] of Object.entries(labels))select.add(new Option(label,key));
  to.value='rust';
  const mark=(id)=>{for(const b of document.querySelectorAll('.flow pre button'))b.classList.toggle('current',+b.dataset.op===id);};
  function locate(line){
    const rows=draft.value.split('\n'),offset=rows.slice(0,line-1).reduce((sum,row)=>sum+row.length+1,0);
    draft.focus();draft.setSelectionRange(offset,offset+(rows[line-1]?.length||0));
    draft.scrollTop=Math.max(0,(line-3)*23);
  }
  function display(id,out){
    const container=get(id),rows=out.code.split('\n'),nodes=[];
    for(const map of out.mapping){
      const b=document.createElement('button');
      b.textContent=rows[map.line-1]||' ';b.title='Source line '+map.source;b.dataset.op=map.id;
      b.onclick=()=>locate(map.source);
      b.onmouseenter=b.onfocus=()=>mark(map.id);
      b.onmouseleave=b.onblur=()=>mark(run?.trace[step]?.id);
      nodes.push(b);
    }
    container.replaceChildren(...nodes);
  }
  function pause(){
    clearInterval(playing);playing=null;put('follow','Play');
  }
  function show(index){
    if(!run)return;
    step=Math.min(run.trace.length-1,Math.max(0,index));
    const e=run.trace[step];
    mark(e.id);
    for(const b of get('ticks').children)b.classList.toggle('current',step>=+b.dataset.start&&step<+b.dataset.end);
    put('moment','Step '+(step+1)+' of '+run.trace.length+' · source line '+e.line);
    const before=run.trace[step-1]?.locals[e.name];
    const reason=e.op==='return'?'Return '+e.value+'.':e.op==='if'?('The comparison is '+e.value+'. '+(e.value?'Run this branch.':'Skip this branch.')):
      e.op==='each'?'Read '+e.value+' into '+e.name+'.':e.name+' changes from '+(before??'unassigned')+' to '+e.value+'.';
    put('explanation',reason+(run.truncated?' Showing the first 512 events.':''));
    get('prev-event').disabled=!step;get('next-event').disabled=step===run.trace.length-1;
  }
  function timeline(){
    const stride=Math.ceil(run.trace.length/64),buttons=[];
    const max=Math.max(1,...run.trace.map(e=>Math.abs(e.value)));
    for(let i=0;i<run.trace.length;i+=stride){
      const e=run.trace[i],b=document.createElement('button');
      b.dataset.start=i;b.dataset.end=i+stride;b.title='Step '+(i+1)+' · '+e.op+' → '+e.value;b.ariaLabel=b.title;
      b.style.setProperty('--level',(23+77*Math.abs(e.value)/max)+'%');
      if(e.value===false)b.className='skip';
      b.onclick=()=>{pause();show(i);};buttons.push(b);
    }
    get('ticks').replaceChildren(...buttons);
    show(run.trace.length-1);
  }
  function issue(message,line){
    get('problem').hidden=false;get('problem-line').hidden=!line;
    get('problem-line').onclick=()=>locate(line);
    get('problem').querySelector('span').textContent=(line?labels[mode]+' line '+line+' · ':'')+message;
  }
  async function verify(id,program,values,result,problem,attempt=0){
    if(id!==revision)return;
    try{
      if(local){
        const res=await fetch('/check',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({source:program.ir.source,language:program.ir.language,values})});
        if(id!==revision)return;
        if(res.status===429&&attempt<30){
          timer=setTimeout(()=>verify(id,program,values,result,problem,attempt+1),120);return;
        }
        const reply=await res.json();
        if(id!==revision)return;
        if(reply.diagnostic?.rustCode){
          put('confirmed',reply.diagnostic.rustCode);
          issue(reply.diagnostic.message,reply.diagnostic.line);
          put('proof-note','rustc checked the concrete expression from this execution. '+(reply.diagnostic.source||''));return;
        }
        if(!res.ok)throw Error(reply.error||'Local verification unavailable.');
        if(reply.result!==result)throw Error('Native result differs from the preview.');
        put('confirmed',reply.result+' · matched');
        put('proof-note',(reply.cached?'Reused executable':'Compiled and ran locally')+' · '+reply.ms.toFixed(1)+' ms · current input only.');
        return;
      }
      if(problem){
        const matched=problem.op==='+'&&problem.operands?.[0]===2147483647&&problem.operands[1]===1;
        put('confirmed',matched?report.overflow.code:'Stopped');
        if(matched){
          issue(report.overflow.message,problem.line);
          put('proof-note','Recorded rustc diagnostic for these exact operands · '+report.overflow.source);
        }
        return;
      }
      const key=await digest(new TextEncoder().encode(program.rust.code));
      if(id!==revision)return;
      const index=report.keys.indexOf(key);
      if(index<0){
        put('confirmed','Preview only');
        put('proof-note','This edit is outside the precompiled set. Save the Rust app or use node preview.mjs for live native checks.');return;
      }
      const api=await (wasm??=loadProof(report));
      if(id!==revision)return;
      new Int32Array(api.memory.buffer,api.buffer(),values.length).set(values);
      const actual=Number(api.calculate(index,values.length));
      if(actual!==result)throw Error('The compiled result differs from the preview.');
      put('confirmed',actual+' · matched');
      put('proof-note','Precompiled Rust → WebAssembly · exact source hash '+key.slice(0,10)+' · checked this input in your browser.');
    }catch(e){
      if(id!==revision)return;
      put('confirmed','Unverified');put('proof-note',e.message);
    }
  }
  function render(reparse=true){
    const id=++revision;clearTimeout(timer);pause();
    get('problem').hidden=true;get('walk').hidden=true;run=null;
    put('fast','—');put('confirmed','—');put('proof-note','');
    const started=performance.now();
    let values;
    try{
      if(reparse){
        locked=null;
        put('universal','');put('projection','');
        locked=engine.lockProgram(draft.value,mode);
        display('universal',locked.up);
        display('projection',locked.project(to.value));
      }
      if(!locked)throw Error('Fix the source before running.');
      try{values=JSON.parse(input.value);}catch{throw Error('Use an array such as [2,-3,5].');}
      run=engine.execute(locked.ir,values);
      put('fast',run.result+' · '+(performance.now()-started).toFixed(2)+' ms');
      get('walk').hidden=false;timeline();put('confirmed','Checking…');
      timer=setTimeout(()=>verify(id,locked,values,run.result),local?240:35);
    }catch(e){
      const problem=e.detail||{};
      issue(problem.message||e.message,problem.line);
      if(locked&&problem.operands){
        put('fast','Overflow');put('confirmed','Checking…');
        timer=setTimeout(()=>verify(id,locked,values,null,problem),local?240:35);
      }
    }
    for(const key of ['save-app','edit-target','edit-up','download-target','download-up'])get(key).disabled=!locked;
  }
  function switchTo(target){
    if(target===mode)return;
    try{
      if(!locked)throw Error('Fix the source before switching.');
      drafts.set(mode,draft.value);
      const code=engine.switchSource(locked.ir,target,drafts.get(target));
      mode=from.value=target;draft.value=code;render();
      draft.closest('article').scrollIntoView({block:'nearest',inline:'start'});
    }catch(e){from.value=mode;issue(e.message);}
  }
  function example(i,save=true){
    if(save&&draft.value)previous={mode,text:draft.value,input:input.value,selection,drafts:new Map(drafts)};
    drafts.clear();selection=i;
    mode=from.value='ruby';draft.value=report.examples[i===4?0:i];input.value=i===4?'[2147483647,1]':'[2,-3,5]';
    refresh();render();
  }
  function refresh(){
    for(const b of get('recipes').children)b.classList.toggle('active',+b.dataset.case===selection);
    put('tip',tips[selection]);get('restore-edit').disabled=!previous;
  }
  for(const b of get('recipes').children)b.onclick=()=>example(+b.dataset.case);
  get('restore-edit').onclick=()=>{
    mode=from.value=previous.mode;draft.value=previous.text;input.value=previous.input;selection=previous.selection;
    drafts.clear();for(const [k,v] of previous.drafts)drafts.set(k,v);
    previous=null;refresh();render();
  };
  from.onchange=()=>switchTo(from.value);
  to.onchange=()=>{
    if(!locked)return;
    try{display('projection',locked.project(to.value));mark(run?.trace[step]?.id);}
    catch(e){put('projection','');issue(e.message);}
  };
  draft.oninput=()=>render();input.oninput=()=>render(false);
  get('edit-up').onclick=()=>switchTo('up');
  get('edit-target').onclick=()=>switchTo(to.value);
  get('download-input').onclick=()=>download('source.'+extension(mode),draft.value);
  get('download-up').onclick=()=>download('score.up',locked.up.code);
  get('download-target').onclick=()=>download('score.'+extension(to.value),locked.project(to.value).code);
  get('save-app').onclick=()=>download('score.rs',engine.rustApp(locked.rust.code));
  get('save-case').onclick=()=>download('score.case.json',JSON.stringify(engine.portableTest(locked,JSON.parse(input.value)),null,2)+'\n');
  get('open-input').onclick=()=>get('open-file').click();
  get('open-file').onchange=async e=>{
    const file=e.target.files[0],before=revision;
    if(!file)return;
    e.target.value='';
    try{
      if(file.size>160000)throw Error('Open a small source file or saved test.');
      const text=await file.text(),ext=file.name.split('.').at(-1).toLowerCase();
      if(before!==revision)return;
      const test=ext==='json'?JSON.parse(text):null;
      if(test&&!engine.replayTest(test).passed)throw Error('The saved test differs from its recorded result or trace.');
      const language=test?'up':Object.hasOwn(engine.extensions,ext)?engine.extensions[ext]:null;
      if(!language)throw Error('Unknown file type.');
      const code=test?test.up:text;
      engine.lockProgram(code,language);
      previous={mode,text:draft.value,input:input.value,selection,drafts:new Map(drafts)};
      drafts.clear();mode=from.value=language;draft.value=code;selection=-1;
      if(test)input.value=JSON.stringify(test.values);
      refresh();put('tip',test?'Recorded result and trace matched.':file.name+' · loaded locally.');render();
    }catch(error){issue('File unchanged. '+error.message);}
  };
  get('prev-event').onclick=()=>{pause();show(step-1);};
  get('next-event').onclick=()=>{pause();show(step+1);};
  get('follow').onclick=()=>{
    if(playing){pause();return;}
    if(step===run.trace.length-1)show(0);
    put('follow','Pause');
    playing=setInterval(()=>{show(step+1);if(step===run.trace.length-1)pause();},550);
  };
  get('deep-link').onclick=()=>{pause();debug({mode,source:draft.value,input:input.value,step});};
  window.addEventListener('hashchange',pause);
  put('proof-label',local?'NATIVE RUST':'RUST / WASM');
  example(0,false);
  return {example};
}
