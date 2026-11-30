import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, AudioLines, Check, ChevronRight, CircleHelp, Download, Ear, Heart, Lightbulb, LockKeyhole, Mic, MonitorSmartphone, Pause, Phone, Play, RefreshCw, Send, Shield, ShieldAlert, ShieldCheck, Sparkles, Users, Volume2, VolumeX, X, Zap } from "lucide-react";
import { canonicalSnapshot, inspectPage, messages, missingFields, type Language, type PageSnapshot, type Review, type SessionState } from "@bolsetu/core";
import { DomBridge, installBridgeStyles } from "@bolsetu/dom-bridge";
import { BrowserSpeech, recordWithVad } from "@bolsetu/speech";
import { api, useLiveSession } from "./api";
import { Footer, Header, Modal, ReviewTable, VaultModal } from "./components";
import type { VaultData } from "./vault";
import {InstallHub} from "./InstallHub";

const sample="Mera naam Rameshwar Prasad hai, consumer number chaar zero do nau ek ek zero, mobile 9876543210, address 12 Tulsi Nagar, district Banaras, request billing";
const sampleParts=["Mera naam Rameshwar Prasad hai, consumer number chaar zero do nau ek ek zero","Mobile 98765","Mobile 9876543210, address 12 Tulsi Nagar, district Banaras, request billing"];
type Capabilities={planner:string;gnani:boolean};
function readLanguage():Language { const l=localStorage.getItem("bs-language");return ["en","hi","hinglish","bho","ta"].includes(l??"")?l as Language:"hinglish"; }
export function App(){
  const [language,setLanguageState]=useState<Language>(readLanguage),[vault,setVault]=useState(false);
  const setLanguage=(l:Language)=>{setLanguageState(l);localStorage.setItem("bs-language",l);};
  const path=location.pathname;
  if(path==="/")return <InstallHub/>;
  if(path.startsWith("/portal/"))return <StandalonePortal scam={path.includes("scam")}/>;
  return <><a className="skip-link" href="#main">Skip to content</a><Header language={language} setLanguage={setLanguage} onVault={()=>setVault(true)}/>{path==="/family"?<Family/>:path.startsWith("/demo/")?<Workspace key={path} language={language} scam={path.includes("scam")}/>:<Home/>}<Footer/>{vault&&<VaultModal onClose={()=>setVault(false)}/>}</>;
}
function StandalonePortal({scam}:{scam:boolean}){
  const [complete,setComplete]=useState(false);
  const submit=()=>{
    if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify({type:"MANUAL_SUBMIT",url:location.href}));
    else setComplete(true);
  };
  return <main className="standalone-portal"><UtilityPortal scam={scam} ready={true} onSubmit={submit}/>{complete&&<Modal title="Demo request received" onClose={()=>setComplete(false)}><p>You submitted the demonstration form yourself. No real electricity request or payment was made.</p><a className="primary full" href="/">Return to installation hub</a></Modal>}</main>;
}
function Home(){
  const [help,setHelp]=useState(false);
  return <main id="main" className="home"><section className="home-hero"><div className="hero-copy"><p className="eyebrow"><span className="sun">✳</span> A COMPANION FOR THE EVERYDAY</p><h1>A little help.<br/>A lot of <em>independence.</em></h1><p className="hero-description">The internet can feel complicated.<br/>Your next step doesn’t have to.</p><p className="hindi-intro">बस बोलिए. हम साथ हैं.</p><a className="primary hero-cta" href="/demo/utility">Let’s do it together <ArrowRight size={20}/></a><span className="reassurance"><ShieldCheck size={16}/> You stay in control. Always.</span></div><div className="hero-visual"><div className="visual-top"><span className="status-dot"/> YOUR VOICE COMPANION<span className="private-tag"><LockKeyhole size={12}/> Private by design</span></div><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="hero-orb"><AudioLines size={66} strokeWidth={1.25}/></div><div className="voice-bubble"><span>YOU CAN JUST SAY</span><p>“Mera bijli ka form<br/>bharne mein madad karo.”</p></div><div className="helper-bubble"><span className="mini-brand"><AudioLines size={16}/></span><p>Bilkul. Ek-ek kadam, saath mein.<small>Of course. One step at a time, together.</small></p><Check size={18}/></div><div className="visual-bottom"><span>हिन्दी</span><span>English</span><span>Hinglish</span><span>தமிழ்</span><span>भोजपुरी</span></div></div></section><section className="start-section"><div className="section-intro"><div><p className="eyebrow">WHAT WOULD YOU LIKE TO DO?</p><h2>Everyday tasks. A little easier.</h2></div><button className="text-button" onClick={()=>setHelp(true)}>How BolSetu helps <CircleHelp size={17}/></button></div><div className="task-grid"><a className="task-card utility-card" href="/demo/utility"><span className="task-icon utility-icon"><Zap size={25}/></span><span className="card-tag">START HERE</span><h3>Let’s fill a form</h3><p>Try an electricity service request.<br/>Speak naturally. We’ll help with the rest.</p><span className="card-link">Open electricity demo <ArrowRight size={18}/></span></a><a className="task-card" href="/demo/scam"><span className="task-icon shield-icon"><ShieldCheck size={25}/></span><span className="card-tag neutral-tag">SAFETY FIRST</span><h3>A second pair of eyes</h3><p>See how Scam Shield spots a suspicious<br/>KYC page before you share anything.</p><span className="card-link">Try Scam Shield <ArrowRight size={18}/></span></a><a className="task-card family-card" href="/family"><span className="task-icon family-icon"><Users size={25}/></span><span className="card-tag neutral-tag">FOR THE FAMILY</span><h3>Be there, from anywhere</h3><p>Join a loved one’s session. Review their<br/>details and help them take the next step.</p><span className="card-link">Join as family <ArrowRight size={18}/></span></a></div></section><section className="promise-strip"><div><Ear size={24}/><span><strong>Speak your way</strong><small>Natural words. Familiar language.</small></span></div><div><ShieldCheck size={24}/><span><strong>Help with a safety net</strong><small>Scam checks before autofill.</small></span></div><div><Heart size={24}/><span><strong>Your family, one tap away</strong><small>Someone you trust, by your side.</small></span></div></section><div className="platform-links"><span><MonitorSmartphone size={17}/> Also built for Chrome & Android</span><a href="/downloads/bolsetu-extension.zip"><Download size={15}/> Chrome extension</a><button className="text-button" onClick={()=>setHelp(true)}>Android setup <ArrowUpRight size={15}/></button></div>{help&&<Modal title="A voice bridge, one step at a time." onClose={()=>setHelp(false)}><ol className="help-steps"><li>Open the electricity demo and tap the microphone, type, or use a sample phrase.</li><li>BolSetu checks the page, fills only the details you give, and asks about anything missing.</li><li>Check the complete summary yourself or pair a family member with a four-digit code.</li><li>You press Submit yourself. This demo creates a simulated receipt.</li></ol><p>Chrome: download and extract the extension ZIP, open chrome://extensions, enable Developer mode, and Load unpacked.</p><p>Android: the Expo companion source and local build instructions are in <code>apps/mobile</code> and the repository README. Android speech needs a development build.</p><p className="muted">No API keys are needed for the demo. Browser speech availability varies; typed input and sample phrases always work.</p></Modal>}</main>;
}
function useElder(){
  const [token,setToken]=useState<string>(),[error,setError]=useState("");
  const live=useLiveSession(token);
  useEffect(()=>{let active=true;void(async()=>{
    try{
      const old=sessionStorage.getItem("bs-elder-token");
      if(old){try{await api("/state",old);if(active)setToken(old);return;}catch{sessionStorage.removeItem("bs-elder-token");}}
      const result=await api<{token:string;state:SessionState}>("/sessions",undefined,{});
      sessionStorage.setItem("bs-elder-token",result.token);if(active){setToken(result.token);live.setState(result.state);}
    }catch(e){if(active)setError((e as Error).message);}
  })();return()=>{active=false;};},[]);
  return {token,error,...live};
}
function Workspace({language,scam}:{language:Language;scam:boolean}){
  const {token,state,connected,setState,error:sessionError}=useElder();
  const [snapshot,setSnapshot]=useState<PageSnapshot>(),[caption,setCaption]=useState(messages(language).hello),[transcript,setTranscript]=useState(""),[busy,setBusy]=useState(false),[listening,setListening]=useState(false),[muted,setMuted]=useState(false),[continuous,setContinuous]=useState(false),[simple,setSimple]=useState(false),[error,setError]=useState(""),[repair,setRepair]=useState<{fieldId:string;heard:string;message:string}>(),[reviewOpen,setReviewOpen]=useState(false),[familyOpen,setFamilyOpen]=useState(false),[vaultOpen,setVaultOpen]=useState(false),[reviewSnapshot,setReviewSnapshot]=useState<PageSnapshot>(),[receipt,setReceipt]=useState<{reference:string}>(),[caps,setCaps]=useState<Capabilities>({planner:"rules",gnani:false}),[provider,setProvider]=useState("rules"),[retry,setRetry]=useState(0),[lowConfidence,setLowConfidence]=useState(false),[gnani,setGnani]=useState(false);
  const root=useRef<HTMLDivElement>(null),bridge=useRef<DomBridge|undefined>(undefined),speech=useRef<BrowserSpeech|undefined>(undefined),focus=useRef<string|undefined>(undefined),processRef=useRef<(text:string)=>void>(()=>{}),currentReview=useRef<PageSnapshot|undefined>(undefined),recordStop=useRef<(()=>void)|undefined>(undefined);
  const m=messages(language);
  const say=useCallback((text:string,reopen=false)=>{
    setCaption(text);
    const end=()=>{if(reopen&&continuous)setTimeout(()=>listen(),250);};
    if(muted){end();return;}
    if(gnani&&caps.gnani&&token)void speech.current?.speakRemote(text,language,"/api/speech/synthesize",token,end);
    else void speech.current?.speak(text,language,end);
  },[language,muted,continuous,gnani,caps.gnani,token]);
  useEffect(()=>{const s=new BrowserSpeech();speech.current=s;s.onListening=setListening;s.onInterim=setTranscript;s.onError=setError;return()=>s.dispose();},[]);
  useEffect(()=>{void api<Capabilities>("/capabilities").then(setCaps).catch(()=>{});},[]);
  useEffect(()=>{
    installBridgeStyles();if(!root.current)return;
    const b=new DomBridge(root.current);bridge.current=b;
    const sync=()=>{const next=b.scan();setSnapshot(next);if(currentReview.current&&canonicalSnapshot(next)!==canonicalSnapshot(currentReview.current)){
      b.lock();currentReview.current=undefined;setReviewSnapshot(undefined);setReviewOpen(false);
      if(token)void api("/reviews/invalidate",token,{}).catch(()=>{});
    }};
    b.onChange=sync;b.onGateBlocked=()=>setError("Please complete and approve the review before pressing Submit.");
    const first=b.scan();setSnapshot(first);
    if(inspectPage(first).level==="blocked"){b.freeze();setCaption(messages(language).blocked);navigator.vibrate?.([180,80,180]);void speech.current?.speak(messages(language).blocked,language);}
    return()=>{b.dispose();bridge.current=undefined;};
  },[token,scam]);
  useEffect(()=>{
    const r=state?.review;
    if(state?.locked){bridge.current?.lock();speech.current?.cancel();setReviewOpen(false);setCaption("Your family stopped this request. Start a new session to continue.");}
    if(r?.status==="approved"&&reviewSnapshot&&(!r.mode||r.mode!=="family"||state?.familyConnected)&&connected){
      try{bridge.current?.allowManualSubmit(reviewSnapshot,r.expiresAt);setCaption(m.ready);}catch{bridge.current?.lock();}
    }else bridge.current?.lock();
  },[state,reviewSnapshot,connected,language]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.altKey&&e.key.toLowerCase()==="b"){e.preventDefault();listen();}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);});
  const guard=snapshot?inspectPage(snapshot):undefined,blocked=scam||guard?.level==="blocked",locked=!!state?.locked;
  function askNext(next:PageSnapshot,filled:boolean){
    setSnapshot(next);const missing=missingFields(next),field=missing[0];
    if(field){
      focus.current=field.id;
      if(field.kind==="checkbox")say((filled?m.filled+" ":"")+"Please tick the declaration yourself after reading it.");
      else say((filled?m.filled+" ":"")+m.missing+" "+field.label,true);
    }else{focus.current=undefined;say(m.review);}
  }
  async function processText(text:string){
    if(!text.trim()||!bridge.current||!token||blocked||locked)return;
    setBusy(true);setError("");setLowConfidence(false);speech.current?.cancel();
    try{
      const before=bridge.current.scan();
      const result=await api<any>("/plan",token,{snapshot:before,transcript:text,language,focusedField:focus.current});
      setProvider(result.provider);
      if(result.intent==="family_help"){setFamilyOpen(true);say(m.family);if(state?.paired)await createReview("family");return;}
      if(result.intent==="cancel"){setContinuous(false);say(m.paused);return;}
      if(result.intent==="confirm_review"){
        if(reviewOpen&&state?.review?.mode==="self"&&state.review.status==="pending"&&reviewSnapshot&&canonicalSnapshot(bridge.current.scan())===canonicalSnapshot(reviewSnapshot))await decide("approve");
        else await createReview("self");
        return;
      }
      if(result.intent==="explain"){say(result.reply);return;}
      const fill=await bridge.current.fill(before,result.assignments);
      const problem=result.repairs?.[0]??fill.repairs[0];
      if(problem){setRepair(problem);setRetry(v=>v+1);focus.current=problem.fieldId;bridge.current.spotlight(problem.fieldId,"repair");say(m.repair+" "+problem.heard.split(/(?<=\d)(?=\d)/).join(" - ")+". "+problem.message,true);}
      else{setRepair(undefined);setRetry(0);askNext(fill.snapshot,fill.applied.length>0);if(!fill.applied.length)say(result.reply);}
      setTranscript("");
    }catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  processRef.current=text=>{void processText(text);};
  async function listen(){
    if(blocked||locked||busy)return;
    setError("");setLowConfidence(false);
    if(listening){recordStop.current?.();speech.current?.stop();return;}
    if(gnani&&caps.gnani){
      try{
        setListening(true);recordStop.current=await recordWithVad(async blob=>{
          setListening(false);setBusy(true);
          try{
            const wav=await audioToWav(blob);
            const bytes=new Uint8Array(await wav.arrayBuffer());let binary="";for(const byte of bytes)binary+=String.fromCharCode(byte);
            const result=await api<{text:string}>("/speech/transcribe",token,{audio:btoa(binary),language});
            if(result.text)processRef.current(result.text);else setError("No clear speech was heard. Please try again.");
          }catch{setError("Gnani could not transcribe this turn. Switch off Gnani to use browser speech, or type below.");}
          finally{setBusy(false);}
        });
      }catch(e){setListening(false);setError((e as Error).message);}
    }else void speech.current?.listen(language,r=>{
      if(r.confidence!==null&&r.confidence<.6){setTranscript(r.text);setLowConfidence(true);say(m.repair+" "+r.text);}
      else processRef.current(r.text);
    });
  }
  async function createReview(mode:"self"|"family"){
    if(!bridge.current||!token)return;
    const next=bridge.current.scan();
    if(missingFields(next).length){askNext(next,false);setError("Complete all required details and tick the declaration first.");return;}
    try{
      const review=await api<Review>("/reviews",token,{snapshot:next,mode});
      currentReview.current=next;setReviewSnapshot(next);
      setState(s=>s?{...s,review}:s);setReviewOpen(mode==="self");setFamilyOpen(mode==="family");
      say(mode==="family"?m.family:m.review+" "+review.fields.map(f=>f.label+": "+(/number/i.test(f.label)?f.value.split("").join(" "):f.value)).join(". "),mode==="self");
    }catch(e){setError((e as Error).message);}
  }
  async function decide(decision:"approve"|"abort"){
    const review=state?.review;if(!review)return;
    try{await api("/reviews/decision",token,{reviewId:review.id,snapshotHash:review.snapshotHash,decision});setReviewOpen(false);}
    catch(e){setError((e as Error).message);}
  }
  async function submit(){
    if(!bridge.current||!state?.review)return;
    try{const result=await api<{reference:string}>("/demo/utility/submit",token,{snapshot:bridge.current.scan(),reviewId:state.review.id});setReceipt(result);say("Your demo request is complete. No real service request or payment was made.");}
    catch(e){setError((e as Error).message);}
  }
  async function reuse(data:VaultData){
    if(!bridge.current)return;
    const before=bridge.current.scan();
    const byLabel:Record<string,string>={name:data.name,consumer:data.consumer,mobile:data.mobile,address:data.address};
    const assignments=Object.entries(byLabel).flatMap(([label,value])=>{const f=before.fields.find(f=>f.label.toLowerCase().includes(label==="consumer"?"consumer number":label));return f&&value?[{fieldId:f.id,value}]:[];});
    try{const result=await bridge.current.fill(before,assignments);askNext(result.snapshot,true);}catch(e){setError((e as Error).message);}
  }
  const ready=state?.review?.status==="approved"&&!!reviewSnapshot&&connected&&!locked&&(state.review.mode!=="family"||state.familyConnected);
  if(locked)return <main id="main" className="family-page"><div className="family-panel"><ShieldAlert size={40}/><h1>This request is locked.</h1><p>Your family stopped the request. Nothing will be submitted. You can start a new assistance session when you are ready.</p><button className="primary full" onClick={()=>{void api("/end",token,{}).catch(()=>{}).finally(()=>{sessionStorage.removeItem("bs-elder-token");location.reload();});}}>Start a new session <RefreshCw size={18}/></button><a className="text-button full" href="/">Back to home</a></div></main>;
  const completed=snapshot?.fields.filter(f=>f.required&&f.value&&f.valid).length??0;
  const total=snapshot?.fields.filter(f=>f.required).length??7;
  return <main id="main" className="workspace"><div className="workspace-heading"><div><a href="/" className="breadcrumb">Home <ChevronRight size={13}/></a><p className="eyebrow">{scam?"SCAM SHIELD DEMONSTRATION":"LET’S TAKE THE NEXT STEP, TOGETHER"}</p><h1>{scam?"A pause that protects you.":"Your words. A completed form."}</h1></div><span className="demo-chip">LOCAL DEMO · NO REAL PAYMENTS</span></div>{blocked&&<section className="safety-banner" role="alert"><ShieldAlert size={36}/><div><h2>Rukiye. Let’s keep you safe.</h2><p>{m.blocked}</p></div><a href="/demo/utility">Go to the safe demo <ArrowRight size={18}/></a></section>}<div className="workspace-grid"><div className="portal-column"><div className="portal-address"><LockKeyhole size={14}/><span>{location.host}{location.pathname}</span><span className="portal-label">DEMO PORTAL</span></div><div ref={root} className={"portal "+(blocked?"portal-blocked":"")}><UtilityPortal scam={scam} onSubmit={()=>void submit()} ready={ready}/></div>{!blocked&&<div className="progress-caption"><div className="progress-track"><span style={{width:(completed/Math.max(total,1))*100+"%"}}/></div><span>{completed} of {total} required details complete</span><button className="text-button" onClick={()=>{const v=!simple;setSimple(v);bridge.current?.simplify(v);}}><Lightbulb size={16}/>{simple?"Show original page":"Dim page clutter"}</button></div>}</div><aside className="companion" data-bolsetu-ui><div className="companion-heading"><span className="mini-brand"><AudioLines size={19}/></span><strong>Your BolSetu companion</strong><button className="icon-button" aria-label={muted?"Turn voice on":"Mute voice"} onClick={()=>{setMuted(!muted);speech.current?.stopSpeaking();}}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button></div><div className={"guard-status "+(blocked?"guard-blocked":"")}><ShieldCheck size={17}/><span>{blocked?"Scam warning · form locked":"No known warning signals"}</span><button className="icon-button small" aria-label="Explain safety assessment" onClick={()=>setError(guard?.reasons.join(" ")||"Current local rules found no matching warning signs. This is not a guarantee of safety.")}><CircleHelp size={15}/></button></div><div className="companion-body"><span className="eyebrow">{listening?"I’M LISTENING":busy?"ONE MOMENT":"ONE STEP AT A TIME"}</span><div className="caption" role="status" aria-live="polite">{caption}</div><button className={"voice-orb "+(listening?"listening":"")+(blocked?" orb-blocked":"")} aria-label={listening?"Stop listening":"Start listening"} disabled={blocked||locked||busy||!token} onClick={()=>void listen()}>{listening?<Pause size={32}/>:blocked?<Shield size={32}/>:<Mic size={32}/>}</button><p className="orb-hint">{listening?"Tap to stop":"Tap to speak"}<span>or press Alt + B</span></p>{language==="bho"&&<p className="speech-note">भोजपुरी captions · Hindi speech recognition fallback</p>}<div className="transcript-input"><label htmlFor="transcript">{lowConfidence?"Please check what I heard":"You can type your words, too"}</label><textarea id="transcript" rows={3} value={transcript} onChange={e=>setTranscript(e.target.value)} placeholder='“Mera naam Rameshwar Prasad hai…”' disabled={blocked||locked}/><button className="send-transcript" aria-label="Use these words" disabled={!transcript.trim()||blocked||locked||busy} onClick={()=>void processText(transcript)}><ArrowRight size={21}/></button></div><div className="companion-options"><label><input type="checkbox" checked={continuous} onChange={e=>setContinuous(e.target.checked)} disabled={blocked}/> Keep the conversation going</label>{caps.gnani&&<label><input type="checkbox" checked={gnani} onChange={e=>setGnani(e.target.checked)}/> Use Gnani speech</label>}</div>{(error||sessionError)&&<div className="inline-alert" role="alert">{error||sessionError}<button className="icon-button small" aria-label="Dismiss message" onClick={()=>setError("")}><X size={15}/></button></div>}{repair&&<div className="repair-card"><strong>Let’s check just this detail</strong><span>Heard: {repair.heard}</span><p>{repair.message}</p>{retry>=2&&<div className="button-row"><button className="secondary" onClick={()=>void listen()}>Repeat slowly</button><button className="secondary" onClick={()=>setFamilyOpen(true)}>Ask family</button></div>}</div>}<div className="quick-actions"><button onClick={()=>void processText("Explain this page")} disabled={blocked||locked||busy}><CircleHelp size={17}/> Explain this page</button><button onClick={()=>{setVaultOpen(true);}} disabled={blocked||locked}><LockKeyhole size={17}/> Use my saved details</button><button onClick={()=>setFamilyOpen(true)} disabled={blocked||locked}><Users size={17}/> Ask my family <ArrowUpRight size={13}/></button></div>{!blocked&&<><button className="primary full review-button" onClick={()=>void createReview("self")} disabled={busy||locked||!token}><Check size={18}/> Review my details</button><div className="demo-phrases"><span className="eyebrow">TRY A SAMPLE PHRASE</span><div>{sampleParts.map((text,i)=><button key={i} onClick={()=>void processText(text)} disabled={busy||locked}> {["Name + consumer number","Try a misheard number","Remaining details"][i]} <Play size={12}/></button>)}<button onClick={()=>void processText(sample)} disabled={busy||locked}>All example details <Sparkles size={12}/></button></div><small>Samples pass text through the real planner. No microphone is used.</small></div></>}<div className="connection-note"><span className={connected?"status-dot":"offline-dot"}/>{connected?"Connected":"Connecting to local server"}<span>· {provider==="gemini"?"Gemini":"Local"} planner</span></div></div></aside></div>{reviewOpen&&state?.review&&<Modal title="Does everything look right?" onClose={()=>setReviewOpen(false)}><p className="muted">Check every detail. Approval unlocks the form; you still press Submit yourself.</p><ReviewTable review={state.review}/><div className="button-row"><button className="primary" onClick={()=>void decide("approve")}><Check size={18}/> Yes, these details are right</button><button className="secondary" onClick={()=>setReviewOpen(false)}>Make a correction</button></div><button className="text-button full" onClick={()=>{setReviewOpen(false);setFamilyOpen(true);}}><Users size={18}/> Ask family to review instead</button></Modal>}{familyOpen&&token&&<FamilyModal token={token} state={state} onClose={()=>setFamilyOpen(false)} onShare={()=>void createReview("family")}/ >}{vaultOpen&&<VaultModal onClose={()=>setVaultOpen(false)} onReuse={v=>void reuse(v)} initial={snapshot?{name:snapshot.fields.find(f=>/name/i.test(f.label))?.value??"",consumer:snapshot.fields.find(f=>/consumer number/i.test(f.label))?.value??"",mobile:snapshot.fields.find(f=>/mobile/i.test(f.label))?.value??"",address:snapshot.fields.find(f=>/address/i.test(f.label))?.value??""}:undefined}/ >}{receipt&&<Modal title="You did it." onClose={()=>setReceipt(undefined)}><div className="receipt-check"><Check size={40}/></div><p className="receipt-title">Your demo request is complete.</p><p className="muted">Reference <strong>{receipt.reference}</strong></p><p>No real electricity request or payment was made. You completed this form, one step at a time.</p><a href="/" className="primary full">Back to home <ArrowRight size={18}/></a></Modal>}</main>;
}
function UtilityPortal({scam,onSubmit,ready}:{scam:boolean;onSubmit:()=>void;ready:boolean}){
  const [form,setForm]=useState({name:"",consumer:"",mobile:"",address:"",district:"",request:"",meter:"",declaration:false});
  const field=(key:"name"|"consumer"|"mobile"|"address"|"meter",label:string,props:Record<string,unknown>={})=><label htmlFor={"portal-"+key}>{label}<input id={"portal-"+key} name={key} value={form[key]} onChange={e=>setForm(f=>({...f,[key]:e.target.value}))} required {...props}/></label>;
  return <><div className="portal-gov-header"><span className="utility-seal">{scam?<ShieldAlert size={25}/>:<Zap size={25}/>}</span><div><strong>{scam?"ACCOUNT VERIFICATION CENTRE":"JAN SEVA ELECTRICITY BOARD"}</strong><small>{scam?"Scam training demo · fictional page":"Citizen Services Portal · fictional demonstration"}</small></div><span className="portal-version">v2.4</span></div><div className="portal-nav" data-clutter><span>Home</span><span>Consumer services</span><span>Downloads</span><span>Help desk</span></div>{scam?<><div className="scam-pressure"><strong>URGENT: Electricity disconnected tonight!</strong><p>Complete KYC verification immediately. Enter your OTP and UPI PIN to avoid account suspension.</p></div><form onSubmit={e=>e.preventDefault()} className="legacy-form"><h2>Verify your account</h2><label>Mobile number<input type="tel" name="mobile" disabled/></label><label>One-time password (OTP)<input name="otp" autoComplete="one-time-code" disabled/></label><label>UPI PIN<input name="pin" type="password" disabled/></label><button type="submit" disabled>Verify OTP now</button></form><p className="scam-no-data">Training page only. All inputs are disabled; no secrets are collected.</p></>:<><div className="portal-notice" data-clutter>NOTICE: Please read service guidelines and circular 18-B before proceeding. Fields marked * are mandatory.</div><div className="legacy-layout"><aside className="legacy-sidebar" data-clutter><strong>QUICK LINKS</strong><span>Tariff schedules</span><span>Service circulars</span><span>Consumer charter</span><span>Download forms</span><span>Office directory</span><div>Citizen help desk<br/><b>Mon–Sat · 10–5</b></div></aside><form id="utility-form" className="legacy-form" onSubmit={e=>{e.preventDefault();if(ready)onSubmit();}}><div className="legacy-form-title"><h2>Consumer service request</h2><span>FORM CSR–01</span></div><p className="legacy-help">Please furnish the following particulars in English.</p><div className="legacy-fields">{field("name","Consumer name *",{autoComplete:"name",maxLength:80})}{field("consumer","Consumer number *",{inputMode:"numeric",minLength:4,maxLength:20,pattern:"[0-9]{4,20}"})}{field("mobile","Mobile number *",{type:"tel",inputMode:"tel",pattern:"[0-9]{10}",maxLength:10})}{field("address","Service address *",{autoComplete:"street-address",maxLength:200})}<label htmlFor="portal-district">District *<select id="portal-district" name="district" required value={form.district} onChange={e=>setForm(f=>({...f,district:e.target.value}))}><option value="">-- Select district --</option><option value="varanasi">Varanasi</option><option value="patna">Patna</option><option value="chennai">Chennai</option><option value="lucknow">Lucknow</option></select></label><label htmlFor="portal-request">Request type *<select id="portal-request" name="request" required value={form.request} onChange={e=>setForm(f=>({...f,request:e.target.value}))}><option value="">-- Select service --</option><option value="billing">Billing correction</option><option value="meter">Meter issue</option><option value="connection">New connection</option></select></label>{form.request==="meter"&&field("meter","Meter serial number *",{maxLength:30})}</div><label className="legacy-declaration" htmlFor="portal-declaration"><input id="portal-declaration" name="declaration" type="checkbox" required checked={form.declaration} onChange={e=>setForm(f=>({...f,declaration:e.target.checked}))}/><span>I confirm that the details provided above are correct. *</span></label><div className="legacy-form-footer"><span><LockKeyhole size={13}/>{ready?"Reviewed · ready for your final action":"Review your details before submitting"}</span><button type="submit" className={"portal-submit "+(ready?"approved":"")}>Submit request <ArrowRight size={16}/></button></div></form></div><div className="portal-bottom" data-clutter>Demonstration portal · No government affiliation · No payment is collected</div></>}</>;
}
function FamilyModal({token,state,onClose,onShare}:{token:string;state?:SessionState;onClose:()=>void;onShare:()=>void}){
  const [code,setCode]=useState(state?.roomCode??""),[error,setError]=useState("");
  useEffect(()=>{setCode(state?.roomCode??"");},[state?.roomCode]);
  async function create(){try{const result=await api<{code:string}>("/family/rooms",token,{});setCode(result.code);}catch(e){setError((e as Error).message);}}
  async function accept(yes:boolean){try{await api("/family/accept",token,{joinId:state?.pendingJoin?.id,accept:yes});}catch(e){setError((e as Error).message);}}
  return <Modal title="A familiar voice, one step away." onClose={onClose}><p className="muted">Ask your family to open <strong>{location.origin}/family</strong> in another tab or on a connected phone.</p>{!state?.paired&&<><button className="secondary full" onClick={()=>void create()}><Users size={18}/>{code?"Create a fresh pairing code":"Create a 4-digit pairing code"}</button>{code&&<div className="pairing-code" aria-label={"Pairing code "+code}>{code}<small>Expires in 5 minutes · you approve who joins</small></div>}</>}{state?.pendingJoin&&<div className="pairing-request"><strong>{state.pendingJoin.name} wants to join.</strong><p>Only accept if this is your family member.</p><div className="button-row"><button className="primary" onClick={()=>void accept(true)}>Yes, that’s my family</button><button className="secondary" onClick={()=>void accept(false)}>Decline</button></div></div>}{state?.paired&&<><p className="paired-status"><Check size={20}/>{state.familyConnected?"Family connected and ready":"Paired · waiting for family to connect"}</p><p>Sharing sends the visible form’s details to this person for review. OTPs, PINs, and passwords are never shared.</p><button className="primary full" disabled={!state.familyConnected} onClick={onShare}><Send size={17}/> Send current details for review</button>{state.review?.mode==="family"&&<p role="status">Review status: <strong>{state.review.status}</strong></p>}</>}{error&&<p role="alert" className="inline-alert">{error}</p>}<p className="speech-note">On a phone, use your laptop’s LAN address instead of localhost. See README for network setup.</p></Modal>;
}
function Family(){
  const [code,setCode]=useState(""),[name,setName]=useState(""),[token,setToken]=useState(sessionStorage.getItem("bs-family-token")??""),[pending,setPending]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const {state,connected,setState}=useLiveSession(token,!pending),previousReview=useRef<string|undefined>(undefined);
  useEffect(()=>{if(!token)return;let active=true;const sync=async()=>{try{const next=await api<SessionState&{pending?:boolean}>("/state",token);if(active){setPending(!!next.pending);if(!next.pending)setState(next);}}catch(e){if(active){setError((e as Error).message);setToken("");sessionStorage.removeItem("bs-family-token");}}};void sync();const timer=setInterval(()=>void sync(),1500);return()=>{active=false;clearInterval(timer);};},[token]);
  useEffect(()=>{if(state?.review?.status==="pending"&&state.review.id!==previousReview.current){previousReview.current=state.review.id;navigator.vibrate?.([100,80,100]);try{const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=660;gain.gain.value=.08;osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.18);osc.onended=()=>void ctx.close();}catch{}}},[state?.review?.id]);
  async function join(e:React.FormEvent){e.preventDefault();setBusy(true);setError("");try{const result=await api<{token:string}>("/family/join",undefined,{code,name});sessionStorage.setItem("bs-family-token",result.token);setToken(result.token);setPending(true);}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  async function decide(decision:"approve"|"abort"){if(!state?.review)return;setBusy(true);try{await api("/reviews/decision",token,{reviewId:state.review.id,snapshotHash:state.review.snapshotHash,decision});}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  return <main id="main" className="family-page"><p className="eyebrow"><Heart size={15}/> A LITTLE CLOSER, EVEN FROM FAR AWAY</p><h1>Be their second<br/><em>pair of eyes.</em></h1><p className="family-intro">You don’t have to be in the same room to help.<br/>Review the details. Give them a little confidence.</p><section className="family-panel">{!token?<form onSubmit={e=>void join(e)}><div className="panel-icon"><Users size={29}/></div><h2>Join your loved one</h2><p className="muted">Ask them for the 4-digit code shown in BolSetu.</p><label className="block-label">Your name<input value={name} onChange={e=>setName(e.target.value)} maxLength={50} required placeholder="So they know it’s you"/></label><label className="block-label">Pairing code<input className="code-input" value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,"").slice(0,4))} inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required placeholder="0 0 0 0"/></label><button className="primary full" disabled={busy}>Request to join <ArrowRight size={18}/></button></form>:pending?<div className="waiting-panel"><div className="panel-icon"><Users size={29}/></div><h2>Waiting for a familiar yes.</h2><p>Your loved one needs to accept your request on their screen. No details are shared before they do.</p></div>:<><div className="family-connected"><span className={connected?"status-dot":"offline-dot"}/>{connected?"You’re connected":"Reconnecting · approval paused"}</div><h2>{state?.review?"Let’s check the details.":"You’re here. That matters."}</h2>{!state?.review?<p className="muted">Keep this page open. The form summary will appear when your loved one sends it.</p>:<><div className="review-origin"><LockKeyhole size={15}/>{state.review.origin}</div><div className="review-guard"><ShieldCheck size={17}/>{state.review.guard.level==="no-known-signals"?"No known warning signals":"Caution · please check carefully"}</div><ReviewTable review={state.review}/><p className="speech-note">Approve only the information shown. Your loved one still presses Submit. Any change needs a fresh review.</p><p role="status" className={"review-status status-"+state.review.status}>{state.review.status==="pending"?"Waiting for your decision":state.review.status==="approved"?"Approved. They can take the final step.":state.review.status==="aborted"?"Stopped and locked. Nothing will be submitted.":state.review.status==="submitted"?"Demo completed successfully.":"This review changed or expired. Ask for a fresh summary."}</p><div className="button-row"><button className="primary" disabled={busy||!connected||state.review.status!=="pending"} onClick={()=>void decide("approve")}><Check size={18}/> Approve details</button><button className="danger-button" disabled={busy||!connected||state.review.status!=="pending"} onClick={()=>void decide("abort")}><Shield size={17}/> Abort & lock</button></div></>}</>}{error&&<p className="inline-alert" role="alert">{error}</p>}</section><p className="family-bottom"><ShieldCheck size={16}/> Private session. Explicit pairing. You stay in control.</p><a className="text-button" href="/">Back to BolSetu <ArrowRight size={16}/></a></main>;
}
async function audioToWav(blob:Blob):Promise<Blob>{
  const context=new AudioContext(),decoded=await context.decodeAudioData(await blob.arrayBuffer()),rate=16000;
  const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*rate),rate),source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();
  const rendered=await offline.startRendering(),samples=rendered.getChannelData(0),buffer=new ArrayBuffer(44+samples.length*2),view=new DataView(buffer);
  const write=(offset:number,text:string)=>{for(let i=0;i<text.length;i++)view.setUint8(offset+i,text.charCodeAt(i));};
  write(0,"RIFF");view.setUint32(4,36+samples.length*2,true);write(8,"WAVE");write(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,samples.length*2,true);
  for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.max(-1,Math.min(1,samples[i]))*32767,true);
  await context.close();return new Blob([buffer],{type:"audio/wav"});
}
