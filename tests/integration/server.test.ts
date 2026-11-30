import { afterAll,beforeAll,describe,it,expect } from "vitest";
import { createApp } from "../../apps/server/src/app";
import { fixture } from "../fixtures/snapshot";
let service:Awaited<ReturnType<typeof createApp>>;
beforeAll(async()=>{process.env.PLANNER_PROVIDER="rules";service=await createApp();await service.app.ready();});
afterAll(async()=>{await service.app.close();});
async function request(path:string,token?:string,payload?:unknown){
  return await service.app.inject({method:payload===undefined?"GET":"POST",url:"/api"+path,headers:{"content-type":"application/json",...(token?{authorization:"Bearer "+token}:{})},...(payload===undefined?{}:{payload:JSON.stringify(payload)})});
}
async function elder(){return (await request("/sessions",undefined,{})).json();}
describe("keyless startup and authority",()=>{
  it("starts and advertises a useful keyless mode",async()=>{
    expect((await request("/health")).json().ok).toBe(true);expect((await request("/capabilities")).json().requiresKeys).toBe(false);
  });
  it("requires bearer credentials for personal session operations",async()=>expect((await request("/state")).statusCode).toBe(401));
  it("rejects malformed plans and secret transcripts",async()=>{
    const {token}=await elder();expect((await request("/plan",token,{})).statusCode).toBe(400);
    expect((await request("/plan",token,{snapshot:fixture(),transcript:"My OTP is 123456",language:"en"})).statusCode).toBe(422);
  });
  it("blocks scam pages before planning",async()=>{
    const {token}=await elder(),snapshot=fixture();snapshot.excerpt="Electricity disconnected tonight. Enter OTP immediately.";
    expect((await request("/plan",token,{snapshot,transcript:"name Ram",language:"en"})).statusCode).toBe(423);
  });
  it("keeps an unlabeled secret on an HTTPS login page away from the planner",async()=>{
    const {token}=await elder(),snapshot=fixture();snapshot.url="https://accounts.example.com/login";
    snapshot.fields.push({...snapshot.fields[0],id:"bs-6",label:"One-time password",sensitive:true,value:""});
    expect((await request("/plan",token,{snapshot,transcript:"123456",language:"en",focusedField:"bs-6"})).statusCode).toBe(422);
  });
  it("requires exact reviewed content and a manual final request",async()=>{
    const {token}=await elder(),snapshot=fixture(true);
    const review=(await request("/reviews",token,{snapshot,mode:"self"})).json();
    expect((await request("/demo/utility/submit",token,{snapshot,reviewId:review.id})).statusCode).toBe(409);
    expect((await request("/reviews/decision",token,{reviewId:review.id,snapshotHash:review.snapshotHash,decision:"approve"})).statusCode).toBe(200);
    const changed=fixture(true);changed.fields[0].value="Other person";
    expect((await request("/demo/utility/submit",token,{snapshot:changed,reviewId:review.id})).statusCode).toBe(409);
    const result=await request("/demo/utility/submit",token,{snapshot,reviewId:review.id});expect(result.json().simulated).toBe(true);
    expect((await request("/demo/utility/submit",token,{snapshot,reviewId:review.id})).statusCode).toBe(409);
  });
  it("reveals no details to a pending participant and requires elder acceptance",async()=>{
    const {token}=await elder(),room=(await request("/family/rooms",token,{})).json();
    const join=(await request("/family/join",undefined,{code:room.code,name:"Family"})).json();
    expect((await request("/state",join.token)).json()).toEqual({pending:true});
    const state=(await request("/state",token)).json();
    await request("/family/accept",token,{joinId:state.pendingJoin.id,accept:true});
    expect((await request("/state",join.token)).json().paired).toBe(true);
    expect((await request("/family/rooms",join.token,{})).statusCode).toBe(403);
  });
  it("an abort locks the session against further planning",async()=>{
    const {token}=await elder(),snapshot=fixture(true);
    const r=(await request("/reviews",token,{snapshot,mode:"self"})).json();
    await request("/reviews/decision",token,{reviewId:r.id,snapshotHash:r.snapshotHash,decision:"abort"});
    expect((await request("/plan",token,{snapshot,transcript:"name Ram",language:"en"})).statusCode).toBe(423);
  });
  it("does not let another elder approve a review",async()=>{
    const first=await elder(),other=await elder();
    const r=(await request("/reviews",first.token,{snapshot:fixture(true),mode:"self"})).json();
    expect((await request("/reviews/decision",other.token,{reviewId:r.id,snapshotHash:r.snapshotHash,decision:"approve"})).statusCode).toBe(409);
  });
});
