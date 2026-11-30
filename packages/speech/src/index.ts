import { localeFor, type Language } from "@bolsetu/core";
type Result = { text:string; confidence:number | null };
type Recognition = {
  lang:string; continuous:boolean; interimResults:boolean; maxAlternatives:number;
  onresult:((event:any)=>void)|null; onerror:((event:any)=>void)|null; onend:(()=>void)|null;
  start():void; stop():void; abort():void;
};
export class BrowserSpeech {
  private recognition?: Recognition;
  private stopped = false;
  private spoken = "";
  private timeout?: ReturnType<typeof setTimeout>;
  private speakingAudio?: HTMLAudioElement;
  private playbackGeneration=0;
  onInterim?: (text:string)=>void;
  onListening?: (listening:boolean)=>void;
  onError?: (message:string)=>void;
  get supported() {
    return typeof window !== "undefined" && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
  }
  async listen(language:Language, result:(r:Result)=>void) {
    this.stopSpeaking();
    if (!this.supported) { this.onError?.("Speech recognition is unavailable here. Use the text box or a sample phrase."); return; }
    this.cancel(); this.stopped = false; this.spoken = "";
    const Constructor = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r:Recognition = new Constructor(); this.recognition = r;
    r.lang = localeFor(language); r.continuous = true; r.interimResults = true; r.maxAlternatives = 2;
    let finalText = "", confidence:number|null = null;
    const finish = () => {
      if (this.stopped) return;
      this.stopped = true; clearTimeout(this.timeout); r.stop(); this.onListening?.(false);
      const text = (finalText || this.spoken).trim();
      if (text) result({text,confidence});
      else this.onError?.("No clear speech was heard. Try again or type your words.");
    };
    r.onresult = e => {
      let interim = "";
      for (let i=e.resultIndex;i<e.results.length;i++) {
        if (e.results[i].isFinal) { finalText += " " + e.results[i][0].transcript; confidence = e.results[i][0].confidence || null; }
        else interim += e.results[i][0].transcript;
      }
      this.spoken = (finalText+" "+interim).trim(); this.onInterim?.(this.spoken);
      clearTimeout(this.timeout); this.timeout = setTimeout(finish,2500);
    };
    r.onerror = e => {
      this.stopped = true; clearTimeout(this.timeout); this.onListening?.(false);
      this.onError?.(e.error === "not-allowed" ? "Microphone permission was denied. You can still type or use a sample phrase." : "Speech service unavailable. Type your words or try a sample phrase.");
    };
    r.onend = () => { if (!this.stopped) finish(); };
    try { r.start(); this.onListening?.(true); this.timeout = setTimeout(finish,30000); }
    catch { this.onError?.("Could not start the microphone. Try typing instead."); this.onListening?.(false); }
  }
  stop() { this.recognition?.stop(); }
  cancel() { this.stopped = true; clearTimeout(this.timeout); this.recognition?.abort(); this.onListening?.(false); }
  async speak(text:string, language:Language, onEnd?:()=>void) {
    this.cancel(); this.stopSpeaking();
    if (!("speechSynthesis" in window)) { onEnd?.(); return; }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = localeFor(language); utterance.rate = 0.92;
    const voice = speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith(utterance.lang.slice(0,2).toLowerCase()));
    if (voice) utterance.voice = voice;
    utterance.onend = () => onEnd?.(); utterance.onerror = () => onEnd?.();
    speechSynthesis.speak(utterance);
  }
  async speakRemote(text:string,language:Language,endpoint:string,token:string,onEnd?:()=>void){
    this.cancel();this.stopSpeaking();const generation=this.playbackGeneration;
    try{
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({text,language}),signal:AbortSignal.timeout(8000)});
      if(!response.ok||!response.headers.get("content-type")?.startsWith("audio/"))throw new Error("Voice unavailable");
      const blob=await response.blob();if(generation!==this.playbackGeneration)return;
      const url=URL.createObjectURL(blob),audio=new Audio(url);this.speakingAudio=audio;
      audio.onended=()=>{URL.revokeObjectURL(url);onEnd?.();};
      audio.onerror=()=>{URL.revokeObjectURL(url);if(generation===this.playbackGeneration)void this.speak(text,language,onEnd);};
      await audio.play();
    }catch{if(generation===this.playbackGeneration)void this.speak(text,language,onEnd);}
  }
  stopSpeaking() { this.playbackGeneration++;if ("speechSynthesis" in window) speechSynthesis.cancel(); this.speakingAudio?.pause(); }
  dispose() { this.cancel(); this.stopSpeaking(); }
}

// Raw recordings are held in memory only. The browser negotiates the actual codec.
export async function recordWithVad(onStop:(blob:Blob)=>void, onLevel?:(n:number)=>void): Promise<()=>void> {
  const stream = await navigator.mediaDevices.getUserMedia({audio:{noiseSuppression:true,echoCancellation:true,autoGainControl:true}});
  const recorder = new MediaRecorder(stream), chunks:Blob[] = [];
  const context = new AudioContext(), analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser); analyser.fftSize = 1024;
  const samples = new Float32Array(analyser.fftSize);
  let heard = false, lastVoice = performance.now(), stopped = false;
  const started = performance.now();
  const stop = () => { if (stopped) return; stopped = true; clearInterval(timer); recorder.stop(); stream.getTracks().forEach(t=>t.stop()); void context.close(); };
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const rms = Math.sqrt(samples.reduce((a,b)=>a+b*b,0)/samples.length); onLevel?.(rms);
    if (rms > .025) { heard = true; lastVoice = performance.now(); }
    if ((heard && performance.now()-lastVoice > 2500) || performance.now()-started > 29000) stop();
  },100);
  recorder.ondataavailable = e => chunks.push(e.data);
  recorder.onstop = () => onStop(new Blob(chunks,{type:recorder.mimeType}));
  recorder.start(); return stop;
}
