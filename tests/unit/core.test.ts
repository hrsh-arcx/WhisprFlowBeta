import { describe,it,expect } from "vitest";
import { inspectPage,isSensitive,normalizeDigits,rulesPlan,validateAssignments,validateValue,canonicalSnapshot } from "@bolsetu/core";
import { fixture } from "../fixtures/snapshot";
describe("digit normalization and extraction",()=>{
  it.each([["chaar zero do nau","4029"],["०४०२९","04029"],["௦௪௦௨௯","04029"],["four zero two nine","4029"]])("normalizes %s without losing leading zeros",(a,b)=>expect(normalizeDigits(a)).toBe(b));
  it("does not invent a digit from an unknown token",()=>expect(normalizeDigits("four maybe nine")).toBe("four maybe nine"));
  it("extracts several labeled values from a messy sentence",()=>{
    const plan=rulesPlan({snapshot:fixture(),language:"hinglish",transcript:"Are mera naam Rameshwar Prasad hai, consumer number chaar zero do nau ek ek zero, mobile 9876543210"});
    const checked=validateAssignments(fixture(),plan.assignments);
    expect(checked.accepted.map(a=>a.value)).toEqual(["Rameshwar Prasad","4029110","9876543210"]);
  });
  it("maps Banaras only to an existing option",()=>{
    const field=fixture().fields[3];expect(validateValue(field,"Banaras").value).toBe("varanasi");
    expect(validateValue({...field,options:[]},"Banaras").error).toBeTruthy();
  });
  it("uses missing-field context for an unlabeled reply",()=>expect(rulesPlan({snapshot:fixture(),language:"en",transcript:"9876543210",focusedField:"bs-3"}).assignments[0].fieldId).toBe("bs-3"));
  it("keeps service address and request type distinct",()=>{
    const s=fixture();s.fields.push({...s.fields[0],id:"bs-6",label:"Service address"},{...s.fields[3],id:"bs-7",label:"Request type",options:[{value:"billing",label:"Billing correction"}]});
    const plan=rulesPlan({snapshot:s,transcript:"Address 12 Tulsi Nagar, request billing",language:"en"});
    expect(plan.assignments.map(a=>a.fieldId)).toEqual(["bs-6","bs-7"]);
  });
  it("rejects malformed mobile numbers and unknown field IDs",()=>{
    const result=validateAssignments(fixture(),[{fieldId:"bs-3",value:"98765"},{fieldId:"bs-999",value:"evil"}]);
    expect(result.accepted).toHaveLength(0);expect(result.repairs).toHaveLength(1);
  });
  it("never autofills consent or secrets",()=>{
    const s=fixture();s.fields.push({...s.fields[0],id:"bs-6",label:"OTP",sensitive:true});
    const result=validateAssignments(s,[{fieldId:"bs-5",value:"Yes"},{fieldId:"bs-6",value:"123456"}]);expect(result.accepted).toHaveLength(0);
  });
});
describe("deterministic Scam Guard",()=>{
  it("allows the harmless local utility example",()=>expect(inspectPage(fixture()).level).toBe("no-known-signals"));
  it.each(["http://bank.example/login","https://sbi-kyc-update.in","https://sbi.co.in.attacker.example/verify","https://sbi.co.in@attacker.example"] )("blocks %s",url=>{
    const s=fixture();s.url=url;s.excerpt="Urgent verification: electricity disconnected tonight. Enter OTP now.";expect(inspectPage(s).level).toBe("blocked");
  });
  it("does not declare a secure page safe just because it has HTTPS",()=>{
    const s=fixture();s.url="https://example.com";s.excerpt="OTP";expect(inspectPage(s).level).toBe("caution");
  });
  it("ignores misleading suffixes when matching familiar domains",()=>{
    const s=fixture();s.url="https://sbi-kyc-update.in";expect(inspectPage(s).codes).toContain("LOOKALIKE_DOMAIN");
  });
  it("detects native-language secret labels",()=>{expect(isSensitive("पासवर्ड")).toBe(true);expect(isSensitive("Consumer number")).toBe(false);});
  it("invalidates the canonical content after any field edit",()=>{
    const a=fixture(true),b=fixture(true);b.fields[0].value="Different person";expect(canonicalSnapshot(a)).not.toBe(canonicalSnapshot(b));
  });
});
