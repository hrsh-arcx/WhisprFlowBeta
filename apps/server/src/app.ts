import Fastify, { type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import fastifyStatic from "@fastify/static";
import { Server } from "socket.io";
import { existsSync, createReadStream, statSync } from "node:fs";
import { resolve } from "node:path";
import { z, ZodError } from "zod";
import { inspectPage, isSensitive, PlanRequestSchema, SnapshotSchema, validateAssignments, LanguageSchema, localeFor } from "@bolsetu/core";
import { HttpError, Sessions, type Identity } from "./sessions";
import { makePlan } from "./planner";

export async function createApp(staticRoot?:string) {
  const app = Fastify({logger:false,bodyLimit:4*1024*1024});
  const sessions = new Sessions();
  const allowedExtra = new Set((process.env.ALLOWED_ORIGINS ?? "").split(",").filter(Boolean));
  const allowed = (origin:string|undefined) => {
    if (!origin) return true; // Native apps and CLI clients still need role-bound bearer credentials.
    try {
      const u = new URL(origin);
      return ["localhost","127.0.0.1","[::1]"].includes(u.hostname) || u.protocol==="chrome-extension:" || allowedExtra.has(origin);
    } catch { return false; }
  };
  await app.register(cors,{origin:(origin,cb)=>cb(null,allowed(origin)),methods:["GET","POST"],allowedHeaders:["Content-Type","Authorization"]});
  await app.register(rateLimit,{max:300,timeWindow:"1 minute"});
  app.addHook("onRequest",async(req,reply)=>{
    if (req.method === "POST" && !allowed(req.headers.origin)) return reply.code(403).send({message:"This origin is not connected to BolSetu."});
  });
  app.addHook("onSend",async(_req,reply,payload)=>{
    reply.header("X-Content-Type-Options","nosniff").header("Referrer-Policy","no-referrer");
    if (_req.url.startsWith("/api")) reply.header("Cache-Control","no-store");
    return payload;
  });
  app.setErrorHandler((error:Error & {statusCode?:number},_req,reply)=>{
    const status = error instanceof ZodError ? 400 : Number(error.statusCode)||500;
    reply.code(status).send({message:status>=500 ? "Service temporarily unavailable. Please try again." : error instanceof ZodError ? "Invalid request. Check the supplied fields." : error.message});
  });
  const auth = (req:FastifyRequest):Identity => sessions.auth(req.headers.authorization?.replace(/^Bearer /,""));
  const io = new Server(app.server,{cors:{origin:(origin,cb)=>cb(null,allowed(origin))},maxHttpBufferSize:64*1024});
  io.use((socket,next)=>{
    try { const identity=sessions.auth(socket.handshake.auth.token); if(identity.role==="pending")throw new Error(); socket.data.identity=identity; next(); }
    catch { next(new Error("Pairing or session expired.")); }
  });
  sessions.onChange = id => {
    const sockets=io.sockets.sockets;
    for(const socket of sockets.values()) {
      const identity=socket.data.identity as Identity;
      if(identity.session.id===id) socket.emit("session:state",sessions.publicState(identity));
    }
  };
  io.on("connection",socket=>{
    const identity=socket.data.identity as Identity;
    sessions.connection(identity,socket.id,true);
    socket.emit("session:state",sessions.publicState(identity));
    socket.on("session:sync",(_payload,ack)=>{
      try { const current=sessions.auth(socket.handshake.auth.token); ack?.({ok:true,state:sessions.publicState(current)}); }
      catch { ack?.({ok:false}); socket.disconnect(true); }
    });
    socket.on("disconnect",()=>sessions.connection(identity,socket.id,false));
  });
  const cleanup=setInterval(()=>sessions.prune(),15_000);cleanup.unref();
  app.addHook("onClose",async()=>{clearInterval(cleanup);io.close();});

  app.get("/api/health",async()=>({ok:true,service:"BolSetu",version:"1.0.0"}));
  const apkPath=resolve("artifacts/BolSetu.apk");
  app.get("/api/install",async()=>({
    chrome:{available:true,url:"/downloads/bolsetu-extension.zip"},
    android:{available:existsSync(apkPath)&&statSync(apkPath).size>0,url:"/downloads/BolSetu.apk"},
    backend:"http://localhost:3000"
  }));
  app.get("/downloads/BolSetu.apk",async(_req,reply)=>{
    if(!existsSync(apkPath))return reply.code(404).send({message:"The Android APK has not been built yet. Run the android-build Docker profile or download the GitHub Actions APK artifact."});
    return reply.header("Content-Disposition",'attachment; filename="BolSetu.apk"').header("Cache-Control","no-store").type("application/vnd.android.package-archive").send(createReadStream(apkPath));
  });
  app.get("/api/capabilities",async()=>({
    planner:process.env.PLANNER_PROVIDER!=="rules" && process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL ? "gemini" : "rules",
    gnani:!!process.env.GNANI_API_KEY,
    languages:["hi","hinglish","en","bho","ta"],bhojpuriSpeech:"Hindi recognition fallback; Bhojpuri captions",
    requiresKeys:false
  }));
  app.post("/api/sessions",{config:{rateLimit:{max:20,timeWindow:"1 minute"}}},async()=>sessions.create());
  app.get("/api/state",async req=>sessions.publicState(auth(req)));
  app.post("/api/end",async req=>{sessions.end(auth(req));return {ok:true};});
  app.post("/api/scan",async req=>{
    const identity=auth(req);sessions.require(identity,"elder");
    return inspectPage(SnapshotSchema.parse(req.body));
  });
  app.post("/api/plan",{config:{rateLimit:{max:30,timeWindow:"1 minute"}}},async req=>{
    const identity=auth(req);sessions.require(identity,"elder");
    if(identity.session.locked)throw new HttpError(423,"This session is locked.");
    const input=PlanRequestSchema.parse(req.body),guard=inspectPage(input.snapshot);
    if(guard.level==="blocked")throw new HttpError(423,"Scam Shield blocked this page.");
    if(input.snapshot.fields.some(f=>f.sensitive))throw new HttpError(422,"Authentication fields must be handled manually. Continue with BolSetu after login or verification.");
    if(isSensitive(input.transcript))throw new HttpError(422,"Do not speak or share authentication secrets. Enter them yourself only on a verified site.");
    input.snapshot.fields=input.snapshot.fields.map(f=>({...f,value:f.sensitive?"":f.value}));
    const proposed=await makePlan(input),checked=validateAssignments(input.snapshot,proposed.assignments);
    return {...proposed,assignments:checked.accepted,repairs:checked.repairs,guard};
  });
  app.post("/api/family/rooms",async req=>sessions.room(auth(req)));
  app.post("/api/family/join",{config:{rateLimit:{max:5,timeWindow:"5 minutes"}}},async req=>{
    const body=z.object({code:z.string().regex(/^\d{4}$/),name:z.string().trim().min(1).max(50)}).parse(req.body);
    return sessions.join(body.code,body.name);
  });
  app.post("/api/family/accept",async req=>{
    const body=z.object({joinId:z.string().uuid(),accept:z.boolean()}).parse(req.body);
    sessions.accept(auth(req),body.joinId,body.accept);return {ok:true};
  });
  app.post("/api/reviews",async req=>{
    const body=z.object({snapshot:SnapshotSchema,mode:z.enum(["self","family"])}).parse(req.body);
    return sessions.createReview(auth(req),body.snapshot,body.mode);
  });
  app.post("/api/reviews/decision",async req=>{
    const body=z.object({reviewId:z.string().uuid(),snapshotHash:z.string().length(64),decision:z.enum(["approve","abort"])}).parse(req.body);
    return sessions.decide(auth(req),body.reviewId,body.decision,body.snapshotHash);
  });
  app.post("/api/reviews/invalidate",async req=>{sessions.invalidate(auth(req));return {ok:true};});
  app.post("/api/demo/utility/submit",async req=>{
    const body=z.object({snapshot:SnapshotSchema,reviewId:z.string().uuid()}).parse(req.body);
    return sessions.submit(auth(req),body.snapshot,body.reviewId);
  });
  app.post("/api/speech/transcribe",{config:{rateLimit:{max:20,timeWindow:"1 minute"}}},async req=>{
    sessions.require(auth(req),"elder");
    if(!process.env.GNANI_API_KEY)throw new HttpError(503,"Gnani key not set. Use browser speech or typed input.");
    const body=z.object({audio:z.string().max(3_000_000),language:LanguageSchema}).parse(req.body);
    const form=new FormData();form.append("audio_file",new Blob([Buffer.from(body.audio,"base64")],{type:"audio/wav"}),"speech.wav");
    form.append("language_code",localeFor(body.language));form.append("model","prisma-v3.0");form.append("format","transliterate");
    const response=await fetch(process.env.GNANI_STT_URL || "https://api.vachana.ai/stt/v3",{method:"POST",headers:{"X-API-Key-ID":process.env.GNANI_API_KEY},body:form,signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new HttpError(502,"Speech provider unavailable. Use browser speech or typed input.");
    const data=await response.json() as {transcript?:string};
    return {text:(data.transcript??"").slice(0,2000),confidence:null};
  });
  app.post("/api/speech/synthesize",async(req,reply)=>{
    sessions.require(auth(req),"elder");
    if(!process.env.GNANI_API_KEY)throw new HttpError(503,"Gnani key not set. Use device speech.");
    const body=z.object({text:z.string().max(1000),language:LanguageSchema}).parse(req.body);
    const response=await fetch(process.env.GNANI_TTS_URL || "https://api.vachana.ai/api/v1/tts/inference",{
      method:"POST",headers:{"X-API-Key-ID":process.env.GNANI_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({text:body.text,model:"timbre-v2.5",voice:process.env.GNANI_VOICE||"Nalini",language:body.language==="hinglish"?"hi-en":localeFor(body.language),speed:.92,audio_config:{container:"wav",encoding:"linear_pcm",sample_rate:16000,num_channels:1,sample_width:2}}),
      signal:AbortSignal.timeout(15000)
    });
    if(!response.ok)throw new HttpError(502,"Voice provider unavailable. Use device speech.");
    const data=Buffer.from(await response.arrayBuffer());
    if(data.length>4_000_000)throw new HttpError(502,"Voice response exceeded the limit.");
    return reply.type("audio/wav").send(data);
  });
  if(staticRoot && existsSync(staticRoot)) {
    await app.register(fastifyStatic,{root:staticRoot,prefix:"/"});
    const downloads=staticRoot.replace(/[\\/]web$/,"/downloads");
    if(existsSync(downloads))await app.register(fastifyStatic,{root:downloads,prefix:"/downloads/",decorateReply:false});
    app.setNotFoundHandler((req,reply)=>{
      if(req.url.startsWith("/api/") || req.url.startsWith("/downloads/"))return reply.code(404).send({message:"Not found"});
      return reply.sendFile("index.html");
    });
  }
  return {app,sessions,io};
}
