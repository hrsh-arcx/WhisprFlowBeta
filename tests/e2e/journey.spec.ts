import { test,expect } from "@playwright/test";
import {readFile} from "node:fs/promises";
async function fill(page:import("@playwright/test").Page){
  await page.goto("/demo/utility");
  await expect(page.locator(".connection-note")).toContainText("Connected");
  await page.getByRole("button",{name:"All example details"}).click();
  await expect(page.locator("#portal-name")).toHaveValue("Rameshwar Prasad");
  await expect(page.locator("#portal-consumer")).toHaveValue("4029110");
  await expect(page.locator("#portal-district")).toHaveValue("varanasi");
  await page.locator("#portal-declaration").check();
}
test("keyless home exposes the actual product and downloads",async({page,request})=>{
  await page.goto("/");await expect(page.getByRole("heading",{name:/One companion/})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Chrome extension"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Android app"})).toBeVisible();
  await expect(page.getByRole("link",{name:/Download Chrome extension/})).toHaveAttribute("href","/downloads/bolsetu-extension.zip");
  expect((await request.get("/downloads/bolsetu-extension.zip")).status()).toBe(200);
});
test("fills, requires explicit review, and creates a simulated receipt",async({page})=>{
  await fill(page);
  await page.getByRole("button",{name:"Review my details"}).click();
  await expect(page.getByRole("dialog")).toContainText("9876543210");
  await page.getByRole("button",{name:"Yes, these details are right"}).click();
  await expect(page.getByText("Reviewed · ready for your final action")).toBeVisible();
  await page.getByRole("button",{name:"Submit request"}).click();
  await expect(page.getByRole("dialog")).toContainText("Your demo request is complete.");
});
test("repairs an invalid phone number without touching other fields",async({page})=>{
  await page.goto("/demo/utility");await expect(page.locator(".connection-note")).toContainText("Connected");
  await page.getByRole("button",{name:"Try a misheard number"}).click();
  await expect(page.getByText("Let’s check just this detail")).toBeVisible();
  await expect(page.locator("#portal-mobile")).toHaveValue("");
  await page.locator("#transcript").fill("9876543210");
  await page.getByRole("button",{name:"Use these words"}).click();
  await expect(page.locator("#portal-mobile")).toHaveValue("9876543210");
});
test("changes to approved content invalidate the gate",async({page})=>{
  await fill(page);await page.getByRole("button",{name:"Review my details"}).click();
  await page.getByRole("button",{name:"Yes, these details are right"}).click();
  await expect(page.getByText("Reviewed · ready for your final action")).toBeVisible();
  await page.locator("#portal-name").fill("Another person");
  await expect(page.getByText("Reviewed · ready for your final action")).not.toBeVisible();
  await page.getByRole("button",{name:"Submit request"}).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
});
test("scam shield blocks secret inputs and microphone",async({page})=>{
  await page.goto("/demo/scam");
  await expect(page.getByRole("heading",{name:/Rukiye/})).toBeVisible();
  await expect(page.locator('input[name="otp"]')).toBeDisabled();
  await expect(page.getByRole("button",{name:"Start listening"})).toBeDisabled();
});
test("a paired family member reviews the live field summary",async({page,browser})=>{
  await fill(page);await page.getByRole("button",{name:"Ask my family"}).click();
  await page.getByRole("button",{name:"Create a 4-digit pairing code"}).click();
  const code=(await page.locator(".pairing-code").innerText()).match(/\d{4}/)![0];
  const child=await browser.newContext();const phone=await child.newPage();await phone.goto("/family");
  await phone.getByLabel("Your name").fill("Ananya");
  await phone.getByLabel("Pairing code").fill(code);await phone.getByRole("button",{name:"Request to join"}).click();
  await page.getByRole("button",{name:"Yes, that’s my family"}).click();
  await expect(page.getByText("Family connected and ready")).toBeVisible();
  await page.getByRole("button",{name:"Send current details for review"}).click();
  await expect(phone.locator(".review-table")).toContainText("Rameshwar Prasad");
  await phone.getByRole("button",{name:"Approve details"}).click();
  await page.getByRole("button",{name:"Close dialog"}).click();
  await expect(page.getByText("Reviewed · ready for your final action")).toBeVisible();
  await child.close();
});
test("the home layout fits a phone without horizontal overflow",async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto("/web-demo");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.getByRole("link",{name:"Let’s do it together"}).click();
  await expect(page.getByRole("heading",{name:"Your words. A completed form."})).toBeVisible();
});
test("shared bridge fills native controls, emits events, and rejects stale plans",async({page})=>{
  await page.goto("/fixtures/native.html");
  await page.evaluate(()=>{Object.defineProperty(crypto,"randomUUID",{value:undefined,configurable:true});(window as any).bridgeMessages=[];(window as any).ReactNativeWebView={postMessage:(raw:string)=>(window as any).bridgeMessages.push(JSON.parse(raw))};});
  await page.addScriptTag({content:await readFile("dist/mobile-bridge.js","utf8")});
  const snapshot=await page.evaluate(()=>(window as any).bridgeMessages.find((m:any)=>m.type==="BRIDGE_READY").payload);
  await page.evaluate(snapshot=>{void (window as any).BolSetuNative.receive({type:"FILL",snapshot,assignments:[{fieldId:snapshot.fields[0].id,value:"Synthetic Person"}]});},snapshot);
  await expect(page.locator("#name")).toHaveValue("Synthetic Person");
  expect(await page.evaluate(()=>(window as any).fixtureEvents)).toEqual(["input","change"]);
  await page.locator("#name").fill("User correction");
  await page.evaluate(snapshot=>{void (window as any).BolSetuNative.receive({type:"FILL",snapshot,assignments:[{fieldId:snapshot.fields[0].id,value:"Stale value"}]});},snapshot);
  await expect(page.locator("#name")).toHaveValue("User correction");
  await expect.poll(()=>page.evaluate(()=>(window as any).bridgeMessages.some((m:any)=>m.type==="ERROR"))).toBe(true);
  await page.locator("#district").selectOption("varanasi");
  await page.evaluate(async()=>{
    await (window as any).BolSetuNative.receive({type:"SCAN"});
    const latest=(window as any).bridgeMessages.findLast((m:any)=>m.type==="SNAPSHOT").payload;
    await (window as any).BolSetuNative.receive({type:"UNLOCK",snapshot:latest,expiresAt:Date.now()-1});
  });
  await page.getByRole("button",{name:"Submit request"}).click();
  expect(await page.evaluate(()=>(window as any).fixtureSubmitted)).toBeFalsy();
});
test("encrypted local vault can be saved, unlocked and reused explicitly",async({page})=>{
  await page.goto("/web-demo");await page.getByRole("button",{name:"My details"}).click();
  const dialog=page.getByRole("dialog");
  await dialog.getByLabel("Full name").fill("Synthetic Vault Person");
  await dialog.getByLabel("Consumer number").fill("04029110");
  await dialog.getByLabel("Mobile number").fill("9876543210");
  await dialog.getByLabel("Address",{exact:true}).fill("12 Demo Street");
  await dialog.getByLabel("Vault passphrase").fill("demo-passphrase-123");
  await dialog.getByLabel("Save these details only on this browser.").check();
  await dialog.getByRole("button",{name:"Save securely"}).click();
  await expect(dialog.getByRole("status")).toContainText("Encrypted details saved");
  await dialog.getByRole("button",{name:"Close dialog"}).click();
  await page.getByRole("button",{name:"My details"}).click();
  await dialog.getByLabel("Vault passphrase").fill("demo-passphrase-123");
  await dialog.getByRole("button",{name:"Unlock saved details"}).click();
  await expect(dialog.getByLabel("Full name")).toHaveValue("Synthetic Vault Person");
  await dialog.getByRole("button",{name:"Delete saved details"}).click();
  await expect(dialog.getByRole("status")).toContainText("removed");
});
test("secure authentication stays manual without trapping the user behind an approval gate",async({page})=>{
  await page.route("https://auth.example.test/**",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><title>Sign in</title><form id="login"><label>Username<input name="username" required></label><label>Password<input name="password" type="password" required></label><button type="submit">Sign in</button></form><script>document.querySelector("form").onsubmit=e=>{e.preventDefault();window.signedIn=true;};</script>'}));
  await page.goto("https://auth.example.test/");
  await page.addScriptTag({content:await readFile("dist/mobile-bridge.js","utf8")});
  await page.locator('[name="username"]').fill("synthetic-user");
  await page.locator('[name="password"]').fill("not-a-real-password");
  await page.getByRole("button",{name:"Sign in"}).click();
  expect(await page.evaluate(()=>(window as any).signedIn)).toBe(true);
});
