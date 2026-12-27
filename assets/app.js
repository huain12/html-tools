'use strict';
/* HTML Tools — formatter, minifier, live editor. Pure local, no APIs. */
const VOID=new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
const INLINE=new Set(['a','abbr','b','bdi','bdo','br','cite','code','data','dfn','em','i','kbd','mark','q','rp','rt','ruby','s','samp','small','span','strong','sub','sup','time','u','var','wbr','img','input','label','button','select','textarea']);
const RAW=new Set(['pre','textarea','script','style']);

function tokenize(html){
  const tokens=[];let i=0;
  while(i<html.length){
    if(html.startsWith('<!--',i)){const e=html.indexOf('-->',i+4);const end=e<0?html.length:e+3;tokens.push({t:'comment',v:html.slice(i,end)});i=end;continue;}
    if(html[i]==='<'){
      // find closing > respecting quotes
      let j=i+1,q=null;
      while(j<html.length){const c=html[j];if(q){if(c===q)q=null;}else if(c==='"'||c==="'")q=c;else if(c==='>')break;j++;}
      const end=Math.min(j+1,html.length);const raw=html.slice(i,end);
      const m=raw.match(/^<\s*(\/?)\s*([a-zA-Z][\w-]*)/);
      if(!m){tokens.push({t:'decl',v:raw});i=end;continue;}
      const name=m[2].toLowerCase(),closing=m[1]==='/',selfClose=/\/\s*>$/.test(raw)||VOID.has(name);
      tokens.push({t:closing?'close':'open',name,v:raw,selfClose});i=end;
      if(!closing&&RAW.has(name)&&!selfClose){
        const closeIdx=html.toLowerCase().indexOf('</'+name,i);
        if(closeIdx>i){tokens.push({t:'rawtext',name,v:html.slice(i,closeIdx)});i=closeIdx;}
      }
      continue;
    }
    const next=html.indexOf('<',i);const end=next<0?html.length:next;
    tokens.push({t:'text',v:html.slice(i,end)});i=end;
  }
  return tokens;
}

function formatHTML(html,indentSize){
  const unit=' '.repeat(indentSize===4?4:2);
  const tokens=tokenize(String(html||''));
  const lines=[];let depth=0,buf='';
  const flush=()=>{const s=buf.trim();if(s)lines.push(unit.repeat(depth)+s);buf='';};
  for(const tok of tokens){
    if(tok.t==='text'){const s=tok.v.replace(/\s+/g,' ');if(s.trim())buf+=s;continue;}
    if(tok.t==='rawtext'){buf+=tok.v;continue;}
    if(tok.t==='comment'||tok.t==='decl'){flush();lines.push(unit.repeat(depth)+tok.v.trim());continue;}
    if(tok.t==='open'){
      if(INLINE.has(tok.name)&&!RAW.has(tok.name)){buf+=tok.v;continue;}
      flush();lines.push(unit.repeat(depth)+tok.v.trim());
      if(!tok.selfClose)depth++;
      continue;
    }
    if(tok.t==='close'){
      if(INLINE.has(tok.name)&&!RAW.has(tok.name)){buf+=tok.v;continue;}
      flush();depth=Math.max(0,depth-1);
      // merge short previous open line? keep separate for clarity
      lines.push(unit.repeat(depth)+tok.v.trim());
      continue;
    }
  }
  flush();
  return lines.join('\n');
}

function minifyHTML(html){
  let s=String(html||'');
  const protectedParts=[];
  s=s.replace(/<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,m=>{protectedParts.push(m);return '\u0001'+(protectedParts.length-1)+'\u0002';});
  s=s.replace(/<!--[\s\S]*?-->/g,'');
  s=s.replace(/>\s+</g,'><');
  s=s.replace(/\s{2,}/g,' ');
  s=s.replace(/\s+>/g,'>').replace(/<\s+/g,'<');
  s=s.trim();
  s=s.replace(/\u0001(\d+)\u0002/g,(m,n)=>protectedParts[+n]);
  return s;
}
function byteSize(str){return new Blob([str]).size;}
if(typeof module!=='undefined'&&module.exports){module.exports={formatHTML,minifyHTML,tokenize};}

