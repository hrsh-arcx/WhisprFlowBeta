import { inspectPage, SnapshotSchema, type PageSnapshot } from "@bolsetu/core";
import { DomBridge, installBridgeStyles } from "@bolsetu/dom-bridge";
declare global { interface Window { __bolsetuContent?:boolean } }
if(!window.__bolsetuContent) {
  window.__bolsetuContent=true;installBridgeStyles();
  const bridge=new DomBridge(document);
  const host=document.createElement("div");host.dataset.bolsetuUi="true";
  host.style.cssText="position:fixed;bottom:25px;right:25px;z-index:2147483647";
  const shadow=host.attachShadow({mode:"closed"});
  shadow.innerHTML='<style>button{width:64px;height:64px;border-radius:50%;border:4px solid #fffbf5;background:#132238;color:#fffbf5;font:28px sans-serif;cursor:pointer;box-shadow:0 4px 24px #13223844}button:focus-visible{outline:3px solid #d97706}</style><button aria-label="Open BolSetu voice companion">≋</button>';
  shadow.querySelector("button")!.addEventListener("click",()=>{void chrome.runtime.sendMessage({type:"OPEN_BOLSETU"});});
  document.documentElement.append(host);
  bridge.onChange=()=>{void chrome.runtime.sendMessage({type:"PAGE_CHANGED",snapshot:bridge.scan()}).catch(()=>{});};
  bridge.onGateBlocked=()=>{void chrome.runtime.sendMessage({type:"GATE_BLOCKED"}).catch(()=>{});};
  let warned=false;
  const shield=()=>{
    const snapshot=bridge.scan(),guard=inspectPage(snapshot);
    if(guard.level==="blocked"&&!warned){
      warned=true;
      bridge.freeze();navigator.vibrate?.([150,80,150]);
      const banner=document.createElement("div");banner.dataset.bolsetuUi="true";
      banner.style.cssText="position:fixed;inset:0;z-index:2147483646;background:#fffbf5;color:#132238;font:24px/1.7 system-ui;display:grid;place-items:center;padding:35px";
      const box=document.createElement("section"),title=document.createElement("h1"),description=document.createElement("p"),button=document.createElement("button");
      title.textContent="रुकिए · Scam Shield has paused this page";description.textContent="Do not enter an OTP or PIN. "+guard.reasons.join(" ");
      button.textContent="Leave this page";button.style.cssText="background:#132238;color:white;min-height:56px;padding:15px 24px;border-radius:8px;font:20px system-ui;cursor:pointer";
      button.onclick=()=>location.replace("about:blank");box.append(title,description,button);banner.append(box);document.documentElement.append(banner);
    }
    return {snapshot,guard};
  };
  chrome.runtime.onMessage.addListener((message,_sender,respond)=>{
    void(async()=>{
      try{
        if(message.type==="SCAN")respond({ok:true,...shield()});
        else if(message.type==="FILL")respond({ok:true,...await bridge.fill(SnapshotSchema.parse(message.snapshot),message.assignments)});
        else if(message.type==="SIMPLIFY"){bridge.simplify(!!message.enabled);respond({ok:true});}
        else if(message.type==="UNLOCK"){bridge.allowManualSubmit(message.snapshot as PageSnapshot,message.expiresAt);respond({ok:true});}
        else if(message.type==="LOCK"){bridge.lock();respond({ok:true});}
      }catch(e){respond({ok:false,message:(e as Error).message});}
    })();
    return true;
  });
  shield();
}
