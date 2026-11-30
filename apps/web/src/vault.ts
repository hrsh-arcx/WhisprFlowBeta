export type VaultData={name:string;consumer:string;mobile:string;address:string};
type Sealed={salt:number[];iv:number[];cipher:number[]};
async function database() {
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open("bolsetu-private-vault",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("vault");
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
async function keyFor(passphrase:string,salt:Uint8Array) {
  const material=await crypto.subtle.importKey("raw",new TextEncoder().encode(passphrase),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2",salt:salt as BufferSource,iterations:210000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function stored(mode:"readonly"|"readwrite",action:(store:IDBObjectStore)=>IDBRequest) {
  const db=await database();
  return new Promise<any>((resolve,reject)=>{
    const tx=db.transaction("vault",mode),request=action(tx.objectStore("vault"));
    let result:any;request.onsuccess=()=>{result=request.result;};request.onerror=()=>reject(request.error);
    tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=()=>{db.close();reject(tx.error);};
  });
}
export async function saveVault(data:VaultData,passphrase:string) {
  if(passphrase.length<8)throw new Error("Use a passphrase with at least 8 characters.");
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await keyFor(passphrase,salt);
  const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(JSON.stringify(data)));
  await stored("readwrite",store=>store.put({salt:[...salt],iv:[...iv],cipher:[...new Uint8Array(cipher)]},"profile"));
}
export async function readVault(passphrase:string):Promise<VaultData> {
  const sealed=await stored("readonly",store=>store.get("profile")) as Sealed|undefined;
  if(!sealed)throw new Error("No details saved on this browser yet.");
  try {
    const key=await keyFor(passphrase,new Uint8Array(sealed.salt));
    const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:new Uint8Array(sealed.iv)},key,new Uint8Array(sealed.cipher));
    return JSON.parse(new TextDecoder().decode(plain));
  }catch{throw new Error("That passphrase did not unlock your details.");}
}
export async function clearVault(){await stored("readwrite",store=>store.delete("profile"));}
