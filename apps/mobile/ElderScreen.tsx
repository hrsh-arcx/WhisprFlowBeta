import React, {useEffect,useRef,useState} from "react";
import {Alert,Linking,SafeAreaView,ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from "react-native";
import {WebView, type WebViewMessageEvent} from "react-native-webview";
import * as Speech from "expo-speech";
import * as Haptics from "expo-haptics";
import * as SecureStore from "expo-secure-store";
import {ExpoSpeechRecognitionModule,useSpeechRecognitionEvent} from "expo-speech-recognition";
import {io} from "socket.io-client";
import {canonicalSnapshot,inspectPage,languages,localeFor,messages,missingFields,SnapshotSchema,type Language,type PageSnapshot,type SessionState} from "../../packages/core/src/index";
import bridgeSource from "./bridge.generated";

// Android emulator default. Physical phones can enter the computer's LAN address.
export function ElderScreen({base,initialUrl,initialLanguage}:{base:string;initialUrl:string;initialLanguage:Language}){
  const [server,setServer]=useState(base),[draftServer,setDraftServer]=useState(server);
  const [url,setUrl]=useState(initialUrl),[draftUrl,setDraftUrl]=useState(url),[token,setToken]=useState("");
  const [state,setState]=useState<SessionState>(),[snapshot,setSnapshot]=useState<PageSnapshot>(),[reviewSnapshot,setReviewSnapshot]=useState<PageSnapshot>();
  const [language,setLanguage]=useState<Language>(initialLanguage),[caption,setCaption]=useState(messages(language).hello),[words,setWords]=useState(""),[listening,setListening]=useState(false),[ready,setReady]=useState(false),[blocked,setBlocked]=useState(false),[reviewing,setReviewing]=useState(false),[expanded,setExpanded]=useState(false),[connected,setConnected]=useState(false);
  const web=useRef<WebView>(null),actualUrl=useRef(url),focused=useRef<string|undefined>(undefined),lastPlan=useRef<PageSnapshot|undefined>(undefined),reviewRef=useRef<PageSnapshot|undefined>(undefined);
  const conversing=useRef(false),alive=useRef(true),continueListening=useRef<()=>void>(()=>{});
  const liveStatus=useRef({ready,blocked,locked:!!state?.locked});
  liveStatus.current={ready,blocked,locked:!!state?.locked};
  const pendingRepair=useRef<{fieldId:string;heard:string;message:string}|undefined>(undefined);
  const m=messages(language);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;conversing.current=false;ExpoSpeechRecognitionModule.abort();void Speech.stop();};},[]);
  async function api(path:string,body?:unknown){
    const r=await fetch(server+"/api"+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const data=await r.json();if(!r.ok)throw new Error(data.message);return data;
  }
  const tell=(text:string,reopen=false)=>{
    if(!alive.current)return;
    setCaption(text);
    void Speech.stop().then(()=>{if(!alive.current)return;Speech.speak(text,{language:localeFor(language),rate:.92,onDone:()=>{
      const status=liveStatus.current;
      if(reopen&&alive.current&&conversing.current&&status.ready&&!status.blocked&&!status.locked)setTimeout(()=>continueListening.current(),250);
    }});});
  };
  const send=(message:unknown)=>web.current?.injectJavaScript("window.BolSetuNative?.receive("+JSON.stringify(message)+"); true;");
  useEffect(()=>{let active=true;void(async()=>{try{
    const r=await fetch(server+"/api/sessions",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}),data=await r.json();
    if(!r.ok)throw new Error();if(active){setToken(data.token);setState(data.state);}
  }catch{if(active)setCaption("Connect to your running BolSetu server. Check the address above.");}})();return()=>{active=false;};},[server]);
  useEffect(()=>{
    if(!token)return;
    const socket=io(server,{auth:{token}});
    socket.on("connect",()=>setConnected(true));socket.on("disconnect",()=>{setConnected(false);send({type:"LOCK"});});
    socket.on("session:state",(s:SessionState)=>setState(s));
    return()=>{socket.disconnect();};
  },[token,server]);
  useEffect(()=>{
    const r=state?.review;
    if(state?.locked){send({type:"LOCK"});setReady(false);tell("Your family stopped this request. Start a new session to continue.");}
    else if(r?.status==="approved"&&reviewSnapshot&&connected&&(r.mode!=="family"||state?.familyConnected)){send({type:"UNLOCK",snapshot:reviewSnapshot,expiresAt:r.expiresAt});tell(m.ready);setReviewing(false);}
    else send({type:"LOCK"});
  },[state,reviewSnapshot,connected]);
  useSpeechRecognitionEvent("start",()=>setListening(true));
  useSpeechRecognitionEvent("end",()=>setListening(false));
  useSpeechRecognitionEvent("error",()=>{setListening(false);setCaption("Device speech is unavailable. You can type your words below.");});
  useSpeechRecognitionEvent("result",event=>{
    const heard=event.results[0]?.transcript??"";setWords(heard);
    if(event.isFinal&&heard){
      if(event.results[0]?.confidence!==undefined&&event.results[0].confidence>=0&&event.results[0].confidence<.6)tell(m.repair+" "+heard);
      else void plan(heard);
    }
  });
  async function listen(){
    if(!alive.current)return;
    if(listening){conversing.current=false;ExpoSpeechRecognitionModule.stop();return;}
    if(!liveStatus.current.ready||liveStatus.current.blocked||liveStatus.current.locked)return;
    const permission=await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if(!permission.granted){tell("Microphone permission was not granted. Type your words instead.");return;}
    conversing.current=true;await Speech.stop();void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    ExpoSpeechRecognitionModule.start({lang:localeFor(language),interimResults:true,continuous:false,contextualStrings:snapshot?.fields.flatMap(f=>[f.label,...(f.options?.map(o=>o.label)??[])])??[],androidIntentOptions:{EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS:2500}});
  }
  continueListening.current=()=>{void listen();};
  async function plan(text:string){
    if(!snapshot||blocked||state?.locked||!ready)return;
    try{
      ExpoSpeechRecognitionModule.stop();
      const result=await api("/plan",{snapshot,transcript:text,language,focusedField:focused.current});
      if(!alive.current)return;
      if(result.intent==="family_help"){setExpanded(true);tell(m.family);if(state?.paired&&state.familyConnected)await review("family");return;}
      if(result.intent==="cancel"){conversing.current=false;tell(m.paused);return;}
      if(result.intent==="confirm_review"){
        if(reviewing&&state?.review?.mode==="self"&&state.review.status==="pending"&&reviewSnapshot&&canonicalSnapshot(snapshot)===canonicalSnapshot(reviewSnapshot))await decision("approve");
        else await review("self");
        return;
      }
      if(result.intent!=="fill"){tell(result.reply);return;}
      lastPlan.current=snapshot;
      pendingRepair.current=result.repairs?.[0];
      send({type:"FILL",snapshot,assignments:result.assignments});
      setWords("");
    }catch(e){tell((e as Error).message);}
  }
  function receive(event:WebViewMessageEvent){
    try{
      if(event.nativeEvent.data.length>100000)return;
      const message=JSON.parse(event.nativeEvent.data);
      if(message.type==="MANUAL_SUBMIT"){void finishDemo();return;}
      if(message.url!==actualUrl.current)return;
      if(["BRIDGE_READY","SNAPSHOT","PAGE_CHANGED","FILLED"].includes(message.type)){
        const next=SnapshotSchema.parse(message.type==="FILLED"?message.payload.snapshot:message.payload);
        next.url=actualUrl.current;
        if(reviewRef.current&&canonicalSnapshot(next)!==canonicalSnapshot(reviewRef.current)){
          reviewRef.current=undefined;setReviewSnapshot(undefined);setReviewing(false);send({type:"LOCK"});void api("/reviews/invalidate",{}).catch(()=>{});
        }
        const verdict=inspectPage(next);
        setSnapshot(next);setReady(true);
        if(verdict.level==="blocked"){conversing.current=false;ExpoSpeechRecognitionModule.abort();setBlocked(true);setReady(false);tell(m.blocked);void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);return;}
        if(next.fields.some(f=>f.sensitive)){conversing.current=false;ExpoSpeechRecognitionModule.abort();setReady(false);tell("Handle sign-in and verification yourself after checking the address. BolSetu will help with the next form.");return;}
        if(message.type==="FILLED"){
          const repair=pendingRepair.current;pendingRepair.current=undefined;
          if(repair){focused.current=repair.fieldId;send({type:"HIGHLIGHT",fieldId:repair.fieldId});tell(m.repair+" "+repair.heard+". "+repair.message,true);return;}
          const field=missingFields(next)[0];focused.current=field?.id;
          tell(field?(field.kind==="checkbox"?"Please read and tick the declaration yourself.":m.missing+" "+field.label):m.review,!!field&&field.kind!=="checkbox");
        }
      }
      if(message.type==="GATE_BLOCKED")tell("Check and approve all details before submitting.");
      if(message.type==="ERROR")tell(message.payload.message);
    }catch{setCaption("The page could not be scanned. Try reloading or use the external browser.");}
  }
  async function review(mode:"self"|"family"){
    if(!snapshot)return;
    try{
      if(missingFields(snapshot).length)throw new Error("Complete the required details and declaration first.");
      const r=await api("/reviews",{snapshot,mode});reviewRef.current=snapshot;setReviewSnapshot(snapshot);setState(s=>s?{...s,review:r}:s);setReviewing(mode==="self");setExpanded(true);
      if(mode==="self")tell(m.review+" "+r.fields.map((f:{label:string;value:string})=>f.label+": "+f.value).join(". "),true);
    }catch(e){tell((e as Error).message);}
  }
  async function decision(decision:"approve"|"abort"){
    if(!state?.review)return;
    try{await api("/reviews/decision",{reviewId:state.review.id,snapshotHash:state.review.snapshotHash,decision});}catch(e){tell((e as Error).message);}
  }
  async function finishDemo(){
    if(!snapshot||!state?.review)return;
    try{const result=await api("/demo/utility/submit",{snapshot,reviewId:state.review.id});Alert.alert("You did it.","Simulated receipt "+result.reference+". No real payment or service request was made.");}
    catch(e){tell((e as Error).message);}
  }
  async function pair(){try{await api("/family/rooms",{});setExpanded(true);}catch(e){tell((e as Error).message);}}
  async function accept(){try{await api("/family/accept",{joinId:state?.pendingJoin?.id,accept:true});}catch(e){tell((e as Error).message);}}
  async function save(){
    if(!snapshot)return;
    const values=snapshot.fields.filter(f=>!f.sensitive&&f.kind!=="button"&&f.kind!=="checkbox"&&f.value).map(f=>({label:f.label,value:f.value}));
    const data=JSON.stringify(values);
    if(data.length>1800){tell("These details are too large for the device vault.");return;}
    Alert.alert("Save on this device?","Only confirmed reusable details will be encrypted in device secure storage.",[{text:"Cancel",style:"cancel"},{text:"Save",onPress:()=>{void SecureStore.setItemAsync("bolsetu-profile",data).then(()=>tell("Your details were saved securely on this device."));}}]);
  }
  async function reuse(){
    try{
      const data=await SecureStore.getItemAsync("bolsetu-profile");
      if(!data||!snapshot){tell("No details saved on this device yet.");return;}
      const values=JSON.parse(data) as {label:string;value:string}[];
      Alert.alert("Reuse saved details?","These values will be entered on "+new URL(snapshot.url).hostname,[{text:"Cancel",style:"cancel"},{text:"Use details",onPress:()=>send({type:"FILL",snapshot,assignments:values.flatMap(v=>{const f=snapshot.fields.find(f=>!f.sensitive&&f.label===v.label);return f?[{fieldId:f.id,value:v.value}]:[];})})}]);
    }catch{tell("Could not unlock device details.");}
  }
  return <SafeAreaView style={s.app}><View style={s.header}><Text style={s.brand}>≋ BolSetu</Text><TouchableOpacity onPress={()=>setExpanded(!expanded)}><Text style={s.headerLink}>{expanded?"Close settings":"Settings & family"}</Text></TouchableOpacity></View>{expanded&&<ScrollView style={s.settings}><Text style={s.label}>Local server</Text><TextInput style={s.input} value={draftServer} onChangeText={setDraftServer} autoCapitalize="none"/><Button label="Connect to server" onPress={()=>{const base=draftServer.replace(/\/$/,"");setServer(base);setUrl(base+"/portal/utility");setDraftUrl(base+"/portal/utility");setExpanded(false);}}/><Text style={s.label}>Portal address</Text><TextInput style={s.input} value={draftUrl} onChangeText={setDraftUrl} autoCapitalize="none"/><Button label="Open portal" onPress={()=>{try{const parsed=new URL(draftUrl);if(!["http:","https:"].includes(parsed.protocol))throw new Error();setUrl(parsed.href);setBlocked(false);setExpanded(false);}catch{tell("Please enter a complete http or https address.");}}}/><View style={s.row}>{languages.map(l=><TouchableOpacity key={l.id} onPress={()=>setLanguage(l.id)} style={s.language}><Text>{l.label}</Text></TouchableOpacity>)}</View><Text style={s.note}>Bhojpuri uses Hindi device recognition. Device speech endpointing and installed voices vary.</Text><Button label="Open scam demonstration" onPress={()=>{setUrl(server+"/portal/scam");setExpanded(false);}}/><Button label="Create family pairing code" onPress={()=>void pair()}/>{state?.roomCode&&<Text style={s.code}>{state.roomCode}</Text>}{state?.pendingJoin&&<><Text>{state.pendingJoin.name} wants to join. Is this your family?</Text><Button label="Accept my family" onPress={()=>void accept()}/></>}<Button label="Send form to paired family" onPress={()=>void review("family")}/><Button label="Save details on this device" onPress={()=>void save()}/><Button label="Use saved details" onPress={()=>void reuse()}/><Button label="Delete saved details" onPress={()=>{void SecureStore.deleteItemAsync("bolsetu-profile").then(()=>tell("Saved details deleted."));}}/><Button label="Open family page in browser" onPress={()=>void Linking.openURL(server+"/family")}/></ScrollView>}{blocked?<View style={s.shield}><Text style={s.shieldTitle}>Scam Shield · Page locked</Text><Text style={s.caption}>{m.blocked}</Text><Button label="Return to electricity demo" onPress={()=>{setBlocked(false);setUrl(server+"/portal/utility");}}/></View>:<WebView ref={web} source={{uri:url}} style={s.web} onNavigationStateChange={nav=>{if(nav.url!==actualUrl.current){actualUrl.current=nav.url;setReady(false);setSnapshot(undefined);reviewRef.current=undefined;setReviewSnapshot(undefined);setReviewing(false);void api("/reviews/invalidate",{}).catch(()=>{});}}} onLoadEnd={()=>web.current?.injectJavaScript(bridgeSource+";true;")} onMessage={receive} onError={()=>tell("This site could not be opened. Check the address or use your browser.")} onShouldStartLoadWithRequest={r=>/^https?:\/\//.test(r.url)} javaScriptEnabled domStorageEnabled mixedContentMode="never" setSupportMultipleWindows={false}/>}<View style={s.companion}><Text accessibilityLiveRegion="polite" style={s.caption}>{caption}</Text><View style={s.row}><TouchableOpacity accessibilityLabel={listening?"Stop listening":"Start listening"} style={[s.mic,listening&&s.listening]} disabled={!ready||blocked||!!state?.locked} onPress={()=>void listen()}><Text style={s.micText}>{listening?"■":"●"}</Text></TouchableOpacity><TextInput accessibilityLabel="Your words" style={[s.input,s.words]} value={words} onChangeText={setWords} placeholder="Type your words…" multiline/><Button label="Use words" onPress={()=>void plan(words)} disabled={!ready||blocked}/></View><Button label="Review my details" onPress={()=>void review("self")} disabled={!ready||blocked}/><Text style={s.note}>{connected?"Connected":"Disconnected · review paused"} · Nothing is submitted automatically.</Text></View>{reviewing&&state?.review&&<View style={s.review}><ScrollView><Text style={s.shieldTitle}>Does everything look right?</Text>{state.review.fields.map(f=><Text style={s.reviewField} key={f.id}>{f.label}: {f.value}</Text>)}<Button label="Yes, approve these details" onPress={()=>void decision("approve")}/><Button label="Abort and lock" onPress={()=>void decision("abort")}/><Button label="Make corrections" onPress={()=>setReviewing(false)}/></ScrollView></View>}</SafeAreaView>;
}
function Button({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){return <TouchableOpacity accessibilityRole="button" disabled={disabled} style={[s.button,disabled&&{opacity:.45}]} onPress={onPress}><Text style={s.buttonText}>{label}</Text></TouchableOpacity>;}
const s=StyleSheet.create({
  app:{flex:1,backgroundColor:"#fffbf5"},header:{padding:16,backgroundColor:"#132238",flexDirection:"row",justifyContent:"space-between",alignItems:"center"},brand:{fontSize:25,color:"#fffbf5",fontWeight:"700"},headerLink:{color:"#fffbf5",fontSize:15,padding:10},web:{flex:1},settings:{maxHeight:430,padding:16},label:{fontSize:18,color:"#132238",marginTop:12},input:{borderColor:"#b9c8bb",borderWidth:1,borderRadius:8,padding:13,minHeight:56,fontSize:18,backgroundColor:"white",marginVertical:6},row:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:8},language:{padding:12,backgroundColor:"#e6eee2",borderRadius:8,minHeight:48},note:{fontSize:12,color:"#526064",marginVertical:7,lineHeight:19},button:{backgroundColor:"#132238",borderRadius:8,padding:15,minHeight:56,justifyContent:"center",alignItems:"center",marginVertical:5},buttonText:{color:"#fffbf5",fontSize:17,fontWeight:"600"},companion:{padding:14,borderTopWidth:1,borderColor:"#dce3d7"},caption:{fontSize:20,lineHeight:30,color:"#132238",marginBottom:10},mic:{height:64,width:64,borderRadius:32,backgroundColor:"#0f766e",alignItems:"center",justifyContent:"center"},listening:{backgroundColor:"#d97706"},micText:{color:"#fffbf5",fontSize:30},words:{flex:1,minWidth:100},code:{fontSize:40,letterSpacing:12,textAlign:"center",margin:20},shield:{flex:1,padding:26,justifyContent:"center",backgroundColor:"#fff0eb"},shieldTitle:{fontSize:25,color:"#991b1b",fontWeight:"700",marginBottom:20},review:{position:"absolute",left:14,right:14,top:80,bottom:50,backgroundColor:"#fffbf5",padding:20,borderRadius:14,borderWidth:2,borderColor:"#0f766e",elevation:10},reviewField:{fontSize:18,lineHeight:28,paddingVertical:10,borderBottomWidth:1,borderColor:"#dce3d7",color:"#132238"}
});
