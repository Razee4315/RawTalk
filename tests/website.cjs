// Run with Node 22+, playwright-core and axe-core against the deployed product site.
// The browser uses a new context. No user cookies, accounts or Windows binaries are used.
const { chromium } = require("playwright-core");
const axeSource = require("axe-core").source;
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");

const root = new URL("https://razee4315.github.io/RawTalk/");
const errors = [];
const widths = [[1440,900],[390,844],[320,640],[360,720],[375,812],[430,932],[480,900],[540,720],[600,900],[667,375],[768,1024],[820,1180],[900,700],[1024,768],[1280,720],[1366,768],[1536,864],[1920,1080],[2560,1080]];
const fileHash = bytes => createHash("sha256").update(bytes).digest("hex");
const report = (condition, label) => {
  console.log(condition ? "PASS" : "FAIL", label);
  if (!condition) errors.push(label);
};
const note = (label, value) => console.log("INFO", label, JSON.stringify(value));
// Save optional snapshots only in an explicit local review run.
const { mkdtempSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const frames = process.argv.includes("--screens") ? mkdtempSync(join(tmpdir(), "rawtalk-website-")) : null;
if (frames) console.log("Review screenshots", frames);
const capture = async (page, name) => {
  if (!frames) return;
  assert.equal(new URL(page.url()).origin, root.origin);
  await page.screenshot({
    path: join(frames, name + ".jpg"),
    type: "jpeg",
    quality: 88,
    scale: "css",
    animations: "disabled"
  });
};
const get = async path => {
  const url = new URL(path, root);
  assert.equal(url.origin, root.origin);
  assert.ok(url.pathname.startsWith(root.pathname));
  const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, url.href);
  return Buffer.from(await response.arrayBuffer());
};

async function files() {
  const names = ["index.html","site.css","site.js","previews/share.jpg","previews/desktop.jpg","previews/phone.jpg","assets/dawn.webp","assets/dawn-mobile.webp",
    "assets/mark.svg","assets/geist.woff2","assets/Geist-LICENSE.txt","LICENSE.txt","downloads/SHA256SUMS.txt"];
  for (const prefix of ["home","waiting","join","chat"]) {
    names.push("assets/" + prefix + ".png","assets/" + prefix + "-compact.png");
  }
  for (const name of names) {
    const body = await get(name);
    report(fileHash(body) === fileHash(readFileSync(name)), name + " matches deployed bytes");
  }
  for (const record of readFileSync("downloads/SHA256SUMS.txt","utf8").trim().split(/\r?\n/)) {
    const [hash,name] = record.split("  ");
    assert.match(name,/^RawTalk[-_.a-zA-Z0-9]+$/);
    const data = await get("downloads/" + name);
    report(fileHash(data) === hash, "Live SHA-256 " + name + " " + data.length);
  }
}

async function audit(page, position) {
  const issues = await page.evaluate(async () => {
    const result = await window.axe.run(document, {
      runOnly: { type:"tag", values:["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] },
      resultTypes: ["violations"]
    });
    return result.violations.map(v => [v.id, v.impact, v.nodes.map(n=>[n.target, n.failureSummary])]);
  });
  note("axe " + position, issues);
  report(!issues.length, "Automated accessibility " + position);
}
async function settled(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(i=>i.loading !== "lazy").map(i=>i.decode()));
    await new Promise(done=>requestAnimationFrame(()=> requestAnimationFrame(()=>done())));
  });
}

