import {test,expect,chromium} from "@playwright/test";
import path from "node:path";
test("packaged Chrome extension fills a real page and unlocks only a reviewed manual submit",async()=>{
  const extensionPath=path.resolve("dist/extension");
  const context=await chromium.launchPersistentContext("",{channel:"chromium",headless:true,args:["--disable-extensions-except="+extensionPath,"--load-extension="+extensionPath]});
  try{
    let worker=context.serviceWorkers()[0];
    if(!worker)worker=await context.waitForEvent("serviceworker");
    const extensionId=new URL(worker.url()).host;
    const target=await context.newPage();await target.goto("http://localhost:3000/fixtures/native.html");
    await worker.evaluate(async()=>{
      const tabs=await chrome.tabs.query({url:"http://localhost:3000/fixtures/native.html"});
      const tabId=tabs[0].id!;
      await chrome.scripting.executeScript({target:{tabId},files:["content.js"]});
      await chrome.storage.session.set({activeTabId:tabId});
    });
    const panel=await context.newPage();await target.bringToFront();
    await panel.goto("chrome-extension://"+extensionId+"/sidepanel.html");
    await expect(panel.locator("#guard")).toContainText("no-known-signals");
    await panel.locator("#transcript").fill("My name is Synthetic Extension Person");
    await panel.getByRole("button",{name:"Use these words"}).click();
    await expect(target.locator("#name")).toHaveValue("Synthetic Extension Person");
    await target.getByRole("button",{name:"Submit request"}).click();
    expect(await target.evaluate(()=>(window as any).fixtureSubmitted)).toBeFalsy();
    await target.locator("#district").selectOption("varanasi");
    await panel.getByRole("button",{name:"Review all details"}).click();
    await expect(panel.locator("#summary")).toContainText("Synthetic Extension Person");
    await panel.getByRole("button",{name:"These details are right"}).click();
    await expect(panel.locator("#summary")).toContainText("approved");
    await target.getByRole("button",{name:"Submit request"}).click();
    expect(await target.evaluate(()=>(window as any).fixtureSubmitted)).toBe(true);
  }finally{await context.close();}
});
