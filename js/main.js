const DATA_FILES = {games:"data/games.json", videos:"data/videos.json", profile:"data/profile.json", logs:"data/logs.json"};
const API_BASE = "https://game-hub-api.zongyooou.workers.dev";
let adminSession = ""; try { adminSession = sessionStorage.getItem("gamehub-session") || ""; } catch (error) { console.warn("Session storage unavailable", error); }
function apiHeaders(){return {"Content-Type":"application/json", ...(adminSession?{Authorization:"Bearer "+adminSession}:{})}}
async function api(path, options={}){const r=await fetch(API_BASE+path,{...options,headers:{...apiHeaders(),...(options.headers||{})}});const body=await r.json().catch(()=>({}));if(!r.ok)throw new Error(body.error||("API "+r.status));return body}
function consumeLoginToken(){const m=location.hash.match(/(?:^|[&#])gh_session=([^&]+)/);if(m){adminSession=decodeURIComponent(m[1]);try{sessionStorage.setItem("gamehub-session",adminSession)}catch(error){console.warn("Session storage unavailable",error)}history.replaceState(null,"",location.pathname+location.search)}}
consumeLoginToken();
const SAMPLE = {
  games:[
    {name:"Clash Royale",category:"Mobile",player_id:"YOUR_PLAYER_ID",description:"皇室戰爭好友邀請中心。更新你的玩家標籤與邀請連結。",cover:"",qrcode:"",invite_url:""},
    {name:"Monster Strike",category:"Mobile",player_id:"YOUR_PLAYER_ID",description:"怪物彈珠（日版）玩家資訊與好友邀請。",cover:"",qrcode:"",invite_url:""},
    {name:"Minecraft",category:"PC",player_id:"Java Edition",description:"Minecraft Java Edition 生存世界與遊戲紀錄。",cover:"",qrcode:"",invite_url:""}
  ],
  videos:[],
  logs:[],
  profile:{name:"ZONGYOU",avatar:"Z",bio:"喜歡遊戲，也喜歡記錄遊戲中的每一刻。",social:[]}
};
let data = (typeof structuredClone === "function" ? structuredClone(SAMPLE) : JSON.parse(JSON.stringify(SAMPLE))), activeGame=null, activeVideo=null;
let gameTransitionState=null, gameClosing=false;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const safe = v => String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
function assetPath(path){return path||""}
const qrImageCache=new Map();
const gameCoverCache=new Map();
let searchRenderTimer=0, renderedSearchQuery=null, hasRenderedGames=false, countAnimationFrame=0;
function preloadQrImage(url){if(!url)return Promise.resolve(null);if(qrImageCache.has(url))return qrImageCache.get(url);const img=new Image();img.decoding="async";img.fetchPriority="low";img.src=assetPath(url);const ready=img.decode?img.decode().then(()=>img).catch(()=>null):new Promise(resolve=>{img.onload=()=>resolve(img);img.onerror=()=>resolve(null)});qrImageCache.set(url,ready);return ready}
function preloadGameQrs(){const load=()=>data.games.forEach(g=>{if(g.qrcode)preloadQrImage(g.qrcode)});if("requestIdleCallback" in window)requestIdleCallback(load,{timeout:1800});else setTimeout(load,500)}
function preloadCoverAsset(url){
 if(!url)return Promise.resolve(null);
 if(gameCoverCache.has(url))return gameCoverCache.get(url);
 const task=(attempt=0)=>new Promise(resolve=>{
  const image=new Image();image.decoding="async";image.fetchPriority=attempt===0?"high":"auto";
  image.onload=async()=>{try{if(image.decode)await image.decode()}catch{}resolve(image)};
  image.onerror=()=>{if(attempt<2)setTimeout(()=>resolve(task(attempt+1)),350*(attempt+1));else resolve(null)};
  if(attempt===0)image.src=assetPath(url);
  else{try{const retry=new URL(assetPath(url),document.baseURI);retry.searchParams.set("gh-retry",String(attempt));image.src=retry.href}catch{image.src=assetPath(url)}}
 });
 const promise=task();gameCoverCache.set(url,promise);return promise;
}
async function hydrateGameCover(img){
 const url=img?.dataset.coverSrc;if(!url)return;
 img.classList.add("is-loading");
 const loaded=await preloadCoverAsset(url);
 if(!img.isConnected)return;
 if(!loaded){img.classList.remove("is-loading");img.classList.add("is-error");img.closest(".game-card")?.classList.add("has-cover-error");return}
 img.src=loaded.src;
 try{if(img.decode)await img.decode()}catch{}
 if(img.isConnected){img.classList.remove("is-loading");img.classList.add("is-loaded");img.closest(".game-card")?.classList.add("has-cover")}
}
function preloadGameCovers(){
 $$(".game-card-image[data-cover-src]").forEach((img,index)=>{
  img.fetchPriority=index<3?"high":"auto";
  hydrateGameCover(img);
 });
}
function initLibraryInteractions(){
 const hero=$(".library-hero"),tools=$(".hero-tools"),grid=$("#game-grid");
 if(hero&&tools&&!$("#search-sticky-shell")){
  const dock=document.createElement("div");dock.id="search-sticky-shell";dock.className="search-sticky-shell";
  hero.insertAdjacentElement("afterend",dock);dock.appendChild(tools);
 }
 let scrollFrame=0;
 const updateScrollState=()=>{
  if(scrollFrame)return;
  scrollFrame=requestAnimationFrame(()=>{
   const y=window.scrollY||document.documentElement.scrollTop||0;
   document.body.classList.toggle("is-scrolled",y>100);
   document.documentElement.style.setProperty("--library-scroll",Math.min(1,y/900).toFixed(3));
   scrollFrame=0;
  });
 };
 window.addEventListener("scroll",updateScrollState,{passive:true});updateScrollState();
}
function observeGameCards(cards){
 // Cards animate once when the result list is rendered; scrolling never hides or replays them.
 cards.forEach(card=>card.classList.add("is-visible"));
}
function youtubeId(url){try{const u=new URL(url);if(u.hostname.includes("youtu.be"))return u.pathname.slice(1);if(u.searchParams.get("v"))return u.searchParams.get("v");const m=u.pathname.match(/\/(embed|shorts|live)\/([^/?]+)/);return m?m[2]:""}catch{return""}}
async function loadData(){
 const results=await Promise.all(Object.entries(DATA_FILES).map(async([key,path])=>{
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),8000);
  try{
   const response=await fetch(path,{cache:"no-store",signal:controller.signal});
   if(!response.ok)throw new Error("HTTP "+response.status);
   return {key,value:await response.json()};
  }catch(error){
   console.warn("Could not load",path,error);
   return {key,error};
  }finally{clearTimeout(timeout)}
 }));
 for(const result of results){
  if(result.error)continue;
  const value=result.value;
  if(result.key==="games"&&Array.isArray(value))data.games=value;
  else if(result.key==="videos"&&Array.isArray(value))data.videos=value;
  else if(result.key==="logs"&&Array.isArray(value))data.logs=value;
  else if(result.key==="profile"&&value&&typeof value==="object")data.profile=value;
 }
 try{localStorage.removeItem("gamehub-draft")}catch(error){console.info("Local storage unavailable",error)}
 data.logs=Array.isArray(data.logs)?data.logs:[];
 try{
  initLibraryInteractions();
  renderAll();
  preloadGameQrs();
  preloadGameCovers();
 }catch(error){
  console.error("Game Hub render failed",error);
  const grid=$("#game-grid");
  if(grid){
   grid.innerHTML='<div class="empty-state load-error"><strong>遊戲資料載入失敗</strong><span>請重新整理，或點擊下方按鈕重試。</span><button class="button button-quiet" id="retry-game-load" type="button">重新載入</button></div>';
   $("#retry-game-load")?.addEventListener("click",()=>{grid.innerHTML='<div class="empty-state">正在載入遊戲資料…</div>';loadData()},{once:true});
  }
 }
}
async function saveDraft(){renderAll();preloadGameQrs();$("#admin-status").textContent="正在建立 GitHub 備份並發布資料…";try{await api("/api/data",{method:"PUT",body:JSON.stringify(data)});$("#admin-status").textContent="雲端發布成功：已先備份 GitHub 舊資料，再更新正式資料。";toast("雲端資料已發布")}catch(e){$("#admin-status").textContent="雲端發布失敗：本次變更尚未同步，請勿重新整理；請檢查登入或 API 設定後重試。"+e.message;toast("發布失敗，請勿重新整理頁面")}}
function fitGameCardLogos(){
 $$(".game-card-logo-frame").forEach(frame=>{
  const img=frame.querySelector("img");
  if(!img)return;
  const fit=()=>{
   const w=img.naturalWidth,h=img.naturalHeight;
   if(!w||!h)return;
   let minX=0,minY=0,maxX=w-1,maxY=h-1;
   try{
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,w,h).data;
    minX=w;minY=h;maxX=-1;maxY=-1;
    const alphaThreshold=img.alt==="Minecraft"?80:18;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>alphaThreshold){
     if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;
    }
    if(maxX<minX||maxY<minY){minX=0;minY=0;maxX=w-1;maxY=h-1}
   }catch{minX=0;minY=0;maxX=w-1;maxY=h-1}
   const boxW=Math.max(1,maxX-minX+1),boxH=Math.max(1,maxY-minY+1);
   const frameW=Math.max(1,frame.clientWidth),frameH=Math.max(1,frame.clientHeight);
   const scale=Math.max(0.01,Math.min((frameH-6)/boxH,(frameW-8)/boxW));
   const adjustX=Number.parseFloat(frame.style.getPropertyValue("--game-logo-x"))||0;
   const adjustY=Number.parseFloat(frame.style.getPropertyValue("--game-logo-y"))||0;
   const x=-minX*scale+adjustX;
   const y=frameH-4-(minY+boxH)*scale+adjustY;
   img.style.width=(w*scale)+"px";img.style.height="auto";img.style.aspectRatio=w+"/"+h;
   img.style.transform="translate("+x+"px,"+y+"px)";
  };
  if(img.complete)fit();else img.addEventListener("load",fit,{once:true});
  if("ResizeObserver" in window){const observer=new ResizeObserver(fit);observer.observe(frame);}

 });
}
function renderGames(searchTransition=false){
 const grid=$("#game-grid"),input=$("#game-search");if(!grid||!input)return;
 const q=input.value.trim().toLowerCase();
 const paint=()=>{
  const games=data.games.filter(g=>`${g.name} ${g.description||""} ${g.player_id||""}`.toLowerCase().includes(q));
  // Game count UI was removed from the current layout; do not call the deleted animator.
  grid.classList.toggle("is-empty",!games.length);
  grid.innerHTML=games.length?games.map((g,index)=>{
   const i=data.games.indexOf(g);
   const logoX=Math.round(Math.max(-100,Math.min(100,Number(g.logo_x)||0)));
   const logoY=Math.round(Math.max(-50,Math.min(50,Number(g.logo_y)||0)));
   const logo=g.logo?'<span class="game-card-logo-frame" style="--game-logo-frame-height:48px;--game-logo-x:'+logoX+'px;--game-logo-y:'+logoY+'px"><img class="game-card-logo" src="'+safe(assetPath(g.logo))+'" alt="'+safe(g.name)+'" loading="eager" decoding="async"></span>':'<span class="game-card-title">'+safe(g.name)+'</span>';
   const cover=g.cover?'<span class="game-card-image-placeholder" aria-hidden="true"></span><img class="game-card-image is-loading" data-cover-src="'+safe(assetPath(g.cover))+'" alt="" decoding="async">':'<div class="game-card-fallback">'+safe(g.name)+'</div>';
   return '<article class="game-card spotlight-card is-pending" data-game="'+i+'" style="--card-delay:'+Math.min(index*(hasRenderedGames?48:72),420)+'ms" tabindex="0" role="button" aria-label="開啟 '+safe(g.name)+'">'+cover+'<div class="game-card-overlay"></div><div class="game-card-content">'+logo+'<span class="game-card-open">↗</span></div><span class="game-card-spotlight"></span></article>';
  }).join(""):'<div class="empty-state search-empty-state"><span class="empty-search-icon" aria-hidden="true">⌕</span><strong>找不到這款遊戲</strong><span>試試其他關鍵字</span></div>';
  fitGameCardLogos();
  const cards=$$(".game-card");
  observeGameCards(cards);
  cards.forEach(el=>{
   el.addEventListener("click",()=>openGame(+el.dataset.game,el));
   el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openGame(+el.dataset.game,el)}});
   el.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse")return;
    const r=el.getBoundingClientRect();
    el.style.setProperty("--spotlight-x",(e.clientX-r.left)+"px");
    el.style.setProperty("--spotlight-y",(e.clientY-r.top)+"px");
    const px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;
    el.style.setProperty("--tilt-x",(px*12).toFixed(2)+"deg");
    el.style.setProperty("--tilt-y",(-py*12).toFixed(2)+"deg");
   });
   el.addEventListener("pointerleave",()=>{el.style.setProperty("--tilt-x","0deg");el.style.setProperty("--tilt-y","0deg")});
   el.addEventListener("pointerdown",()=>el.classList.add("is-pressed"));
   ["pointerup","pointercancel","pointerleave"].forEach(type=>el.addEventListener(type,()=>el.classList.remove("is-pressed")));
  });
  preloadGameCovers();
  renderedSearchQuery=q;hasRenderedGames=true;
 };
 if(searchTransition&&renderedSearchQuery!==null&&renderedSearchQuery!==q&&grid.querySelector(".game-card")){
  clearTimeout(searchRenderTimer);
  grid.classList.add("is-filtering");
  grid.querySelectorAll(".game-card").forEach(card=>card.classList.add("is-filtering-out"));
  searchRenderTimer=setTimeout(()=>{grid.classList.remove("is-filtering");paint()},190);
 }else{
  clearTimeout(searchRenderTimer);grid.classList.remove("is-filtering");paint();
 }
}
function renderVideos(){
 const list=$("#game-video-list");
 if(!list)return;
 const videos=data.videos||[];
 list.innerHTML=videos.length?videos.map((v,i)=>{
  const id=youtubeId(v.url);
  const thumb=id?'<img src="https://img.youtube.com/vi/'+safe(id)+'/hqdefault.jpg" alt="" loading="lazy">':'';
  return '<button class="game-video-card" type="button" data-video="'+i+'"><span class="game-video-thumb">'+thumb+'<span class="game-video-play">▶</span></span><span class="game-video-copy"><strong>'+safe(v.title)+'</strong><small>'+safe(v.category||"遊戲影片")+'</small></span></button>';
 }).join(""):'<div class="empty-state">目前還沒有影片。</div>';
 $$(".game-video-card").forEach(el=>el.addEventListener("click",()=>openVideo(+el.dataset.video)));
}
function renderProfile(){/* Profile data remains available in content management for future site sections. */}
function renderAll(){renderGames();renderVideos();renderLogs();renderProfile()}
function renderLogs(){
 // The redesign moved the journal into the Minecraft detail view.
 // Keep this legacy renderer safe when the old homepage journal nodes are absent.
 const disclosure=$("#journal-disclosure"),toggle=$("#journal-toggle"),list=$("#journal-list");
 if(!disclosure||!toggle||!list)return;
 const logs=[...(data.logs||[])].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
 const count=$("#journal-count");
 if(count)count.textContent=logs.length?`· ${logs.length} 篇`:"";
 toggle.hidden=!logs.length;
 if(!logs.length)disclosure.open=true;
 disclosure.ontoggle=()=>{const label=toggle.querySelector(".journal-toggle-label");if(label)label.textContent=disclosure.open?"收合遊戲日誌":"查看全部日誌"};
 list.innerHTML=logs.length?logs.map((log,index)=>{
  const images=(log.images||[]).map(src=>'<img src="'+safe(src)+'" alt="遊戲截圖" loading="lazy">').join("");
  const id=youtubeId(log.video_url||"");
  const video=id?'<div class="journal-video"><iframe src="https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'" title="'+safe(log.title)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe></div>':'<div class="journal-video journal-video-empty"></div>';
  return '<article class="journal-entry"><div class="journal-copy"><div class="journal-date">'+safe(log.date||"")+'</div><h3>'+safe(log.title||"未命名進度")+(index===0?'<span class="journal-new-badge">NEW</span>':"")+'</h3><p>'+safe(log.content||"").replace(/\n/g,"<br>")+'</p>'+(images?'<div class="journal-images">'+images+'</div>':"")+'</div>'+video+'</article>';
 }).join(""):'<div class="empty-state">目前還沒有遊戲日誌。登入管理介面，新增今天的遊玩進度吧。</div>';
}
function setGameTab(tab){
 $$(".game-detail-tab").forEach(b=>b.classList.toggle("active",b.dataset.gameTab===tab));
 $$(".game-detail-pane").forEach(p=>{const active=p.id==="game-detail-pane-"+tab;p.classList.toggle("active",active);p.hidden=!active});
}
function showModal(id){
  const modal=$("#"+id);if(!modal)return;
  clearTimeout(modal._closeTimer);
  if(id==="game-modal"){
   const cover=modal.querySelector("#modal-cover"),content=modal.querySelector(".modal-content"),card=modal.querySelector(".game-modal-card");
   /* Keep the cover image populated by openGame(). */
   if(content){content.style.clipPath="";content.style.height="";content.style.flex="";content.style.overflow="";content.style.visibility=""}
   if(modal)modal.style.alignItems="";
   if(card)card.style.marginTop="";
   card?.classList.remove("game-transitioning","game-panel-reveal");
  }
  modal.classList.remove("is-closing");modal.classList.add("open");modal.setAttribute("aria-hidden","false");
}
function openGame(i,sourceCard){
  const g=data.games[i];if(!g||gameTransitionState)return;
  const sourceVisual=sourceCard?.querySelector(".game-card-image,.game-card-fallback")||null;
  const sourceOverlay=sourceCard?.querySelector(".game-card-overlay")||null;
  activeGame=g;gameClosing=false;
  if(g.qrcode)preloadQrImage(g.qrcode);
  $("#modal-game-title").innerHTML=g.logo?`<img style="--game-logo-size:${Math.round(Math.max(24,Math.min(120,Number(g.logo_size)||66)))}px" src="${safe(assetPath(g.logo))}" alt="${safe(g.name)}">`:safe(g.name);
  $("#modal-game-title").setAttribute("aria-label",g.name);
  $("#modal-description").textContent=g.description||"";
  $("#modal-player-id").textContent=g.player_id||"未提供";
  $("#modal-cover").innerHTML=(g.cover?`<img src="${safe(assetPath(g.cover))}" alt="" loading="eager" decoding="async">`:"")+'<div class="modal-cover-shade"></div>';
  $("#modal-actions").innerHTML=`${g.invite_url?`<span class="glass-button-mount" id="modal-invite-mount"><a class="button button-primary" href="${safe(g.invite_url)}" target="_blank" rel="noopener">加入好友 ↗</a></span>`:""}${g.qrcode?`<span class="glass-button-mount" id="modal-qr-mount"><button class="button button-quiet" id="show-qr" type="button">顯示 QR Code</button></span>`:""}`;
  $("#modal-qr-wrap").hidden=true;$("#modal-qr-wrap").classList.remove("is-visible");
  if(g.invite_url&&window.mountGameHubGlassButton)window.mountGameHubGlassButton($("#modal-invite-mount"),{children:"加入好友 ↗",className:"gh-glass-button",size:"md",radius:999,blur:2,tintOpacity:.1,baseColor:"#111821",lineColor:"#dcecff",textColor:"#f5f8ff",intensity:1.15,onClick:()=>window.open(g.invite_url,"_blank","noopener,noreferrer")});
  if(g.qrcode){const showQr=()=>{const wrap=$("#modal-qr-wrap");$("#modal-qr").src=g.qrcode;wrap.hidden=false;wrap.classList.remove("is-visible");requestAnimationFrame(()=>wrap.classList.add("is-visible"))};if(window.mountGameHubGlassButton)window.mountGameHubGlassButton($("#modal-qr-mount"),{children:"顯示 QR Code",className:"gh-glass-button gh-glass-button-secondary",size:"md",radius:999,blur:2,tintOpacity:.07,baseColor:"#171a21",lineColor:"#ffffff",textColor:"#e8edf5",onClick:showQr});else $("#modal-actions").querySelector("#show-qr").addEventListener("click",showQr)}
  const hasMinecraftContent=/minecraft/i.test(g.name);
  $('[data-game-tab="journal"]').hidden=!hasMinecraftContent;
  $('[data-game-tab="videos"]').hidden=!hasMinecraftContent;
  setGameTab("info");
  gameTransitionState=null;
  showModal("game-modal");
}
$$("[data-game-tab]").forEach(b=>b.addEventListener("click",()=>setGameTab(b.dataset.gameTab)));
function openVideo(i){const v=data.videos[i];if(!v)return;activeVideo=v;const id=youtubeId(v.url);$("#video-modal-title").textContent=v.title;$("#embed-frame").innerHTML=id?`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1" title="${safe(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`:`<p>無法辨識影片網址。<a href="${safe(v.url)}" target="_blank" rel="noopener">前往 YouTube</a></p>`;showModal("video-modal")}
function runAnimation(element,keyframes,options){
  if(!element)return null;
  try{return element.animate(keyframes,options)}catch(error){console.warn("Game Hub transition animation unavailable",error);return null}
}
function waitAnimation(animation){return animation?animation.finished.catch(()=>{}):Promise.resolve()}
function waitDuration(ms){return new Promise(resolve=>setTimeout(resolve,ms))}
async function waitForVisualReady(visual){
  if(!visual||visual.tagName!=="IMG")return;
  if(!visual.complete)await new Promise(resolve=>{
   let settled=false;const done=()=>{if(settled)return;settled=true;clearTimeout(timer);visual.removeEventListener("load",done);visual.removeEventListener("error",done);resolve()};
   const timer=setTimeout(done,1200);visual.addEventListener("load",done,{once:true});visual.addEventListener("error",done,{once:true});if(visual.complete)done();
  });
  if(typeof visual.decode==="function"){try{await visual.decode()}catch{}}
}
function makeLiveCoverShell(source,sourceOverlay,sourceCard,originRect){
  if(!source||!sourceCard||!originRect||!originRect.width||!originRect.height)return null;
  const cardStyle=getComputedStyle(sourceCard),visualStyle=getComputedStyle(source);
  const shell=document.createElement("div");shell.className="game-cover-live-shell";shell.setAttribute("aria-hidden","true");
  Object.assign(shell.style,{position:"fixed",left:originRect.left+"px",top:originRect.top+"px",width:originRect.width+"px",height:originRect.height+"px",margin:"0",padding:"0",boxSizing:"border-box",borderRadius:cardStyle.borderRadius,border:cardStyle.border,overflow:"hidden",zIndex:"10001",pointerEvents:"none",background:"transparent",visibility:"hidden",willChange:"left,top,width,height,border-radius,border-width,border-color"});
  const visual=source.cloneNode(true);visual.removeAttribute("id");visual.removeAttribute("loading");
  if(visual.tagName==="IMG"){
   visual.loading="eager";visual.decoding="async";if(source.currentSrc)visual.src=source.currentSrc;
   Object.assign(visual.style,{position:"absolute",inset:"0",display:"block",width:"100%",height:"100%",minWidth:"0",minHeight:"0",maxWidth:"none",maxHeight:"none",margin:"0",padding:"0",border:"0",borderRadius:"0",objectFit:visualStyle.objectFit||"cover",objectPosition:visualStyle.objectPosition||"50% 50%",transform:visualStyle.transform||"none",transformOrigin:visualStyle.transformOrigin||"50% 50%",filter:visualStyle.filter||"none",transition:"none",zIndex:"0"});
  }else Object.assign(visual.style,{position:"absolute",inset:"0",display:"grid",width:"100%",height:"100%",minWidth:"0",minHeight:"0",maxWidth:"none",maxHeight:"none",margin:"0",padding:"0",borderRadius:"0",transform:"none",filter:"none",zIndex:"0"});
  shell.appendChild(visual);
  if(sourceOverlay){const overlay=sourceOverlay.cloneNode(true),s=getComputedStyle(sourceOverlay);Object.assign(overlay.style,{position:"absolute",inset:"0",display:"block",width:"100%",height:"100%",margin:"0",padding:"0",zIndex:"1",pointerEvents:"none",background:s.background,opacity:s.opacity});shell.appendChild(overlay)}
  document.body.appendChild(shell);return{shell,visual};
}
function restoreTransitionSource(state){if(state)state.sourceCard?.classList.remove("is-transition-source")}
function animateLiveShell(shell,from,to,duration,easing){
  if(!shell)return null;
  const corners=(radius)=>({borderTopLeftRadius:radius,borderTopRightRadius:radius,borderBottomRightRadius:radius,borderBottomLeftRadius:radius});
  return runAnimation(shell,[{left:from.left+"px",top:from.top+"px",width:from.width+"px",height:from.height+"px",...corners(from.radius),borderWidth:from.borderWidth,borderColor:from.borderColor},{left:to.left+"px",top:to.top+"px",width:to.width+"px",height:to.height+"px",...corners(to.radius),borderWidth:to.borderWidth,borderColor:to.borderColor}],{duration,easing,fill:"both"});
}
function animateLiveVisual(visual,fromTransform,toTransform,fromFilter,toFilter,duration,easing){
  if(!visual)return null;
  return runAnimation(visual,[{transform:fromTransform||"none",filter:fromFilter||"none"},{transform:toTransform||"none",filter:toFilter||"none"}],{duration,easing,fill:"both"});
}
function dockLiveShell(shell,parent,radius){
  if(!shell||!parent)return;parent.appendChild(shell);
  Object.assign(shell.style,{position:"absolute",left:"0",top:"0",right:"0",bottom:"0",width:"100%",height:"100%",margin:"0",padding:"0",borderRadius:radius||"0px",borderWidth:"0px",borderColor:"transparent",borderStyle:"solid",zIndex:"0",overflow:"hidden",willChange:"auto",transform:"none",visibility:"visible"});
}
async function animateGameCardOpen(state){
  const{modal,sourceCard,origin,shell,visual}=state,card=modal.querySelector(".game-modal-card"),cover=modal.querySelector("#modal-cover"),content=card?.querySelector(".modal-content");
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!card||!cover||!content){state.phase="open";return}
  if(!shell||!origin){state.phase="open";return}
  card.classList.add("game-transitioning");
  await waitForVisualReady(visual);if(gameTransitionState!==state)return;
  sourceCard.classList.add("is-transition-source");shell.style.visibility="visible";
  if(reduce){dockLiveShell(shell,cover,"0px");card.classList.remove("game-transitioning");state.phase="open";return}
  // Measure the fully expanded dialog first, then pin its top edge.
  // This keeps the cover stationary while the information panel grows below it.
  const expandedRect=card.getBoundingClientRect();
  const modalPadding=parseFloat(getComputedStyle(modal).paddingTop)||0;
  modal.style.alignItems="flex-start";
  card.style.marginTop=Math.max(0,expandedRect.top-modalPadding)+"px";
  const panelHeight=content.getBoundingClientRect().height;
  content.style.height="0px";
  content.style.flex="0 0 auto";
  content.style.overflow="hidden";
  content.style.visibility="visible";
  const rect=cover.getBoundingClientRect();
  const from={left:origin.left,top:origin.top,width:origin.width,height:origin.height,radius:state.sourceRadius,borderWidth:state.sourceBorderWidth,borderColor:state.sourceBorderColor};
  const to={left:rect.left,top:rect.top,width:rect.width,height:rect.height,radius:"0px",borderWidth:"0px",borderColor:"transparent"};
  const move=animateLiveShell(shell,from,to,680,"cubic-bezier(.22,.72,.18,1)");
  const visualMove=animateLiveVisual(visual,visual?.style.transform,"none",visual?.style.filter,"none",680,"cubic-bezier(.22,.72,.18,1)");
  state.coverAnimation=move;await Promise.all([waitAnimation(move),waitAnimation(visualMove)]);if(gameTransitionState!==state)return;
  move?.cancel();visualMove?.cancel();if(visual){visual.style.transform="none";visual.style.filter="none"}
  dockLiveShell(shell,cover,"0px");
  card.classList.add("game-panel-reveal");
  const panel=runAnimation(content,[{height:"0px"},{height:panelHeight+"px"}],{duration:520,easing:"cubic-bezier(.18,.78,.2,1)",fill:"both"});
  state.panel=panel;await waitAnimation(panel);if(gameTransitionState!==state)return;
  panel?.cancel();state.panel=null;
  content.style.height="";content.style.flex="";content.style.overflow="";content.style.visibility="";
  card.classList.remove("game-panel-reveal","game-transitioning");
  state.coverAnimation=null;state.phase="open";
}
async function closeModal(id){
  const modal=$("#"+id);if(!modal)return;
  if(id!=="game-modal"){finishCloseModal(id);return}
  if(gameClosing)return;
  gameClosing=true;
  modal.classList.add("is-closing");
  clearTimeout(modal._closeTimer);
  modal._closeTimer=setTimeout(()=>{
    finishCloseModal(id);
    gameClosing=false;
    activeGame=null;
  },520);
}
function finishCloseModal(id){
 const modal=$("#"+id);if(!modal)return;
 modal.classList.remove("open");modal.classList.remove("is-closing");
 modal.setAttribute("aria-hidden","true");clearTimeout(modal._closeTimer);
 modal._closeTimer=setTimeout(()=>{if(!modal.classList.contains("open")&&id==="video-modal")$("#embed-frame").innerHTML=""},430);
}

