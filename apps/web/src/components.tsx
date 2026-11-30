import { useEffect, useRef, useState, type ReactNode } from "react";
import { AudioLines, ArrowUpRight, Check, ShieldCheck, X, LockKeyhole } from "lucide-react";
import { languages, type Language, type Review } from "@bolsetu/core";
import { clearVault, readVault, saveVault, type VaultData } from "./vault";
export function Brand(){return <a className="brand" href="/" aria-label="BolSetu home"><span className="brand-icon"><AudioLines size={25}/></span><span>Bol<span className="brand-setu">Setu</span><small>बोलिए. हम साथ हैं.</small></span></a>;}
export function Header({language,setLanguage,onVault}:{language:Language;setLanguage:(l:Language)=>void;onVault:()=>void}){
  return <><div className="top-ribbon"><span className="tiny-dot"/> YOUR VOICE. YOUR INDEPENDENCE. <span className="ribbon-right">Built with care, for everyday India.</span></div><header className="header"><Brand/><nav aria-label="Main navigation"><a className={location.pathname==="/"?"nav-active":""} href="/">Home</a><button onClick={onVault}>My details <LockKeyhole size={14}/></button><a href="/family">Family co-pilot <ArrowUpRight size={14}/></a></nav><label className="language-label"><span aria-hidden="true">अ / A</span><select aria-label="Language" value={language} onChange={e=>setLanguage(e.target.value as Language)}>{languages.map(l=><option key={l.id} value={l.id}>{l.label}</option>)}</select></label></header></>;
}
export function Footer(){return <footer className="footer"><span><ShieldCheck size={16}/> A little technology. A little more independence.</span><span>Made for the way India speaks <span className="india-dot">●</span></span></footer>;}
export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
  const close=useRef(onClose);close.current=onClose;
  useEffect(()=>{
    const before=document.activeElement as HTMLElement|null;
    const handler=(e:KeyboardEvent)=>{
      if(e.key==="Escape")close.current();
      if(e.key==="Tab"){
        const list=Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"] button,[role="dialog"] input,[role="dialog"] select,[role="dialog"] a')).filter(x=>!x.hasAttribute("disabled"));
        if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1)?.focus();}
        else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0]?.focus();}
      }
    };
    document.addEventListener("keydown",handler);setTimeout(()=>document.querySelector<HTMLElement>('[role="dialog"] button')?.focus(),0);
    return()=>{document.removeEventListener("keydown",handler);before?.focus();};
  },[]);
  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section role="dialog" aria-modal="true" aria-label={title} className="modal"><div className="modal-title"><h2>{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X/></button></div>{children}</section></div>;
}
export function ReviewTable({review}:{review:Review}){
  return <div className="review-table-wrap"><table className="review-table"><thead><tr><th scope="col">Detail</th><th scope="col">You told us</th></tr></thead><tbody>{review.fields.map(f=><tr key={f.id}><th scope="row">{f.label}</th><td>{f.value}</td></tr>)}</tbody></table></div>;
}
export function VaultModal({onClose,onReuse,initial}:{onClose:()=>void;onReuse?:(v:VaultData)=>void;initial?:VaultData}){
  const [data,setData]=useState<VaultData>(initial??{name:"",consumer:"",mobile:"",address:""});
  const [passphrase,setPassphrase]=useState(""),[notice,setNotice]=useState(""),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false);
  async function action(kind:"save"|"unlock"|"clear"){
    setBusy(true);setNotice("");
    try{
      if(kind==="save"){if(!consent)throw new Error("Please confirm that these details may be saved on this browser.");await saveVault(data,passphrase);setNotice("Encrypted details saved on this browser.");}
      if(kind==="unlock"){const unlocked=await readVault(passphrase);setData(unlocked);setNotice("Unlocked. Check the details before reusing them.");}
      if(kind==="clear"){await clearVault();setData({name:"",consumer:"",mobile:"",address:""});setNotice("Saved details removed from this browser.");}
    }catch(e){setNotice((e as Error).message);}finally{setBusy(false);}
  }
  return <Modal title="Your details, kept close." onClose={onClose}><p className="muted">Encrypted on this browser with your passphrase. Never save an OTP, PIN, or password here.</p><div className="vault-fields">{(["name","consumer","mobile","address"] as const).map(k=><label key={k}>{({name:"Full name",consumer:"Consumer number",mobile:"Mobile number",address:"Address"})[k]}<input value={data[k]} onChange={e=>setData({...data,[k]:e.target.value})} autoComplete="off" maxLength={k==="address"?200:80}/></label>)}</div><label className="block-label">Vault passphrase<input type="password" autoComplete="new-password" value={passphrase} onChange={e=>setPassphrase(e.target.value)} placeholder="At least 8 characters"/></label><label className="checkbox-line"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> Save these details only on this browser.</label><p role="status" className="notice">{notice}</p><div className="button-row"><button className="primary" disabled={busy} onClick={()=>void action("save")}><LockKeyhole size={17}/> Save securely</button><button className="secondary" disabled={busy} onClick={()=>void action("unlock")}>Unlock saved details</button></div>{onReuse&&<button className="secondary full" disabled={busy||!data.name} onClick={()=>{onReuse(data);onClose();}}><Check size={17}/> Use these details on this form</button>}<button className="text-button danger-text" disabled={busy} onClick={()=>void action("clear")}>Delete saved details</button></Modal>;
}
