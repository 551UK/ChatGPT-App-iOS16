"use strict";
const {firefox}=require("playwright");
const fs=require("node:fs");
const assert=require("node:assert/strict");
const source=fs.readFileSync(process.env.SHELL_JS||"web/chatgpt-app-shell.js","utf8");
// Geometry measured on device: both icons are 16px, but Sidebar's lines are
// 1/12 of its size and New Chat's only 1/15.
const W=1.333;
const svg=(box,body,line)=>process.env.STROKED?
 `<svg width="16" height="16" viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="${W}"><path d="${line}"/></svg>`:
 `<svg width="16" height="16" viewBox="0 0 ${box} ${box}" fill="currentColor"><path fill-rule="evenodd" d="${body}"/></svg>`;
const side=()=>svg(16,"M0 1H16V15H0ZM1.333 2.333V13.667H14.667V2.333ZM3 4H4.333V12H3Z","M.667 1.667H15.333V14.333H.667Z");
const pen=()=>svg(20,"M3 3H17V17H3ZM4.333 4.333V15.667H15.667V4.333ZM8 11L13 6L14 7L9 12Z","M3.667 3.667H16.333V16.333H3.667Z");
const markup=`<!doctype html><title>t</title><style>body{margin:0}#page-header{height:56px;display:flex;gap:14px;align-items:center;padding:0 12px}
button{width:32px;height:32px;padding:0;border:0;background:none;display:grid;place-items:center}</style><main><header id="page-header"><button aria-label="Open sidebar">${side()}</button><button aria-label="New chat">${pen()}</button><button aria-label="Share" style="margin-left:auto">${side()}</button></header></main>`;
(async()=>{
 const b=await firefox.launch();const page=await b.newPage({viewport:{width:430,height:400},deviceScaleFactor:3});
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route("http://fixture.test/**",r=>r.fulfill({contentType:"text/html",body:markup}));
 await page.addInitScript({content:source});await page.goto("http://fixture.test/c/one");
 // Ink along a line through the icon's bottom edge = rendered line thickness.
 const measure=async(name)=>{
  const shot=await page.screenshot({path:process.env.SHOT});
  return page.evaluate(async([u,name])=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement("canvas");c.width=i.width;c.height=i.height;const x=c.getContext("2d");x.drawImage(i,0,0);
   const r=document.querySelector(`#page-header [aria-label="${name}"] svg`).getBoundingClientRect();
   const d=x.getImageData(Math.round((r.left+r.width*.5)*3),Math.round((r.top+r.height*.72)*3),1,Math.round(r.height*.3*3)).data;let n=0;for(let k=0;k<d.length;k+=4)n+=1-d[k]/255;return n;},["data:image/png;base64,"+shot.toString("base64"),name]);
 };
 const check=async label=>{const s=await measure("Open sidebar"),n=await measure("New chat");console.log(label,"sidebar",s.toFixed(2),"new chat",n.toFixed(2));assert(Math.abs(s-n)<.35,label+": line thickness must match");assert(s>5.2&&s<6,label+": Sidebar keeps its natural weight");};
 await page.waitForTimeout(3500);await check("settled");
 await page.evaluate(h=>{const b=document.querySelector('[aria-label="New chat"]');b.className="";b.removeAttribute("style");b.innerHTML=h;},pen());
 await page.waitForTimeout(200);await check("after React replacement");
 // Every painted frame must keep both icons at one size and weight.
 await page.evaluate(()=>{window.__seen={};window.__frames=0;const tick=()=>{requestAnimationFrame(()=>{window.__frames++;
  for(const n of ["Open sidebar","New chat"]){const e=document.querySelector(`#page-header [data-n="${n}"]`)||document.querySelector(`#page-header [aria-label="${n}"]`);if(!e)continue;
   const v=e.querySelector("svg");const c=getComputedStyle(v);const st=c.stroke==="none"?0:parseFloat(c.strokeWidth);
   const k=[n,getComputedStyle(e).transform,st.toFixed(2),c.filter,getComputedStyle(e).color].join("|");window.__seen[k]=(window.__seen[k]||0)+1;}
  setTimeout(tick,0);});};tick();});
 const pause=()=>page.waitForTimeout(250);
 for(let round=0;round<3;round++){
  await page.evaluate(()=>{for(const b of document.querySelectorAll("#page-header button")){b.className="r";b.removeAttribute("style");}});await pause();
  await page.evaluate(()=>{for(const v of document.querySelectorAll("#page-header button svg"))v.outerHTML=v.outerHTML;});await pause();
  await page.evaluate(()=>{const h=document.querySelector("#page-header"),n=document.createElement("header");n.id="page-header";n.innerHTML=h.innerHTML.replace(/ (class|style)="[^"]*"/g,"");h.replaceWith(n);});await pause();
  await page.evaluate(()=>{const h=document.querySelector("#page-header");h.insertBefore(h.children[1],h.children[0]);});await pause();
  await page.evaluate(()=>{const d=document.createElement("div");d.id="browser-sidebar-popover";d.style.cssText="position:fixed;inset:0 25% 0 0;background:#fff;z-index:50";d.innerHTML='<button aria-label="New chat"><svg width="16" height="16"></svg></button>';document.body.append(d);const m=document.querySelector("main");m.style.transition="transform .15s";m.style.transform="scale(.9) translateX(60px)";});await pause();
  await page.evaluate(()=>{document.querySelector("#browser-sidebar-popover").remove();document.querySelector("main").style.transform="";});await pause();
  await page.evaluate(r=>{history.pushState(null,"","/c/n"+r);document.title="n"+r;const f=document.querySelector("main");for(let i=0;i<300;i++){const p=document.createElement("p");p.textContent="t"+i;f.append(p);}scrollTo(0,500);dispatchEvent(new Event("resize"));},round);await pause();
  await page.evaluate(()=>{scrollTo(0,0);dispatchEvent(new Event("focus"));});await pause();
 }
 const seen=await page.evaluate(()=>[window.__frames,window.__seen]);
 console.log("frames",seen[0],JSON.stringify(seen[1],null,1));
 assert(seen[0]>100);assert.equal(Object.keys(seen[1]).length,2,"each icon must have exactly one look on every frame");
 await page.waitForTimeout(300);await check("after stress");
 assert.deepEqual(errors,[]);await b.close();console.log("PASS");
})().catch(e=>{console.error(e.message);process.exit(1);});
