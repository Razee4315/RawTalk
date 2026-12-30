// A cross-engine smoke test of the public site. Use a fresh, anonymous browser.
const { firefox, webkit } = require("playwright-core");
const assert = require("node:assert/strict");

const root = "https://razee4315.github.io/RawTalk/";
async function run(name, engine, size) {
  const browser = await engine.launch({headless:true});
  try {
    const page=await browser.newPage({viewport:size, reducedMotion:"reduce", locale:"en-US"});
    const errors = [];
    page.on("pageerror", e=>errors.push(e.message));
    page.setDefaultTimeout(10000);
    const response = await page.goto(root,{waitUntil:"load"});
    assert.equal(response.status(),200);
    assert.equal(new URL(page.url()).origin, new URL(root).origin);
    const dimensions = await page.evaluate(async()=> {
      await document.fonts.ready;
      const hero=document.querySelector(".dawn");
      await hero.decode();
      const title = document.querySelector("h1").getBoundingClientRect();
      return {
        photo:hero.currentSrc.split("/").pop(),
        center:Math.round((title.left+title.right-document.documentElement.clientWidth)/2),
        overflow:document.documentElement.scrollWidth - document.documentElement.clientWidth,
        gap:Math.round(document.querySelector(".second").getBoundingClientRect().top-document.querySelector(".actions").getBoundingClientRect().bottom)
      };
    });
    console.log("INFO engine",name, size.width, JSON.stringify(dimensions));
    assert.ok(Math.abs(dimensions.center)<=1 && dimensions.overflow<=1 && dimensions.gap>12);
    assert.equal(dimensions.photo,size.width/size.height<=0.8?"dawn-mobile.webp":"dawn.webp");
    if(size.width<720) {
      await page.locator(".menu").click();
      assert.ok(await page.locator("nav").isVisible());
      await page.keyboard.press("Escape");
      assert.ok(await page.locator("nav").isHidden());
    }
    await page.locator(".watch").click();
    await page.locator("dialog[open]").waitFor();
    await page.locator("dialog img").evaluate(el=>el.decode());
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.locator(".tour-title").innerText(),"Share the invite");
    await page.locator(".next").click();
    assert.ok((await page.locator(".tour-title").innerText()).startsWith("Join"));
    await page.keyboard.press("Escape");
    await page.locator("dialog").waitFor({state:"hidden"});
    await page.locator(".steps details").last().locator("summary").click();
    await page.waitForFunction(()=>document.querySelector(".stage picture").dataset.screen==="chat");
    await page.locator(".text-link").click();
    await page.locator("#limits[open] p").waitFor();
    await page.locator(".hero .button").click();
    await page.waitForURL(root+"#download");
    assert.equal(await page.locator(".download [download]").count(),4);
    assert.deepEqual(errors,[]);
    console.log("PASS",name,size.width+"x"+size.height,"image, centering, menu, tour, guide, privacy, downloads");
  } finally {await browser.close();}
}

(async()=>{
  for (const [name,engine] of Object.entries({firefox,webkit})) {
    for (const viewport of [{width:1366,height:768},{width:390,height:844}]) {
      try {await run(name,engine,viewport);}
      catch(error){console.error("FAILED",name,viewport.width,error.message.slice(0,750));process.exitCode=1;}
    }
  }
})().catch(e=>{console.error(e);process.exitCode=1});
