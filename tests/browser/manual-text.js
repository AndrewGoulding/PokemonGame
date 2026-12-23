"use strict";
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const path=require("node:path");

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM});
  try{
    const page=await browser.newPage();
    await page.setContent('<div id="textbox"></div><div id="menu"></div>');
    for(const file of ["screen","mining"])
      await page.addScriptTag({path:path.resolve(__dirname,"../../ui/"+file+".js")});
    const box=page.locator("#textbox");
    await page.evaluate(()=>{
      Screen.setCharDelay(500);
      window.completed=false;
      Screen.message("One\nTwo\nThree").then(()=>MiningScreen.message("Reward")).then(()=>{completed=true;});
    });
    await page.keyboard.down("z");
    assert.equal(await box.textContent(),"One\nTwo");
    await page.keyboard.down("z"); // OS repeat must not dismiss a page.
    await page.keyboard.up("z");
    assert.equal(await box.textContent(),"One\nTwo");
    await page.evaluate(()=>Screen.setCharDelay(0));
    await page.keyboard.press("x");
    assert.equal(await box.textContent(),"Two\nThree");
    await page.waitForTimeout(2000);
    assert.equal(await box.textContent(),"Two\nThree");
    await page.keyboard.press("z");
    assert.equal(await box.textContent(),"Reward");
    await page.waitForTimeout(2000);
    assert.equal(await page.evaluate(()=>completed),false);
    await page.keyboard.press("x");
    assert.equal(await page.evaluate(()=>completed),true);
    console.log("Manual text reveal, held input, scrolling, final page and reward passed.");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
