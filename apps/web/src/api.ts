import { io } from "socket.io-client";
import { useEffect, useState } from "react";
import type { SessionState } from "@bolsetu/core";
export async function api<T = any>(path:string,token?:string,body?:unknown):Promise<T> {
  const response=await fetch("/api"+path,{
    method:body === undefined ? "GET" : "POST",
    headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})
  });
  const data=await response.json();
  if(!response.ok)throw new Error(data.message || "Could not connect. Please try again.");
  return data;
}
export function useLiveSession(token:string|undefined,enabled=true) {
  const [state,setState]=useState<SessionState>();
  const [connected,setConnected]=useState(false);
  useEffect(()=>{
    if(!token || !enabled)return;
    let active=true;
    const socket=io({auth:{token},reconnectionDelay:1000});
    socket.on("connect",()=>{setConnected(true);void sync();});
    socket.on("disconnect",()=>setConnected(false));
    socket.on("connect_error",()=>setConnected(false));
    socket.on("session:state",(data:SessionState)=>{if(active)setState(data);});
    const sync=async()=>{try{const s=await api<SessionState>("/state",token);if(active)setState(s);}catch{if(active)setConnected(false);}};
    const timer=setInterval(()=>{void sync();},3000);
    return()=>{active=false;clearInterval(timer);socket.disconnect();};
  },[token,enabled]);
  return {state,connected,setState};
}
