import { DomBridge, installBridgeStyles } from "@bolsetu/dom-bridge";
import { inspectPage, SnapshotSchema } from "@bolsetu/core";
declare global { interface Window { ReactNativeWebView?:{postMessage:(message:string)=>void}; BolSetuNative?:{receive:(message:unknown)=>Promise<void>} } }
if(!window.BolSetuNative){
  installBridgeStyles();const bridge=new DomBridge(document);
  const send=(type:string,payload:unknown)=>window.ReactNativeWebView?.postMessage(JSON.stringify({type,payload,url:location.href}));
  bridge.onChange=()=>send("PAGE_CHANGED",bridge.scan());
  bridge.onGateBlocked=()=>send("GATE_BLOCKED",{message:"Review every detail before submitting."});
  window.BolSetuNative={receive:async(raw:unknown)=>{
    try{
      const message=raw as any;
      if(message.type==="SCAN")send("SNAPSHOT",bridge.scan());
      if(message.type==="FILL"){const result=await bridge.fill(SnapshotSchema.parse(message.snapshot),message.assignments);send("FILLED",result);}
      if(message.type==="UNLOCK"){bridge.allowManualSubmit(SnapshotSchema.parse(message.snapshot),message.expiresAt);send("READY",{});}
      if(message.type==="LOCK")bridge.lock();
      if(message.type==="HIGHLIGHT")bridge.spotlight(message.fieldId,"repair");
      if(message.type==="SIMPLIFY")bridge.simplify(!!message.enabled);
    }catch(e){send("ERROR",{message:(e as Error).message});}
  }};
  const snapshot=bridge.scan();if(inspectPage(snapshot).level==="blocked")bridge.freeze();
  send("BRIDGE_READY",snapshot);
}