$$("[data-close]").forEach(b=>b.addEventListener("click",()=>closeModal(b.dataset.close)));
$$(".modal-backdrop").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)closeModal(m.id)}));
document.addEventListener("keydown",e=>{if(e.key==="Escape")$$(".modal-backdrop.open").forEach(m=>closeModal(m.id))});
$("#copy-id").addEventListener("click",async()=>{if(!activeGame?.player_id)return toast("沒有可複製的玩家 ID");try{await navigator.clipboard.writeText(activeGame.player_id);toast("玩家 ID 已複製")}catch{toast("瀏覽器不允許複製，請手動選取")}});
$("#game-search").addEventListener("input",()=>renderGames(true));
let pageLightFrame=0;
window.addEventListener("pointermove",event=>{if(event.pointerType!=="mouse"||pageLightFrame)return;pageLightFrame=requestAnimationFrame(()=>{document.body.style.setProperty("--page-light-x",event.clientX+"px");document.body.style.setProperty("--page-light-y",event.clientY+"px");pageLightFrame=0})},{passive:true});
$$("[data-nav]").forEach(a=>a.addEventListener("click",()=>{$$("[data-nav]").forEach(x=>x.classList.toggle("active",x===a))}));
$("#admin-open-root").addEventListener("click",async(event)=>{if(!event.target.closest("button"))return;if(!adminSession){location.href=API_BASE+"/auth/login";return}const modal=$("#admin-modal"),loading=$("#admin-loading");loading.hidden=false;showModal("admin-modal");try{await api("/api/me");const cloud=await api("/api/data");data={games:cloud.games,videos:cloud.videos,logs:cloud.logs||[],profile:cloud.profile};renderAll();preloadGameQrs();refreshAdmin();loading.hidden=true}catch(e){closeModal("admin-modal");sessionStorage.removeItem("gamehub-session");adminSession="";toast("登入已失效，請重新登入");location.href=API_BASE+"/auth/login"}});
$("#admin-logout").addEventListener("click",async()=>{try{await api("/auth/logout",{method:"POST"})}catch{}sessionStorage.removeItem("gamehub-session");adminSession="";closeModal("admin-modal");toast("已登出管理帳號")});
$$(".admin-tab").forEach(b=>b.addEventListener("click",()=>{$$(".admin-tab").forEach(x=>x.classList.toggle("active",x===b));$$(".admin-pane").forEach(x=>x.classList.remove("active"));$("#pane-"+b.dataset.tab).classList.add("active")}));
function refreshAdmin(){ $("#admin-journal-list").innerHTML=(data.logs||[]).map((log,i)=>`<div class="admin-row"><span>${safe(log.date)} · ${safe(log.title)}</span><button data-edit-journal="${i}">編輯</button><button class="delete" data-delete-journal="${i}">刪除</button></div>`).join("")||"<div class=empty-state>尚無每日進度</div>";$("#admin-game-list").innerHTML=data.games.map((g,i)=>`<div class="admin-row"><span>${safe(g.name)} <small>· ${safe(g.category)}</small></span><button data-edit-game="${i}">編輯</button><button class="delete" data-delete-game="${i}">刪除</button></div>`).join("")||"<div class='empty-state'>尚無遊戲</div>";$("#admin-video-list").innerHTML=data.videos.map((v,i)=>`<div class="admin-row"><span>${safe(v.title)}</span><button data-edit-video="${i}">編輯</button><button class="delete" data-delete-video="${i}">刪除</button></div>`).join("")||"<div class='empty-state'>尚無影片</div>";$("#p-name").value=data.profile.name||"";$("#p-avatar").value=data.profile.avatar||"";$("#p-bio").value=data.profile.bio||"";$("#p-social").value=(data.profile.social||[]).map(s=>`${s.name} | ${s.url}`).join("\n")}