async function review(browser, width, height) {
  const id = width + "x" + height;
  const page = await browser.newPage({
    viewport: {width, height}, reducedMotion:"reduce", locale:"en-US", acceptDownloads:false
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror",e => errors.push(id + " " + e.message));
  page.on("console",m=> {if (m.type()==="error") console.log("ERROR",id, m.text().slice(0,300));});
  page.on("requestfailed",r=>{ if (!r.failure()?.errorText?.includes("ABORTED")) errors.push(r.url()); });
  try {
    const response = await page.goto(root.href, {waitUntil:"load"});
    assert.equal(response.status(),200);
    assert.equal(new URL(page.url()).origin,root.origin);
    await settled(page);
    const checks = await page.evaluate(() => {
      const rect = sel => document.querySelector(sel).getBoundingClientRect();
      const actions = rect(".actions");
      const first = rect(".first"),second = rect(".second");
      return {
        overflow:document.documentElement.scrollWidth - document.documentElement.clientWidth,
        hero:Math.round(rect(".hero").height),
        photo:document.querySelector(".dawn").currentSrc.split("/").pop(),
        first:Math.round(first.top),second:Math.round(second.top),
        actionsEnd:Math.ceil(actions.bottom),gap:Math.floor(Math.min(first.top,second.top)-actions.bottom),
        bubbleGap:Math.floor(second.left - first.right),
        centering:Math.round(Math.abs(rect("h1").left + rect("h1").right - document.documentElement.clientWidth)),
        menu:rect(".menu").width>0, font:document.fonts.check("510 42px Geist")
      };
    });
    note("viewport " + id,checks);
    report(checks.overflow<=1 && checks.gap>12 && checks.bubbleGap>4 && checks.centering<2 &&
      checks.menu===(width<=720) && checks.font && checks.photo===(width/height<=.8?"dawn-mobile.webp":"dawn.webp"),"Hero geometry " + id);
    if ([1440,390,540,320].includes(width)) await capture(page, "hero" + width);
    if (width===667 || width===540 || width===768) {
      await page.locator(".watch").click();
      await page.locator("dialog img").evaluate(el=>el.decode());
      await capture(page,"tour"+width);
      const fits = await page.locator("dialog").evaluate(dialog => {
        const controls = dialog.querySelector(".transport").getBoundingClientRect();
        return controls.bottom <= innerHeight && controls.left >= 0 && controls.right <= innerWidth;
      });
      report(fits, "Tour fit " + id);
      await page.keyboard.press("Escape");
    }
    if (![1440,390,320].includes(width)) return;
    await page.evaluate(axeSource);
    await audit(page, id + " home");
    await page.keyboard.press("Tab");
    report(await page.locator(".skip").evaluate(el=>document.activeElement===el),"Keyboard skip " + id);
    if (width <= 720) {
      await page.getByRole("button",{name:"Open menu"}).click();
      await page.keyboard.press("Tab");
      report(await page.locator("nav a").first().evaluate(el=>document.activeElement===el), "Menu order " + id);
      await page.keyboard.press("Escape");
      report(await page.locator("nav").isHidden() && await page.locator(".menu").evaluate(el=>document.activeElement===el),"Menu close " + id);
    }
    await page.locator(".watch").click();
    await page.locator("dialog[open]").waitFor();
    await page.locator("dialog img").evaluate(el=>el.decode());
    report(await page.getByRole("button",{name:"Play tour"}).isVisible(), "Tour paused under reduced motion " + id);
    if(width===390) await capture(page, "tour" + width);
    await audit(page,id + " tour");
    await page.keyboard.press("ArrowRight");
    report(await page.locator(".tour-title").innerText()==="Share the invite","Next frame " + id);
    await page.keyboard.press("End");
    report(await page.locator(".tour-title").innerText()==="Talk, then leave","End key " + id);
    const finalFrame = await page.locator("dialog").evaluate(el=>({
      dialogHeight:el.clientHeight,
      contentHeight:el.scrollHeight,
      controlsBottom:el.querySelector(".transport").getBoundingClientRect().bottom,
      width:el.scrollWidth-el.clientWidth
    }));
    note("tour dimensions "+id,finalFrame);
    report(finalFrame.width<=1 && finalFrame.controlsBottom<=height, "Tour control visibility " + id);
    await page.locator(".previous").click();
    report((await page.locator(".tour-title").innerText()).startsWith("Join"),"Back " + id);
    await page.keyboard.press("Escape");
    report(await page.locator("dialog").isHidden() && await page.locator(".watch").evaluate(el=>document.activeElement===el),"Focus returns " + id);
    if (width<=720) await page.locator(".menu").click();
    await page.locator('nav a[href="#guide"]').click();
    await page.locator(".stage img").evaluate(el=>el.decode());
    if (width===390) await capture(page,"guide" + width);
    for (const n of [1,2,3,0]) {
      const step = page.locator(".steps details").nth(n);
      await step.locator("summary").click();
      const expected=await step.getAttribute("data-image");
      await page.waitForFunction(expected=>document.querySelector(".stage picture").dataset.screen===expected, expected);
      const src=await page.locator(".stage img").evaluate(async el=>{await el.decode();return el.currentSrc;});
      assert.ok(src.endsWith(expected+(width<=640?"-compact":"")+".png"),src);
    }
    report(await page.locator(".steps details[open]").count()===1,"Guide screen changes " + id);
    await page.locator("#privacy").evaluate(el=>el.scrollIntoView());
    await settled(page);

    await page.locator(".text-link").click();
    report(await page.locator("#limits[open]").isVisible(),"Privacy disclosure " + id);

    for(const el of await page.locator(".answers details").all()) {
      if (!await el.evaluate(item=>item.open)) await el.locator("summary").click();
      assert.ok(await el.locator("p").isVisible());
      await el.locator("summary").click();
    }
    report(await page.locator(".answers details[open]").count()===0,"All FAQ disclosures " + id);
    await page.locator(".hero .button").click();
    if (width === 1440) {
      const [download] = await Promise.all([page.waitForEvent("download"), page.locator(".download .button").click()]);
      report(download.suggestedFilename() === "RawTalk-0.2.1-portable-x64.zip", "Browser offers the correct ZIP file");
      await download.cancel();
    }
    report((new URL(page.url())).hash==="#download" && await page.locator("#download [download]").count()===4,"Download area " + id);
    if(width===320)await capture(page,"download"+width);
    await page.locator('footer a[href="#top"]').last().click();
    report((await page.evaluate(()=>window.scrollY))<=1,"Back to top " + id);
  } finally { await page.close(); }
}

async function animation(browser) {
  const page=await browser.newPage({ viewport:{width:1280,height:800},reducedMotion:"no-preference" });
  page.setDefaultTimeout(12000);
  try {
    await page.goto(root.href);
    await page.waitForFunction(()=>getComputedStyle(document.querySelector(".message.second span")).opacity==="1" && document.timeline.currentTime>3800);
    await page.locator(".watch").click();
    await page.getByRole("button",{name:"Pause tour"}).waitFor();
    await page.locator(".tour-title").filter({hasText:"Share the invite"}).waitFor();
    await page.getByRole("button",{name:"Pause tour"}).click();
    report(await page.getByRole("button",{name:"Play tour"}).isVisible(),"Autoplay advances and pauses");
    await page.keyboard.press("End");
    await page.getByRole("button",{name:"Play tour"}).click();
    await page.getByRole("button",{name:"Replay tour"}).click();
    report((await page.locator(".tour-title").innerText())==="Host a chat","Finished tour replays");
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.getByRole("button",{name:"Play tour"}).waitFor();
    report(true,"Enabling reduced motion pauses playback");
    await page.locator(".dismiss").click();
  } finally {await page.close();}
}

async function fallback(browser) {
  const page = await browser.newPage({ viewport: {width:375, height:812}, javaScriptEnabled:false, reducedMotion:"reduce" });
  try {
    await page.goto(root.href);
    report(await page.locator("nav").isVisible(), "No-script navigation");
    await page.locator(".watch").click();
    report(page.url().endsWith("#guide"), "No-script guide");
    await page.locator(".answers summary").first().click();
    report(await page.locator(".answers details").first().locator("p").isVisible(), "No-script FAQ");
    await page.locator(".hero .button").click();
    report(page.url().endsWith("#download") && await page.locator(".download .button").isVisible(), "No-script downloads");
  } finally {await page.close();}
}

(async()=>{
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {
    await Promise.all([
      files().catch(e=>errors.push(e.stack)),
      fallback(browser).catch(e=>errors.push(e.stack)),
      animation(browser).catch(e=>errors.push(e.stack)),
      (async()=>{ for(const [width,height] of widths){
        try {await review(browser,width,height);}catch(e){errors.push(width+"px "+e.stack);console.log("FAILED",width,e.message.slice(0,200));}
      }})()
    ]);
  } finally { await browser.close(); }
  note("failures",errors);
  assert.equal(errors.length,0);
})().catch(e=>{console.error(e);process.exitCode=1;});
