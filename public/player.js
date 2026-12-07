// The film player. <div class="fp" data-player><video>…<track kind="subtitles"><track kind="chapters"></video></div>
// Its own controls: play, a wide seek bar (drag anywhere, with the finger too), time, the chapter under the playhead, a chapter
// menu, CC (subtitles are OFF until it is pressed; the choice is remembered on this device), speed, full screen.
// Keys: space/K play, arrows ±5 s, J/L ±10 s, C subtitles, F full screen, 0-9 tenths. A list ".chlist" with the same id + "-ch" follows the film.
(()=>{
const I={play:'<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>',
 cc:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M10.5 10.5a2 2 0 1 0 0 3M17 10.5a2 2 0 1 0 0 3"/></svg>',
 list:'<svg viewBox="0 0 24 24"><path d="M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01"/></svg>',
 full:'<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'};
const fmt=s=>{s=Math.max(0,Math.floor(s||0));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=String(s%60).padStart(2,"0");return h?`${h}:${String(m).padStart(2,"0")}:${x}`:`${m}:${x}`};
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
for(const box of document.querySelectorAll(".fp[data-player]")){
  const v=box.querySelector("video");if(!v)continue;
  const hr=document.documentElement.lang==="hr",L=hr?{play:"Pokreni",pause:"Pauza",cc:"Titlovi",ch:"Poglavlja",sp:"Brzina",fs:"Cijeli zaslon",seek:"Mjesto u filmu"}:{play:"Play",pause:"Pause",cc:"Subtitles",ch:"Chapters",sp:"Speed",fs:"Full screen",seek:"Place in the film"};
  v.controls=false;v.removeAttribute("controls");v.playsInline=true;
  const big=el("button","fp-big",I.play);big.type="button";big.setAttribute("aria-label",L.play);
  const bar=el("div","fp-bar"),seek=el("div","fp-seek"),track=el("div","fp-track"),buf=el("div","fp-buf"),fill=el("div","fp-fill"),thumb=el("div","fp-thumb"),tip=el("div","fp-tip");
  tip.hidden=true;track.append(buf,fill);seek.append(track,thumb,tip);
  seek.tabIndex=0;seek.setAttribute("role","slider");seek.setAttribute("aria-label",L.seek);seek.setAttribute("aria-valuemin","0");
  const row=el("div","fp-row"),bp=el("button","solid",I.play),time=el("span","fp-time","0:00 / 0:00"),now=el("span","fp-now",""),
    bch=el("button","",I.list),bcc=el("button","fp-cc",I.cc),bsp=el("button","","1×"),bfs=el("button","",I.full),menu=el("div","fp-menu");
  for(const [b,l] of [[bp,L.play],[bch,L.ch],[bcc,L.cc],[bsp,L.sp],[bfs,L.fs]]){b.type="button";b.setAttribute("aria-label",l);b.title=l}
  bcc.setAttribute("aria-pressed","false");bch.setAttribute("aria-expanded","false");menu.hidden=true;bch.hidden=true;
  row.append(bp,time,now,bch,bcc,bsp,bfs);bar.append(seek,row);box.append(big,bar,menu);
  const dur=()=>isFinite(v.duration)?v.duration:0;
  let chapters=[],drag=false,dragT=0,idleT=0;
  // ---- subtitles: never on by default ----
  const subs=()=>[...v.textTracks].filter(t=>t.kind==="subtitles"||t.kind==="captions");
  let ccOn=false;try{ccOn=localStorage.getItem("fp:cc")==="1"}catch(_){}
  const setCC=on=>{ccOn=on;for(const t of subs())t.mode=on?"showing":"hidden";bcc.setAttribute("aria-pressed",String(on));try{localStorage.setItem("fp:cc",on?"1":"0")}catch(_){}};
  const initTracks=()=>{for(const t of v.textTracks)if(t.kind==="chapters")t.mode="hidden";setCC(ccOn);bcc.hidden=!subs().length};
  initTracks();v.textTracks.addEventListener&&v.textTracks.addEventListener("addtrack",initTracks);
  bcc.onclick=()=>setCC(!ccOn);
  // ---- chapters: from the chapter track ----
  const ext=document.getElementById((v.id||"")+"-ch");
  function readCh(){const t=[...v.textTracks].find(x=>x.kind==="chapters");if(!t||!t.cues||!t.cues.length)return;
    chapters=[...t.cues].map(c=>({t:c.startTime,name:c.text}));bch.hidden=false;paintCh()}
  function paintCh(){const d=dur();track.querySelectorAll(".fp-tick").forEach(x=>x.remove());
    if(d)for(const c of chapters)if(c.t>0.5){const k=el("i","fp-tick");k.style.left=(100*c.t/d)+"%";track.append(k)}
    const h=chapters.map((c,i)=>`<button type="button" data-i="${i}"><span class="mono">${fmt(c.t)}</span><span>${esc(c.name)}</span></button>`).join("");
    menu.innerHTML=h;if(ext)ext.innerHTML=chapters.map((c,i)=>`<li><button type="button" data-i="${i}"><span class="mono">${fmt(c.t)}</span><span>${esc(c.name)}</span></button></li>`).join("")}
  const chTrack=v.querySelector('track[kind="chapters"]');if(chTrack){chTrack.addEventListener("load",readCh);if(chTrack.readyState===2)readCh()}
  const chAt=t=>{let k=-1;chapters.forEach((c,i)=>{if(c.t<=t+.05)k=i});return k};
  const jump=i=>{const c=chapters[i];if(!c)return;go(c.t+.01);v.play();menu.hidden=true;bch.setAttribute("aria-expanded","false")};
  menu.onclick=e=>{const b=e.target.closest("button[data-i]");if(b)jump(+b.dataset.i)};
  if(ext)ext.onclick=e=>{const b=e.target.closest("button[data-i]");if(b){jump(+b.dataset.i);box.scrollIntoView({behavior:"smooth",block:"center"})}};
  bch.onclick=()=>{menu.hidden=!menu.hidden;bch.setAttribute("aria-expanded",String(!menu.hidden))};
  // ---- time and seeking ----
  const go=t=>{const d=dur();v.currentTime=Math.max(0,Math.min(d?d-.2:t,t))};
  function paint(){const d=dur(),t=drag?dragT:v.currentTime,p=d?100*t/d:0;fill.style.width=p+"%";thumb.style.left=`calc(${p}% )`;
    time.textContent=`${fmt(t)} / ${fmt(d)}`;seek.setAttribute("aria-valuemax",String(Math.round(d)));seek.setAttribute("aria-valuenow",String(Math.round(t)));seek.setAttribute("aria-valuetext",fmt(t));
    const k=chAt(t);now.textContent=k>=0?chapters[k].name:"";
    for(const root of [menu,ext])if(root)root.querySelectorAll("button[data-i]").forEach(b=>b.classList.toggle("on",+b.dataset.i===k));
    if(v.buffered.length&&d){let e=0;for(let i=0;i<v.buffered.length;i++)if(v.buffered.start(i)<=t+1)e=Math.max(e,v.buffered.end(i));buf.style.width=(100*e/d)+"%"}}
  const at=e=>{const r=track.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*dur()};
  const showTip=(e,t)=>{const r=seek.getBoundingClientRect(),k=chAt(t);tip.hidden=false;tip.textContent=fmt(t)+(k>=0?" · "+chapters[k].name:"");
    tip.style.left=Math.max(50,Math.min(r.width-50,e.clientX-r.left))+"px"};
  seek.addEventListener("pointerdown",e=>{if(!dur())return;drag=true;seek.classList.add("drag");seek.setPointerCapture(e.pointerId);dragT=at(e);go(dragT);showTip(e,dragT);paint();e.preventDefault()});
  seek.addEventListener("pointermove",e=>{if(!dur())return;const t=at(e);showTip(e,t);if(drag){dragT=t;if(v.fastSeek&&false)v.fastSeek(t);else go(t);paint()}});
  const end=e=>{if(drag){drag=false;seek.classList.remove("drag");go(dragT);paint()}if(e.pointerType!=="mouse"||e.type!=="pointerup")tip.hidden=true};
  seek.addEventListener("pointerup",end);seek.addEventListener("pointercancel",end);seek.addEventListener("pointerleave",()=>{if(!drag)tip.hidden=true});
  seek.addEventListener("keydown",e=>{const d={ArrowLeft:-5,ArrowRight:5,PageDown:-30,PageUp:30}[e.key];if(d){go(v.currentTime+d);e.preventDefault();e.stopPropagation()}
    else if(e.key==="Home"){go(0);e.preventDefault()}else if(e.key==="End"){go(dur());e.preventDefault()}});
  const toggle=()=>{v.paused?v.play():v.pause()};
  big.onclick=bp.onclick=toggle;v.addEventListener("click",toggle);
  const state=()=>{const p=!v.paused&&!v.ended;box.classList.toggle("playing",p);bp.innerHTML=p?I.pause:I.play;bp.setAttribute("aria-label",p?L.pause:L.play);bp.title=p?L.pause:L.play;wake()};
  for(const ev of ["play","pause","ended"])v.addEventListener(ev,state);
  for(const ev of ["timeupdate","durationchange","progress","seeked","loadedmetadata"])v.addEventListener(ev,paint);
  v.addEventListener("loadedmetadata",()=>{readCh();paintCh()});
  const SP=[1,1.25,1.5,2,.75];bsp.onclick=()=>{const i=(SP.indexOf(v.playbackRate)+1)%SP.length;v.playbackRate=SP[i];bsp.textContent=String(SP[i]).replace(/^0/,"")+"×"};
  const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement;
  bfs.onclick=()=>{if(fsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else if(box.requestFullscreen)box.requestFullscreen();else if(box.webkitRequestFullscreen)box.webkitRequestFullscreen();else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen()};
  v.addEventListener("dblclick",()=>bfs.onclick());
  // a subtitle never sits under the controls: while they show, the lines stand above them
  function lift(){const up=!box.classList.contains("idle");for(const t of subs())for(const c of t.activeCues||[]){try{c.snapToLines=true;c.line=up?-5:"auto"}catch(_){}}}
  function wake(){box.classList.remove("idle");lift();clearTimeout(idleT);idleT=setTimeout(()=>{if(!v.paused&&!drag&&menu.hidden){box.classList.add("idle");lift()}},2600)}
  for(const t of subs())t.addEventListener("cuechange",lift);
  for(const ev of ["pointermove","pointerdown","keydown","focusin"])box.addEventListener(ev,wake);
  box.tabIndex=-1;
  box.addEventListener("keydown",e=>{if(e.target.closest(".fp-menu")||e.altKey||e.ctrlKey||e.metaKey)return;const k=e.key.toLowerCase();
    if(k===" "||k==="k"){if(e.target.tagName==="BUTTON"&&k===" ")return;toggle()}else if(k==="arrowleft")go(v.currentTime-5);else if(k==="arrowright")go(v.currentTime+5);
    else if(k==="j")go(v.currentTime-10);else if(k==="l")go(v.currentTime+10);else if(k==="c")setCC(!ccOn);else if(k==="f")bfs.onclick();
    else if(k==="escape"&&!menu.hidden){menu.hidden=true}else if(/^[0-9]$/.test(k))go(dur()*(+k)/10);else return;e.preventDefault()});
  paint();state();
}
})();