function resetJournalForm(){$("#journal-form").reset();$("#journal-edit-index").value="";$("#j-date").value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);$("#journal-form-heading").textContent="新增每日進度"}
$("#journal-form-reset").addEventListener("click",resetJournalForm);
resetJournalForm();
$("#admin-journal-list").addEventListener("click",e=>{
 const edit=e.target.dataset.editJournal,del=e.target.dataset.deleteJournal;
 if(del!==undefined){data.logs.splice(+del,1);saveDraft();refreshAdmin()}
 if(edit!==undefined){const log=data.logs[+edit];$("#journal-edit-index").value=edit;$("#j-date").value=log.date||"";$("#j-title").value=log.title||"";$("#j-content").value=log.content||"";$("#j-video").value=log.video_url||"";$("#j-images").value="";$("#journal-form-heading").textContent="編輯每日進度（可追加圖片）";$("#journal-form").scrollIntoView({behavior:"smooth",block:"center"})}
});
function bytesToBase64(buffer){const bytes=new Uint8Array(buffer);let binary="";for(let i=0;i<bytes.length;i+=32768)binary+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(binary)}
$("#journal-form").addEventListener("submit",async e=>{
 e.preventDefault();const submit=e.submitter;submit.disabled=true;submit.textContent="正在上傳與儲存…";
 try{
  const images=[];const edit=$("#journal-edit-index").value;
  if(edit!=="")images.push(...(data.logs[+edit].images||[]));
  for(const file of $("#j-images").files){
   if(file.size>5*1024*1024)throw new Error(file.name+" 超過 5 MB");
   if(!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type))throw new Error(file.name+" 格式不支援");
   const uploaded=await api("/api/upload",{method:"POST",body:JSON.stringify({name:file.name,content_type:file.type,content:bytesToBase64(await file.arrayBuffer())})});
   images.push(uploaded.path);
  }
  const entry={date:$("#j-date").value,title:$("#j-title").value.trim(),content:$("#j-content").value.trim(),images,video_url:$("#j-video").value.trim()};
  if(entry.video_url&&!youtubeId(entry.video_url))throw new Error("影片網址目前只支援 YouTube");
  if(edit==="")data.logs.unshift(entry);else data.logs[+edit]=entry;
  await saveDraft();refreshAdmin();resetJournalForm();
 }catch(err){toast("儲存失敗："+err.message)}
 finally{submit.disabled=false;submit.textContent="儲存每日進度"}
});
function resetGameForm(){ $("#game-form").reset();$("#g-cover").value="";$("#g-cover-file").value="";$("#g-logo").value="";$("#g-logo-file").value="";$("#g-logo-size").value="";$("#g-logo-x").value="0";$("#g-logo-y").value="0";$("#g-qr").value="";$("#game-edit-index").value="";$("#game-form-heading").textContent="新增遊戲";refreshGameLogoPreview()}
$("#game-form-reset").addEventListener("click",resetGameForm);

