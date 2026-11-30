import React,{useEffect,useRef,useState} from "react";
import {ScrollView,StyleSheet,Text,TextInput,TouchableOpacity,View} from "react-native";
import * as SecureStore from "expo-secure-store";
import * as Haptics from "expo-haptics";
import {io} from "socket.io-client";
import type {SessionState} from "../../packages/core/src/index";

export function FamilyScreen({base}:{base:string}){
  const [name,setName]=useState(""),[code,setCode]=useState(""),[token,setToken]=useState(""),[pending,setPending]=useState(true),[state,setState]=useState<SessionState>(),[connected,setConnected]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const lastReview=useRef<string|undefined>(undefined);
  async function api(path:string,body?:unknown,credential=token){
    const r=await fetch(base+"/api"+path,{method:body===undefined?"GET":"POST",headers:{"Content-Type":"application/json",...(credential?{Authorization:"Bearer "+credential}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const data=await r.json();if(!r.ok)throw new Error(data.message);return data;
  }
  useEffect(()=>{void SecureStore.getItemAsync("bolsetu-family").then(raw=>{if(raw){const saved=JSON.parse(raw);if(saved.base===base)setToken(saved.token);}}).catch(()=>{});},[base]);
  useEffect(()=>{
    if(!token)return;let active=true;
    const sync=async()=>{try{const next=await api("/state");if(!active)return;setPending(!!next.pending);if(!next.pending)setState(next);}catch(e){if(active){setError((e as Error).message);setToken("");void SecureStore.deleteItemAsync("bolsetu-family");}}};
    void sync();const timer=setInterval(()=>void sync(),1500);return()=>{active=false;clearInterval(timer);};
  },[token,base]);
  useEffect(()=>{
    if(!token||pending)return;const socket=io(base,{auth:{token}});
    socket.on("connect",()=>setConnected(true));socket.on("disconnect",()=>setConnected(false));socket.on("session:state",(next:SessionState)=>setState(next));
    return()=>{socket.disconnect();};
  },[token,pending,base]);
  useEffect(()=>{
    if(state?.review?.status==="pending"&&state.review.id!==lastReview.current){lastReview.current=state.review.id;void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);}
  },[state?.review?.id]);
  async function join(){
    setBusy(true);setError("");
    try{const result=await api("/family/join",{code,name},"");setToken(result.token);setPending(true);await SecureStore.setItemAsync("bolsetu-family",JSON.stringify({base,token:result.token}));}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  async function decide(decision:"approve"|"abort"){
    if(!state?.review)return;setBusy(true);
    try{await api("/reviews/decision",{reviewId:state.review.id,snapshotHash:state.review.snapshotHash,decision});}
    catch(e){setError((e as Error).message);}finally{setBusy(false);}
  }
  const review=state?.review;
  return <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled"><Text style={s.eyebrow}>NATIVE FAMILY CO-PILOT</Text><Text style={s.title}>Be their second{"\n"}pair of eyes.</Text><Text style={s.intro}>दूर रहकर भी, साथ रहें।{"\n"}Review the details your loved one chooses to share.</Text>{!token?<View style={s.panel}><Text style={s.heading}>Join your loved one</Text><Text style={s.label}>Your name</Text><TextInput accessibilityLabel="Your name" style={s.input} value={name} onChangeText={setName} maxLength={50} placeholder="So they know it’s you"/><Text style={s.label}>4-digit pairing code</Text><TextInput accessibilityLabel="Pairing code" style={[s.input,s.code]} value={code} onChangeText={v=>setCode(v.replace(/\D/g,"").slice(0,4))} keyboardType="number-pad" maxLength={4} placeholder="0 0 0 0"/><Button label="Request to join" disabled={busy||code.length!==4||!name.trim()} onPress={()=>void join()}/></View>:pending?<View style={s.panel}><Text style={s.heading}>Waiting for a familiar yes.</Text><Text style={s.copy}>Your loved one must accept your name on their device before any details are shared.</Text></View>:<View style={s.panel}><Text style={s.connection}>{connected?"● Connected":"● Reconnecting — approval paused"}</Text><Text style={s.heading}>{review?"Let’s check the details.":"You’re here. That matters."}</Text>{!review?<Text style={s.copy}>Keep this screen open. Their summary will appear when they send it.</Text>:<><Text selectable style={s.origin}>{review.origin}</Text><Text style={s.guard}>{review.guard.level==="no-known-signals"?"No known warning signals":"Caution — check the page carefully"}</Text>{review.guard.reasons.map(reason=><Text key={reason} style={s.copy}>{reason}</Text>)}{review.fields.map(field=><View key={field.id} style={s.field}><Text style={s.fieldLabel}>{field.label}</Text><Text selectable style={s.fieldValue}>{field.value}</Text></View>)}<Text accessibilityLiveRegion="polite" style={s.status}>{review.status==="pending"?"Waiting for your decision":review.status==="approved"?"Approved. Their final click stays theirs.":review.status==="aborted"?"Aborted and locked. Nothing will be submitted.":review.status==="submitted"?"Demo request completed.":"This review changed or expired. Ask for a fresh summary."}</Text><Text style={s.copy}>Approval covers only these exact details. Any edit requires a fresh review. No OTP, PIN, or password is shared.</Text><Button label="✓ Approve these details" disabled={busy||!connected||review.status!=="pending"} onPress={()=>void decide("approve")}/><Button label="Abort & lock request" danger disabled={busy||!connected||review.status!=="pending"} onPress={()=>void decide("abort")}/></>}</View>}{!!error&&<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}{!!token&&<Button label="Leave this family session" secondary onPress={()=>{setToken("");setState(undefined);setConnected(false);void SecureStore.deleteItemAsync("bolsetu-family");}}/>}<Text style={s.footer}>Private pairing. Exact field review. The elder submits manually.</Text></ScrollView>;
}
function Button({label,onPress,disabled=false,danger=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;danger?:boolean;secondary?:boolean}){
  return <TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,danger&&{backgroundColor:"#991b1b"},secondary&&{backgroundColor:"#e9f0e3"},disabled&&{opacity:.4}]}><Text style={[s.buttonText,secondary&&{color:"#132238"}]}>{label}</Text></TouchableOpacity>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"#fffbf5"},content:{padding:22,paddingBottom:36},eyebrow:{fontSize:10,letterSpacing:1.3,fontWeight:"700",color:"#526064",marginVertical:20},title:{fontSize:38,lineHeight:45,letterSpacing:-1,color:"#132238",fontWeight:"600"},intro:{fontSize:18,lineHeight:29,color:"#526064",marginVertical:18},panel:{padding:19,borderRadius:15,backgroundColor:"#fffefa",borderWidth:1,borderColor:"#d5dfd0",marginVertical:10},heading:{fontSize:24,color:"#132238",fontWeight:"600",marginBottom:16},label:{fontSize:17,color:"#132238",marginVertical:10},input:{borderWidth:1,borderColor:"#b7c6b2",borderRadius:8,padding:14,minHeight:56,fontSize:18,color:"#132238"},code:{fontSize:28,letterSpacing:7},button:{backgroundColor:"#132238",padding:16,minHeight:56,borderRadius:9,justifyContent:"center",alignItems:"center",marginTop:13},buttonText:{fontSize:18,color:"#fffbf5",fontWeight:"600",textAlign:"center"},copy:{fontSize:17,lineHeight:27,color:"#526064",marginVertical:12},connection:{fontSize:14,color:"#15543a",marginBottom:18},origin:{backgroundColor:"#edf2e7",borderRadius:7,padding:12,fontSize:15,color:"#132238"},guard:{fontSize:16,color:"#15543a",marginVertical:17},field:{borderBottomWidth:1,borderColor:"#dce3d6",paddingVertical:13},fieldLabel:{fontSize:15,color:"#526064",marginBottom:5},fieldValue:{fontSize:20,color:"#132238",fontWeight:"600",lineHeight:28},status:{fontSize:18,fontWeight:"600",lineHeight:28,color:"#132238",backgroundColor:"#edf2e6",padding:14,marginTop:20,borderRadius:7},error:{fontSize:17,lineHeight:26,color:"#991b1b",marginVertical:12},footer:{fontSize:13,lineHeight:22,color:"#526064",marginTop:22,textAlign:"center"}});