if(typeof document!=='undefined'){
  const root=document.documentElement;
  try{const saved=localStorage.getItem('htmltools-theme');if(saved)root.dataset.theme=saved;
  else if(matchMedia('(prefers-color-scheme: light)').matches)root.dataset.theme='light';}catch(e){}
  document.querySelectorAll('[data-theme-toggle]').forEach(b=>b.addEventListener('click',()=>{
    root.dataset.theme=root.dataset.theme==='light'?'dark':'light';
    try{localStorage.setItem('htmltools-theme',root.dataset.theme);}catch(e){}
    b.setAttribute('aria-label','Switch to '+(root.dataset.theme==='light'?'dark':'light')+' theme');
  }));
  const navBtn=document.querySelector('[data-nav-toggle]'),nav=document.querySelector('.nav-links');
  if(navBtn&&nav)navBtn.addEventListener('click',()=>{const open=nav.classList.toggle('open');navBtn.setAttribute('aria-expanded',open);});

  function toast(msg){let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');document.body.appendChild(t);}t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200);}
  async function copyText(text,msg){
    if(!text){toast('Nothing to copy yet.');return;}
    try{await navigator.clipboard.writeText(text);toast(msg||'Copied to clipboard.');}
    catch(e){const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();toast(msg||'Copied to clipboard.');}
  }
  function download(name,text){
    if(!text){toast('Nothing to download yet.');return;}
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/html'}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),500);toast('Download started: '+name);
  }
  document.querySelectorAll('[data-copy-link]').forEach(b=>b.addEventListener('click',()=>copyText(location.href,'Page link copied.')));

  const SAMPLE='<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n<title>My Page</title>\n<style>body{font-family:Arial,sans-serif;padding:24px}h1{color:#7c3aed}</style>\n</head>\n<body>\n<h1>Hello, HTML!</h1>\n<p>Edit the code and watch the preview update live.</p>\n<button onclick="this.textContent=\'Clicked!\'">Click me</button>\n</body>\n</html>';
  const MESSY='<!DOCTYPE html><html><head><title>Demo</title></head><body><header><h1>Welcome</h1><p>Some <strong>bold</strong> text and a <a href="https://example.com">link</a>.</p></header><ul><li>One</li><li>Two</li></ul><img src="photo.jpg" alt="Photo"></body></html>';

  /* Formatter */
  const fIn=document.querySelector('#fmt-input');
  if(fIn){
    const fOut=document.querySelector('#fmt-output'),indent=document.querySelector('#fmt-indent'),status=document.querySelector('#fmt-status');
    fIn.value=MESSY;
    const run=()=>{if(!fIn.value.trim()){fOut.value='';status.textContent='Paste HTML code to format it.';return;}
      fOut.value=formatHTML(fIn.value,parseInt(indent.value,10));
      status.textContent='Formatted: '+fOut.value.split('\n').length+' lines, '+byteSize(fOut.value)+' bytes.';};
    document.querySelector('#fmt-run').addEventListener('click',run);
    indent.addEventListener('change',run);fIn.addEventListener('input',run);
    document.querySelector('#fmt-copy').addEventListener('click',()=>copyText(fOut.value,'Formatted HTML copied.'));
    document.querySelector('#fmt-download').addEventListener('click',()=>download('formatted.html',fOut.value));
    document.querySelector('#fmt-clear').addEventListener('click',()=>{fIn.value='';run();fIn.focus();});
    document.querySelector('#fmt-reset').addEventListener('click',()=>{fIn.value=MESSY;indent.value='2';run();toast('Example restored.');});
    run();
  }
  /* Minifier */
  const mIn=document.querySelector('#min-input');
  if(mIn){
    const mOut=document.querySelector('#min-output'),stats=document.querySelector('#min-stats');
    const MIN_SAMPLE='<!DOCTYPE html>\n<html>\n  <head>\n    <title>Demo Page</title>\n    <!-- page comment -->\n  </head>\n  <body>\n    <h1>   Hello   World   </h1>\n    <p>Some    spaced     text.</p>\n  </body>\n</html>';mIn.value=MIN_SAMPLE;
    const run=()=>{const src=mIn.value;if(!src.trim()){mOut.value='';stats.textContent='Paste HTML code to minify it.';return;}
      mOut.value=minifyHTML(src);
      const a=byteSize(src),b=byteSize(mOut.value),pct=a?Math.max(0,(1-b/a)*100):0;
      stats.innerHTML='Original: <b>'+a+' bytes</b> · Minified: <b>'+b+' bytes</b> · Saved: <b>'+pct.toFixed(1)+'%</b>';};
    document.querySelector('#min-run').addEventListener('click',run);
    mIn.addEventListener('input',run);
    document.querySelector('#min-copy').addEventListener('click',()=>copyText(mOut.value,'Minified HTML copied.'));
    document.querySelector('#min-download').addEventListener('click',()=>download('minified.html',mOut.value));
    document.querySelector('#min-clear').addEventListener('click',()=>{mIn.value='';run();mIn.focus();});
    document.querySelector('#min-reset').addEventListener('click',()=>{mIn.value=MIN_SAMPLE;run();toast('Example restored.');});
    run();
  }
  /* Live editor */
  const eIn=document.querySelector('#ed-input');
  if(eIn){
    const frame=document.querySelector('#ed-preview'),status=document.querySelector('#ed-status');
    eIn.value=SAMPLE;
    let timer=null;
    const render=()=>{frame.srcdoc=eIn.value;status.textContent='Preview updated · '+byteSize(eIn.value)+' bytes · sandboxed iframe';};
    eIn.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(render,250);});
    document.querySelector('#ed-copy').addEventListener('click',()=>copyText(eIn.value,'HTML code copied.'));
    document.querySelector('#ed-download').addEventListener('click',()=>download('my-page.html',eIn.value));
    document.querySelector('#ed-clear').addEventListener('click',()=>{eIn.value='';render();eIn.focus();});
    document.querySelector('#ed-reset').addEventListener('click',()=>{eIn.value=SAMPLE;render();toast('Example restored.');});
    document.querySelectorAll('[data-ed-tab]').forEach(tab=>tab.addEventListener('click',()=>{
      document.querySelectorAll('[data-ed-tab]').forEach(t=>{t.classList.toggle('active',t===tab);t.setAttribute('aria-selected',t===tab);});
      document.querySelector('.editor-grid').dataset.view=tab.dataset.edTab;
    }));
    render();
  }
  /* homepage search */
  const search=document.querySelector('#tool-search');
  if(search)search.addEventListener('input',()=>{const q=search.value.toLowerCase();let visible=0;
    document.querySelectorAll('.tool-card').forEach(c=>{const show=c.textContent.toLowerCase().includes(q);c.style.display=show?'':'none';if(show)visible++;});
    const empty=document.querySelector('#search-empty');if(empty)empty.hidden=visible>0;});
}