let logoPreviewObjectUrl="",coverPreviewObjectUrl="",lastLogoPreviewFile=null,lastCoverPreviewFile=null;
function previewImageSource(file,hiddenValue,kind){
 const isLogo=kind==="logo";
 const lastFile=isLogo?lastLogoPreviewFile:lastCoverPreviewFile;
 let objectUrl=isLogo?logoPreviewObjectUrl:coverPreviewObjectUrl;
 if(file!==lastFile){
  if(objectUrl)URL.revokeObjectURL(objectUrl);
  objectUrl=file?URL.createObjectURL(file):"";
  if(isLogo){lastLogoPreviewFile=file;logoPreviewObjectUrl=objectUrl}
  else{lastCoverPreviewFile=file;coverPreviewObjectUrl=objectUrl}
 }
 return objectUrl||hiddenValue;
}
function refreshGameLogoPreview(){
 const img=$("#g-logo-preview"),placeholder=$("#g-logo-preview-empty");
 const cover=$("#g-cover-preview"),coverPlaceholder=$("#g-cover-preview-empty");
 if(!img||!placeholder||!cover||!coverPlaceholder)return;
 const logoSrc=previewImageSource($("#g-logo-file").files[0],$("#g-logo").value.trim(),"logo");
 const coverSrc=previewImageSource($("#g-cover-file").files[0],$("#g-cover").value.trim(),"cover");
 img.hidden=!logoSrc;placeholder.hidden=!!logoSrc;if(logoSrc&&img.src!==new URL(logoSrc,document.baseURI).href)img.src=logoSrc;
 cover.hidden=!coverSrc;coverPlaceholder.hidden=!!coverSrc;if(coverSrc&&cover.src!==new URL(coverSrc,document.baseURI).href)cover.src=coverSrc;
 const size=Math.round(Math.max(24,Math.min(120,Number($("#g-logo-size").value)||52)));
 const x=Math.round(Math.max(-100,Math.min(100,Number($("#g-logo-x").value)||0)));
 const y=Math.round(Math.max(-50,Math.min(50,Number($("#g-logo-y").value)||0)));
 img.style.setProperty("--preview-logo-size",size+"px");
 img.style.setProperty("--preview-logo-x",x+"px");
 img.style.setProperty("--preview-logo-y",y+"px");
 const sizeValue=$("#g-logo-size-value");if(sizeValue)sizeValue.textContent=size+" px";
 const xValue=$("#g-logo-x-value");if(xValue)xValue.textContent=(x>0?"+":"")+x+" px";
 const yValue=$("#g-logo-y-value");if(yValue)yValue.textContent=(y>0?"+":"")+y+" px";
}
["g-logo-size","g-logo-x","g-logo-y"].forEach(id=>$("#"+id).addEventListener("input",refreshGameLogoPreview));
$("#g-logo-file").addEventListener("change",refreshGameLogoPreview);
$("#g-cover-file").addEventListener("change",refreshGameLogoPreview);
$("#admin-game-list").addEventListener("click",e=>{const edit=e.target.dataset.editGame,del=e.target.dataset.deleteGame;if(del!==undefined){data.games.splice(+del,1);saveDraft();refreshAdmin()}if(edit!==undefined){const g=data.games[+edit];$("#game-edit-index").value=edit;$("#g-name").value=g.name;$("#g-player").value=g.player_id||"";$("#g-cover").value=g.cover||"";$("#g-cover-file").value="";$("#g-logo").value=g.logo||"";$("#g-logo-file").value="";$("#g-logo-size").value=g.logo_size||"";$("#g-logo-x").value=g.logo_x||0;$("#g-logo-y").value=g.logo_y||0;$("#g-invite").value=g.invite_url||"";$("#g-qr").value=g.qrcode||"";$("#g-qr-file").value="";$("#g-description").value=g.description||"";$("#game-form-heading").textContent="編輯遊戲";refreshGameLogoPreview();$("#game-form").scrollIntoView({behavior:"smooth",block:"center"})}});
async function uploadGameImage(file,folder="covers"){if(!file)return "";if(file.size>5*1024*1024)throw new Error(file.name+" 超過 5 MB");if(!["image/png","image/jpeg","image/webp","image/gif"].includes(file.type))throw new Error(file.name+" 格式不支援");const uploaded=await api("/api/upload",{method:"POST",body:JSON.stringify({name:file.name,folder,content_type:file.type,content:bytesToBase64(await file.arrayBuffer())})});return uploaded.path}
$("#game-form").addEventListener("submit",async e=>{e.preventDefault();const submit=e.submitter;submit.disabled=true;submit.textContent="正在上傳與儲存…";try{const coverFile=$("#g-cover-file").files[0],logoFile=$("#g-logo-file").files[0],qrFile=$("#g-qr-file").files[0];const cover=coverFile?await uploadGameImage(coverFile,"covers"):$("#g-cover").value.trim();const logo=logoFile?await uploadGameImage(logoFile,"logos"):$("#g-logo").value.trim();const qrcode=qrFile?await uploadGameImage(qrFile,"qrcodes") : $("#g-qr").value.trim();const i=$("#game-edit-index").value;const previous=i===""?{}:data.games[+i];const logoSizeRaw=$("#g-logo-size").value.trim();const logoX=Math.round(Math.max(-100,Math.min(100,Number($("#g-logo-x").value)||0)));const logoY=Math.round(Math.max(-50,Math.min(50,Number($("#g-logo-y").value)||0)));const g={...previous,name:$("#g-name").value.trim(),player_id:$("#g-player").value.trim(),cover,logo,invite_url:$("#g-invite").value.trim(),qrcode,description:$("#g-description").value.trim()};if(logoSizeRaw==="")delete g.logo_size;else g.logo_size=Math.round(Math.max(24,Math.min(120,Number(logoSizeRaw)||52)));if(logoX===0)delete g.logo_x;else g.logo_x=logoX;if(logoY===0)delete g.logo_y;else g.logo_y=logoY;if(i==="")data.games.push(g);else data.games[+i]=g;await saveDraft();refreshAdmin();resetGameForm()}catch(err){toast("儲存失敗："+err.message)}finally{submit.disabled=false;submit.textContent="儲存遊戲"}});
function resetVideoForm(){$("#video-form").reset();$("#video-edit-index").value="";$("#video-form-heading").textContent="新增影片"}
$("#video-form-reset").addEventListener("click",resetVideoForm);
$("#admin-video-list").addEventListener("click",e=>{const edit=e.target.dataset.editVideo,del=e.target.dataset.deleteVideo;if(del!==undefined){data.videos.splice(+del,1);saveDraft();refreshAdmin()}if(edit!==undefined){const v=data.videos[+edit];$("#video-edit-index").value=edit;$("#v-title").value=v.title;$("#v-url").value=v.url;$("#v-category").value=v.category||"";$("#v-description").value=v.description||"";$("#video-form-heading").textContent="編輯影片";$("#video-form").scrollIntoView({behavior:"smooth",block:"center"})}});
$("#video-form").addEventListener("submit",e=>{e.preventDefault();const v={title:$("#v-title").value.trim(),url:$("#v-url").value.trim(),category:$("#v-category").value.trim(),description:$("#v-description").value.trim()};if(!youtubeId(v.url))return toast("請輸入有效的 YouTube 網址");const i=$("#video-edit-index").value;if(i==="")data.videos.push(v);else data.videos[+i]=v;saveDraft();refreshAdmin();resetVideoForm()});
$("#profile-form").addEventListener("submit",e=>{e.preventDefault();data.profile={name:$("#p-name").value.trim(),avatar:$("#p-avatar").value.trim(),bio:$("#p-bio").value.trim(),social:$("#p-social").value.split("\n").map(x=>x.split("|")).filter(x=>x.length>=2).map(x=>({name:x[0].trim(),url:x.slice(1).join("|").trim()})).filter(x=>x.name&&x.url)};saveDraft();refreshAdmin()});
function download(name,obj){const blob=new Blob([JSON.stringify(obj,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;a.click();URL.revokeObjectURL(a.href)}
$("#export-all").addEventListener("click",()=>{download("games.json",data.games);setTimeout(()=>download("videos.json",data.videos),250);setTimeout(()=>download("profile.json",data.profile),500);toast("已匯出三份 JSON，請放回 data 資料夾")});
$("#import-file").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const obj=JSON.parse(await f.text());if(Array.isArray(obj)){if(f.name.toLowerCase().includes("video"))data.videos=obj;else if(f.name.toLowerCase().includes("game"))data.games=obj;else throw Error("請使用 games.json 或 videos.json 檔名")}else if(obj&&obj.games&&obj.videos&&obj.profile){data=obj}else if(obj&&typeof obj==="object"&&("name" in obj||"bio" in obj)){data.profile=obj}else{throw Error("格式不符")};saveDraft();refreshAdmin();toast("資料匯入成功")}catch(err){toast("匯入失敗：請確認 JSON 格式與檔名")};e.target.value=""});
$("#reset-data").addEventListener("click",()=>{if(confirm("確定還原範例資料？目前草稿會被覆蓋。")){data=structuredClone(SAMPLE);saveDraft();refreshAdmin()}});
if($("#year"))$("#year").textContent=new Date().getFullYear();resetGameForm();
loadData();


