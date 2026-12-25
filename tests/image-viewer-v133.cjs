"use strict";
const {firefox}=require("playwright");
const fs=require("node:fs");
const assert=require("node:assert/strict");
const source=fs.readFileSync(process.env.SHELL_JS||"web/chatgpt-app-shell.js","utf8");
const SVG='<svg viewBox="0 0 24 24"><path d="M4 4L20 20"/></svg>';
const PIC="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"><rect width="800" height="500" fill="skyblue"/></svg>');
const markup=`<!doctype html><title>t</title><style>
body{margin:0;background:#fff}#page-header{position:sticky;top:0;z-index:20;height:56px;display:flex;gap:20px;align-items:center;padding:0 16px;pointer-events:none}
#page-header button{pointer-events:auto}button{width:32px;height:32px;border:0;background:none;padding:4px}svg{width:22px;height:22px;stroke:#000}
.share{margin-left:auto}.viewer{position:fixed;inset:0;z-index:10;background:#fff}.bar{position:absolute;top:10px;right:12px;display:flex;gap:12px}
.bar button{background:rgb(255,0,0)}.viewer img{position:absolute;top:120px;width:100%}.fixedbar{position:fixed;top:10px;right:12px;z-index:10}
</style><main id="main"><header id="page-header"><button aria-label="Open sidebar">${SVG}</button><button aria-label="New chat">${SVG}</button><button aria-label="Share" class="share">${SVG}</button></header>
<article data-testid="conversation-turn-1"><img id="pic" src='${PIC}' width="400"><div style="height:2000px"></div>
<div style="position:absolute;top:300px;right:10px"><button>${SVG}</button><button>${SVG}</button></div></article></main>`;
const BAR=`<button aria-label="Share image">${SVG}</button><button aria-label="Save">${SVG}</button><button aria-label="Close" id="x">${SVG}</button>`;
(async()=>{
 const b=await firefox.launch();
 for(const kind of ["body","dialog","in-main","in-turn","separate-bar"]) {
  const page=await b.newPage({viewport:{width:430,height:932}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.route("http://fixture.test/**",r=>r.fulfill({contentType:"text/html",body:markup}));
  await page.addInitScript({content:source});
  await page.goto("http://fixture.test/c/one");
  await page.evaluate(([kind,BAR,PIC])=>{
   document.querySelector("#pic").onclick=()=>setTimeout(()=>{
    const v=document.createElement("div");v.id="v";
    if(kind==="separate-bar"){v.innerHTML=`<img style="position:fixed;top:120px;left:0;width:100%" src='${PIC}'><div class="fixedbar bar">${BAR}</div>`;}
    else{v.className="viewer";v.innerHTML=`<div class="bar">${BAR}</div><img src='${PIC}'>`;}
    if(kind==="dialog")v.setAttribute("role","dialog");
    (kind==="in-main"||kind==="separate-bar"?document.querySelector("#main"):kind==="in-turn"?document.querySelector("article"):document.body).append(v);
    const share=document.querySelector("#page-header .share");share.remove();
    v.querySelector("#x").onclick=()=>{v.remove();document.querySelector("#page-header").append(share);};
   },60);
  },[kind,BAR,PIC]);
  const strip=()=>page.evaluate(()=>getComputedStyle(document.querySelector("#page-header")).backgroundImage);
  await page.waitForTimeout(3300);
  assert((await strip()).includes("rgb(255, 255, 255)"),kind+": strip before");
  // Message controls scrolled behind the strip must not clear it.
  await page.evaluate(()=>{scrollTo(0,290);dispatchEvent(new Event("resize"));});
  await page.waitForTimeout(400);
  assert((await strip()).includes("rgb(255, 255, 255)"),kind+": strip kept over chat buttons");
  await page.evaluate(()=>scrollTo(0,0));
  await page.click("#pic",{position:{x:100,y:150}});
  await page.waitForTimeout(500);
  const shot=await page.screenshot({path:process.env.SHOT?`${process.env.SHOT}-${kind}.png`:undefined});
  const red=await page.evaluate(async u=>{const i=new Image();i.src=u;await i.decode();const c=document.createElement("canvas");c.width=i.width;c.height=i.height;const x=c.getContext("2d");x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,60).data;let n=0;for(let k=0;k<d.length;k+=4)if(d[k]>200&&d[k+1]<60)n++;return n;},"data:image/png;base64,"+shot.toString("base64"));
  assert(red>1500,kind+": viewer buttons must be visible, red pixels="+red);
  assert.equal(await page.$eval("#x",e=>getComputedStyle(e).transform),"none",kind+": viewer buttons not resized");
  await page.click("#x");
  await page.waitForTimeout(100);
  assert((await strip()).includes("rgb(255, 255, 255)"),kind+": strip restored after close");
  assert.deepEqual(errors,[]);
  await page.close();console.log("PASS",kind);
 }
 await b.close();
})().catch(e=>{console.error(e.message);process.exit(1);});
