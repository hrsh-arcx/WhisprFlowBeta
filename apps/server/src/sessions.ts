import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { canonicalSnapshot, inspectPage, missingFields, shareableFields, type PageSnapshot, type Review, type SessionState } from "@bolsetu/core";
export class HttpError extends Error { constructor(public statusCode:number, message:string) { super(message); } }
type Session = {
  id:string; elderToken:string; familyToken?:string; pendingToken?:string; pendingJoin?:{id:string;name:string};
  roomCode?:string; roomExpires?:number; expires:number; paired:boolean; familySockets:Set<string>;
  review?:Review; reviewSnapshot?:PageSnapshot; locked:boolean;
};
export type Identity = { role:"elder"|"family"|"pending"; session:Session };
export class Sessions {
  private sessions = new Map<string,Session>();
  private tokens = new Map<string,{sessionId:string;role:Identity["role"]}>();
  private rooms = new Map<string,string>();
  onChange:(sessionId:string)=>void = () => {};
  create() {
    this.prune();
    if (this.sessions.size >= 1000) throw new HttpError(503,"Too many active sessions. Please try later.");
    const id = randomUUID(), token = randomBytes(32).toString("hex");
    const session:Session = { id,elderToken:token,expires:Date.now()+30*60_000,paired:false,familySockets:new Set(),locked:false };
    this.sessions.set(id,session); this.tokens.set(token,{sessionId:id,role:"elder"});
    return { token,state:this.state(session) };
  }
  auth(token:string|undefined): Identity {
    const entry = token ? this.tokens.get(token) : undefined, session = entry ? this.sessions.get(entry.sessionId) : undefined;
    if (!entry || !session || session.expires < Date.now()) throw new HttpError(401,"Session expired. Start a new session.");
    return {role:entry.role,session};
  }
  state(s:Session): SessionState {
    if (s.review && ["pending","approved"].includes(s.review.status) && s.review.expiresAt < Date.now()) s.review.status = "expired";
    return { id:s.id, roomCode:s.roomExpires && s.roomExpires > Date.now() ? s.roomCode : undefined,
      pendingJoin:s.pendingJoin, familyConnected:s.familySockets.size > 0, paired:s.paired, review:s.review, locked:s.locked };
  }
  publicState(identity:Identity) {
    if (identity.role === "pending") return { pending:true };
    const state = this.state(identity.session);
    if (identity.role === "family") return { ...state,roomCode:undefined,pendingJoin:undefined };
    return state;
  }
  room(identity:Identity) {
    this.require(identity,"elder"); const s = identity.session;
    if (s.roomCode) this.rooms.delete(s.roomCode);
    let code:string;
    do { code = String(randomInt(1000,10000)); } while (this.rooms.has(code));
    s.roomCode = code; s.roomExpires = Date.now()+300_000; this.rooms.set(code,s.id);
    this.onChange(s.id); return {code,expiresAt:s.roomExpires};
  }
  join(code:string,name:string) {
    const id = this.rooms.get(code), s = id ? this.sessions.get(id) : undefined;
    if (!s || !s.roomExpires || s.roomExpires < Date.now() || s.paired || s.pendingJoin) throw new HttpError(404,"Room unavailable. Check the code or ask for a new one.");
    const token = randomBytes(32).toString("hex"), joinId = randomUUID();
    s.pendingToken = token; s.pendingJoin = {id:joinId,name};
    this.tokens.set(token,{sessionId:s.id,role:"pending"}); this.onChange(s.id);
    return {token,pending:true};
  }
  accept(identity:Identity,joinId:string,accept:boolean) {
    this.require(identity,"elder"); const s = identity.session;
    if (s.pendingJoin?.id !== joinId || !s.pendingToken) throw new HttpError(409,"Pairing request changed.");
    if (accept) {
      s.familyToken = s.pendingToken; s.paired = true;
      this.tokens.set(s.familyToken,{sessionId:s.id,role:"family"});
      if (s.roomCode) this.rooms.delete(s.roomCode);
      s.roomCode = undefined;
    } else this.tokens.delete(s.pendingToken);
    s.pendingJoin = undefined; s.pendingToken = undefined; this.onChange(s.id);
  }
  createReview(identity:Identity,snapshot:PageSnapshot,mode:"self"|"family") {
    this.require(identity,"elder"); const s = identity.session;
    if (s.locked) throw new HttpError(423,"The session is locked. Start a new session.");
    const guard = inspectPage(snapshot);
    if (guard.level === "blocked") throw new HttpError(423,"Scam Shield blocked this page.");
    if (snapshot.fields.some(f=>f.sensitive)) throw new HttpError(422,"Authentication and secret fields must be handled manually.");
    if (missingFields(snapshot).length) throw new HttpError(422,"Complete and validate all required fields first.");
    const formIds = new Set(snapshot.fields.filter(f=>f.kind!=="button").map(f=>f.formId));
    if (formIds.size > 1) throw new HttpError(422,"Choose one form at a time.");
    if (mode === "family" && (!s.paired || !s.familySockets.size)) throw new HttpError(409,"Pair a family member and keep their review page open.");
    const review:Review = { id:randomUUID(), snapshotHash:this.hash(snapshot), origin:new URL(snapshot.url).origin, documentId:snapshot.documentId,
      fields:shareableFields(snapshot),guard,expiresAt:Date.now()+120_000,status:"pending",mode };
    if (!review.fields.length) throw new HttpError(422,"There are no details to review.");
    s.review = review; s.reviewSnapshot = snapshot; this.onChange(s.id); return review;
  }
  decide(identity:Identity,reviewId:string,decision:"approve"|"abort",snapshotHash:string) {
    if (identity.role === "pending") throw new HttpError(403,"Pairing has not been accepted.");
    const s = identity.session, r = this.state(s).review;
    if (!r || r.id !== reviewId || r.snapshotHash !== snapshotHash) throw new HttpError(409,"This review is no longer current.");
    const expected = r.mode === "family" ? "family" : "elder";
    if (decision === "approve" && identity.role !== expected) throw new HttpError(403,"Only the requested reviewer may approve.");
    if (r.status !== "pending") {
      if ((r.status === "approved" && decision === "approve") || (r.status === "aborted" && decision === "abort")) return r;
      throw new HttpError(409,"This review has expired or already changed.");
    }
    r.status = decision === "approve" ? "approved" : "aborted"; s.locked = decision === "abort"; this.onChange(s.id); return r;
  }
  invalidate(identity:Identity) {
    this.require(identity,"elder"); const s = identity.session;
    if (s.review && !["submitted","aborted"].includes(s.review.status)) s.review.status = "invalidated";
    s.reviewSnapshot = undefined; this.onChange(s.id);
  }
  submit(identity:Identity,snapshot:PageSnapshot,reviewId:string) {
    this.require(identity,"elder"); const s = identity.session, r = s.review;
    if (!r || s.locked || r.id !== reviewId || r.status !== "approved" || r.expiresAt < Date.now() || this.hash(snapshot) !== r.snapshotHash)
      throw new HttpError(409,"The form needs a fresh approval.");
    if (r.mode === "family" && !s.familySockets.size) throw new HttpError(409,"Family disconnected. Reconnect before completing.");
    if (!["/demo/utility","/portal/utility"].includes(new URL(snapshot.url).pathname)) throw new HttpError(403,"Only the owned demonstration portal can issue a simulated receipt.");
    r.status = "submitted"; this.onChange(s.id);
    return { reference:"BS-" + randomBytes(4).toString("hex").toUpperCase(), simulated:true, createdAt:new Date().toISOString() };
  }
  hash(snapshot:PageSnapshot) { return createHash("sha256").update(canonicalSnapshot(snapshot)).digest("hex"); }
  require(identity:Identity,role:Identity["role"]) { if (identity.role !== role) throw new HttpError(403,"This role cannot perform that action."); }
  connection(identity:Identity,socketId:string,connected:boolean) {
    if (identity.role !== "family") return;
    const s = identity.session;
    if (connected) s.familySockets.add(socketId); else s.familySockets.delete(socketId);
    this.onChange(s.id);
  }
  end(identity:Identity) {
    this.require(identity,"elder"); const s=identity.session;
    s.locked=true; s.review=undefined; this.onChange(s.id);
    this.remove(s);
  }
  private remove(s:Session) {
    [s.elderToken,s.familyToken,s.pendingToken].forEach(t=>{if(t)this.tokens.delete(t);});
    if(s.roomCode)this.rooms.delete(s.roomCode); this.sessions.delete(s.id);
  }
  prune() {
    for(const s of this.sessions.values()) {
      if(s.review && ["pending","approved"].includes(s.review.status) && s.review.expiresAt<Date.now()){
        s.review.status="expired";this.onChange(s.id);
      }
      if(s.expires < Date.now()) { s.locked=true; s.review=undefined; this.onChange(s.id); this.remove(s); }
      else if(s.roomExpires && s.roomExpires < Date.now()) {
        if(s.roomCode)this.rooms.delete(s.roomCode); s.roomCode=undefined;
        if(s.pendingToken)this.tokens.delete(s.pendingToken); s.pendingToken=undefined; s.pendingJoin=undefined;
      }
    }
  }
}
