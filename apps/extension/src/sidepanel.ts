import { canonicalSnapshot, inspectPage, messages, missingFields, type Language, type PageSnapshot, type SessionState } from "@bolsetu/core";
import { BrowserSpeech } from "@bolsetu/speech";
import { io } from "socket.io-client";
import {saveVault,readVault,clearVault,type VaultData} from "../../web/src/vault";
const $=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
let token="",tabId:number|undefined,snapshot:PageSnapshot|undefined,reviewSnapshot:PageSnapshot|undefined,state:SessionState|undefined,focusedField:string|undefined;
let base="http://localhost:3000";
const speech=new BrowserSpeech();
let listening=false,blocked=false;
let unlockedVault:VaultData|undefined;
const language=()=>$<HTMLSelectElement>("language").value as Language;
const error=(e:unknown)=>{$("error").textContent=e instanceof Error?e.message:String(e);};
async function api(path:string,body?:unknown){
  const r=await fetch(base+"/api"+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await r.json();if(!r.ok)throw new Error(data.message);return data;
}
async function page(message:unknown){
  if(!tabId)throw new Error("Activate BolSetu on the page with Alt+B or the extension icon.");
  const result=await chrome.tabs.sendMessage(tabId,message);
  if(!result?.ok)throw new Error(result?.message||"Could not reach this page. Activate BolSetu again.");
  return result;
}
function hear(){if($<HTMLButtonElement>("mic").disabled)return;void speech.listen(language(),r=>{
  $<HTMLTextAreaElement>("transcript").value=r.text;
  if(r.confidence!==null&&r.confidence<.6){say(messages(language()).repair+" "+r.text);error("Check the words above, then press Use these words or speak again.");}
  else void plan(r.text).catch(error);
});}
function say(text:string,reopen=false){
  $("caption").textContent=text;
  void speech.speak(text,language(),()=>{
    if(reopen&&$<HTMLInputElement>("conversation").checked&&!$<HTMLButtonElement>("mic").disabled&&!blocked&&!state?.locked)setTimeout(hear,250);
  });
}
async function scan(){
  const active=await chrome.tabs.query({active:true,currentWindow:true});tabId=active[0]?.id;
  const result=await page({type:"SCAN"});snapshot=result.snapshot;
  $("guard").textContent=result.guard.level==="blocked"?"Scam warning · page locked":"Assessment: "+result.guard.level;
  blocked=result.guard.level==="blocked";
  $("page-origin").textContent=new URL(snapshot!.url).origin;
  if(blocked){say(messages(language()).blocked);disable(true);}
  else if(snapshot!.fields.some(f=>f.sensitive)){disable(true);say("Handle sign-in and verification yourself after checking the address. BolSetu will help with the next form.");}
  else disable(false);
  return snapshot!;
}
function disable(value:boolean){for(const id of ["send","mic","review","family-review"])$<HTMLButtonElement>(id).disabled=value;}
async function plan(text:string){
  $("error").textContent="";
  const before=await scan();if(inspectPage(before).level==="blocked")return;
  const result=await api("/plan",{snapshot:before,transcript:text,language:language(),focusedField});
  if(result.intent==="family_help"){await review("family");return;}
  if(result.intent==="confirm_review"){
    if(state?.review?.status==="pending"&&state.review.mode==="self"&&reviewSnapshot&&canonicalSnapshot(before)===canonicalSnapshot(reviewSnapshot))
      await api("/reviews/decision",{reviewId:state.review.id,snapshotHash:state.review.snapshotHash,decision:"approve"});
    else await review("self");
    return;
  }
  if(result.intent!=="fill"){say(result.reply);return;}
  const filled=await page({type:"FILL",snapshot:before,assignments:result.assignments});snapshot=filled.snapshot;
  const repair=result.repairs?.[0];
  if(repair){focusedField=repair.fieldId;say(messages(language()).repair+" "+repair.heard+". "+repair.message,true);}
  else{
    const missing=missingFields(snapshot!)[0];focusedField=missing?.id;
    say(missing?(missing.kind==="checkbox"?"Please read and tick the declaration yourself.":messages(language()).missing+" "+missing.label):messages(language()).review,!!missing&&missing.kind!=="checkbox");
  }
}
async function review(mode:"self"|"family"){
  const next=await scan();const r=await api("/reviews",{snapshot:next,mode});reviewSnapshot=next;state={...state!,review:r};render();
  if(mode==="self")say(messages(language()).review+" "+r.fields.map((f:{label:string;value:string})=>f.label+": "+f.value).join(". "));
}
function render(){
  if(!state)return;
  $("pair-code").textContent=state.roomCode??"";
  $("join-request").hidden=!state.pendingJoin;
  $("join-name").textContent=(state.pendingJoin?.name??"")+" would like to join. Check this is your family.";
  $("family-state").textContent=state.familyConnected?"Family connected":state.paired?"Family paired · waiting for connection":"Family not paired";
  const r=state.review;
  $("summary").replaceChildren();
  if(r){const table=document.createElement("table");for(const f of r.fields){const row=table.insertRow();row.insertCell().textContent=f.label;row.insertCell().textContent=f.value;}$("summary").append(table);const status=document.createElement("p");status.textContent="Review: "+r.status;$("summary").append(status);}
  $("review-actions").hidden=!(r?.status==="pending"&&r.mode==="self");
  if(r?.status==="approved"&&reviewSnapshot&&(r.mode!=="family"||state.familyConnected))void page({type:"UNLOCK",snapshot:reviewSnapshot,expiresAt:r.expiresAt}).then(()=>say(messages(language()).ready)).catch(error);
  else void page({type:"LOCK"}).catch(()=>{});
  if(state.locked){disable(true);say("This request was stopped and locked. Start a new session to continue.");}
}
const safe=(fn:()=>Promise<unknown>)=>()=>{void fn().catch(error);};
const pageOrigin=document.createElement("p");pageOrigin.id="page-origin";$("guard").before(pageOrigin);
const conversation=document.createElement("label");conversation.className="conversation-label";
conversation.innerHTML='<input id="conversation" type="checkbox"/> Keep the conversation going';
$("mic").after(conversation);
$("scan").onclick=safe(scan);
$("send").onclick=safe(()=>plan($<HTMLTextAreaElement>("transcript").value));
$("explain").onclick=safe(()=>plan("Explain this page"));
$("simplify").onclick=safe(()=>page({type:"SIMPLIFY",enabled:true}));
$("review").onclick=safe(()=>review("self"));
$("pair").onclick=safe(async()=>{await api("/family/rooms",{});$("family-state").textContent="Use the Android app’s native family screen, or open "+base+"/family.";});
$("family-review").onclick=safe(()=>review("family"));
$("vault-save").onclick=safe(async()=>{
  const current=await scan();
  if(inspectPage(current).level==="blocked")throw new Error("Do not save details from a blocked page.");
  const value=(pattern:RegExp)=>current.fields.find(f=>!f.sensitive&&pattern.test(f.label))?.value??"";
  await saveVault({name:value(/name|नाम/i),consumer:value(/consumer\s*number/i),mobile:value(/mobile|phone/i),address:value(/address|पता/i)},$<HTMLInputElement>("vault-passphrase").value);
  $("caption").textContent="Current reusable details saved in the encrypted extension vault.";
});
$("vault-unlock").onclick=safe(async()=>{
  unlockedVault=await readVault($<HTMLInputElement>("vault-passphrase").value);
  $("vault-preview").replaceChildren();
  for(const [key,value] of Object.entries(unlockedVault)){const p=document.createElement("p");p.textContent=key+": "+value;$("vault-preview").append(p);}
  $("vault-use").hidden=false;
});
$("vault-use").onclick=safe(async()=>{
  if(!unlockedVault)return;
  const current=await scan(),patterns={name:/name|नाम/i,consumer:/consumer\s*number/i,mobile:/mobile|phone/i,address:/address|पता/i};
  const assignments=Object.entries(unlockedVault).flatMap(([key,value])=>{const field=current.fields.find(f=>!f.sensitive&&patterns[key as keyof typeof patterns].test(f.label));return field&&value?[{fieldId:field.id,value}]:[];});
  const result=await page({type:"FILL",snapshot:current,assignments});snapshot=result.snapshot;unlockedVault=undefined;$("vault-preview").replaceChildren();$("vault-use").hidden=true;say(messages(language()).filled);
});
$("vault-clear").onclick=safe(async()=>{await clearVault();unlockedVault=undefined;$("vault-preview").replaceChildren();$("vault-use").hidden=true;$("caption").textContent="Saved extension details deleted.";});
for(const [id,accept] of [["accept",true],["decline",false]] as const)$(id).onclick=safe(()=>api("/family/accept",{joinId:state?.pendingJoin?.id,accept}));
for(const [id,decision] of [["approve","approve"],["abort","abort"]] as const)$(id).onclick=safe(()=>api("/reviews/decision",{reviewId:state?.review?.id,snapshotHash:state?.review?.snapshotHash,decision}));
$("mic").onclick=()=>{if(listening)speech.stop();else hear();};
speech.onListening=value=>{listening=value;$("mic").textContent=value?"■":"●";$("mic").setAttribute("aria-label",value?"Stop listening":"Start listening");};
const connection=document.createElement("details");
connection.innerHTML='<summary>Backend connection</summary><label>BolSetu server<input id="server-url" type="url" placeholder="http://localhost:3000"/></label><button id="server-connect">Connect to this backend</button><small>Start the local server with docker compose up. Connect to the same backend on the Android app.</small>';
$("caption").before(connection);
$("server-connect").onclick=safe(async()=>{
  const url=new URL($<HTMLInputElement>("server-url").value);
  if(!["http:","https:"].includes(url.protocol))throw new Error("Enter an http or https backend address.");
  const origin=url.origin,permission=url.protocol+"//"+url.hostname+"/*";
  if(origin!=="http://localhost:3000"&&origin!=="http://127.0.0.1:3000"){
    if(!await chrome.permissions.request({origins:[permission]}))throw new Error("Backend access was not granted.");
  }
  await chrome.storage.local.set({serverUrl:origin});await chrome.storage.session.remove("elderToken");location.reload();
});
speech.onError=error;speech.onInterim=text=>{$<HTMLTextAreaElement>("transcript").value=text;};
chrome.runtime.onMessage.addListener((message,sender)=>{
  if(message.type==="BOLSETU_ACTIVATED"){tabId=message.tabId;void scan().catch(error);}
  if(message.type==="GATE_BLOCKED"&&sender.tab?.id===tabId)error("Please review every detail before submitting.");
  if(message.type==="PAGE_CHANGED"&&sender.tab?.id===tabId){
    snapshot=message.snapshot;
    blocked=inspectPage(snapshot!).level==="blocked";
    const paused=!!state?.locked||blocked||snapshot!.fields.some(f=>f.sensitive);
    disable(paused);if(paused)speech.cancel();
    if(reviewSnapshot&&canonicalSnapshot(snapshot!)!==canonicalSnapshot(reviewSnapshot)){reviewSnapshot=undefined;void api("/reviews/invalidate",{}).catch(error);void page({type:"LOCK"}).catch(()=>{});}
  }
});
void(async()=>{
  const config=await chrome.storage.local.get("serverUrl");
  if(config.serverUrl)base=new URL(config.serverUrl).origin;
  $<HTMLInputElement>("server-url").value=base;
  const existing=await chrome.storage.session.get("elderToken");
  if(existing.elderToken){token=existing.elderToken;try{state=await api("/state");}catch{token="";}}
  if(!token){const created=await api("/sessions",{});token=created.token;state=created.state;await chrome.storage.session.set({elderToken:token});}
  const socket=io(base,{auth:{token}});
  socket.on("session:state",(s:SessionState)=>{state=s;render();});
  socket.on("disconnect",()=>{void page({type:"LOCK"}).catch(()=>{});error("Disconnected. Approval is paused until reconnection.");});
  socket.on("connect",()=>{void api("/state").then(s=>{state=s;render();}).catch(error);});
  const stored=await chrome.storage.session.get("activeTabId");tabId=stored.activeTabId;
  await scan();
})().catch(error);