// Liquid-glass touch response: retargets immediately and never queues animations.
(function(){
  const selector = [
    "#personal-home-root .personal-home-button","#admin-open-root .admin-trigger",
    ".button",".small-button",".admin-tab",".admin-row button",".game-detail-tab",
    ".modal-close",".filter-chip",".game-card-open",".game-video-card",
    ".modal-actions .gh-glass-button",".specular-button",".hero-tools .search-box"
  ].join(",");
  let active = null;
  function point(event){
    const control = event.target.closest?.(selector);
    if(!control)return null;
    const rect = control.getBoundingClientRect();
    const x = Math.max(0,Math.min(1,(event.clientX-rect.left)/Math.max(1,rect.width)));
    const y = Math.max(0,Math.min(1,(event.clientY-rect.top)/Math.max(1,rect.height)));
    control.style.setProperty("--liquid-px",(x*100).toFixed(1)+"%");
    control.style.setProperty("--liquid-py",(y*100).toFixed(1)+"%");
    return {control,x,y};
  }
  document.addEventListener("pointermove",event=>{point(event)},{passive:true});
  document.addEventListener("pointerdown",event=>{
    const hit=point(event);
    if(!hit)return;
    if(active&&active!==hit.control){
      active.style.removeProperty("--liquid-sx");
      active.style.removeProperty("--liquid-sy");
    }
    active=hit.control;
    const stretchX=1+Math.abs(hit.x-.5)*.045;
    const stretchY=1+Math.abs(hit.y-.5)*.035;
    active.style.setProperty("--liquid-sx",stretchX.toFixed(3));
    active.style.setProperty("--liquid-sy",stretchY.toFixed(3));
  },{passive:true});
  function settle(){
    if(!active)return;
    active.style.removeProperty("--liquid-sx");
    active.style.removeProperty("--liquid-sy");
    active=null;
  }
  document.addEventListener("pointerup",settle,{passive:true});
  document.addEventListener("pointercancel",settle,{passive:true});
})();
