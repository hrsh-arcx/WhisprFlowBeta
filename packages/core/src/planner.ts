import { isSensitive } from "./guard";
import { messages } from "./i18n";
import type { Assignment, FieldDescriptor, PlanRequest, ProposedPlan } from "./contracts";
const digits: Record<string, string> = {
  zero:"0",oh:"0",shunya:"0",शून्य:"0",जीरो:"0",one:"1",ek:"1",एक:"1",
  two:"2",do:"2",दो:"2",three:"3",teen:"3",तीन:"3",four:"4",char:"4",chaar:"4",चार:"4",
  five:"5",paanch:"5",panch:"5",पांच:"5",पाँच:"5",six:"6",chhe:"6",che:"6",छह:"6",
  seven:"7",saat:"7",सात:"7",eight:"8",aath:"8",आठ:"8",nine:"9",nau:"9",नौ:"9",
  பூஜ்ஜியம்:"0",ஒன்று:"1",இரண்டு:"2",மூன்று:"3",நான்கு:"4",ஐந்து:"5",ஆறு:"6",ஏழு:"7",எட்டு:"8",ஒன்பது:"9"
};
export function normalizeDigits(text: string): string {
  const converted = text.replace(/[०-९]/g, c => String(c.charCodeAt(0) - 0x966))
    .replace(/[௦-௯]/g, c => String(c.charCodeAt(0) - 0xbe6));
  const tokens = converted.toLowerCase().split(/[\s,;:.()-]+/).filter(Boolean)
    .filter(t => !["hai", "hain", "है", "हैं", "is", "number", "नंबर"].includes(t));
  if (!tokens.every(t => /^\d+$/.test(t) || t in digits)) return converted.trim();
  return tokens.map(t => digits[t] ?? t).join("");
}
export function validateValue(field: FieldDescriptor, proposed: string): { value: string; error?: string } {
  let value = proposed.trim();
  if (field.sensitive || isSensitive(field.label) || field.kind === "button" || field.kind === "checkbox" || field.disabled)
    return { value, error: "This control must be handled manually." };
  if (/mobile|phone|(?:consumer|account)\s*(?:number|no)|मोबाइल|उपभोक्ता.*(?:संख्या|नंबर)|எண்/i.test(field.label)) value = normalizeDigits(value);
  if (field.kind === "tel" || /mobile|phone|मोबाइल/i.test(field.label)) {
    value = value.replace(/^\+91[\s-]?/, "").replace(/[\s-]/g, "");
    if (!/^\d{10}$/.test(value)) return { value, error: "Please give a 10-digit mobile number." };
  }
  if (/consumer\s*(?:number|no)|उपभोक्ता.*(?:संख्या|नंबर)/i.test(field.label) && !/^\d{4,20}$/.test(value))
    return { value, error: "Please repeat the consumer number digit by digit." };
  if (field.kind === "select") {
    const aliases: Record<string,string> = { banaras:"varanasi", बनारस:"varanasi", वाराणसी:"varanasi", पटना:"patna", चेन्नई:"chennai", chennai:"chennai", "bill correction":"billing", "billing correction":"billing", "new connection":"connection", "meter issue":"meter" };
    const normalized = value.toLowerCase().replace(/[.!।]+$/, "");
    const target = aliases[normalized] ?? normalized;
    const option = field.options?.find(o => o.value && [o.value.toLowerCase(), o.label.toLowerCase()].includes(target));
    if (!option) return { value, error: "Please choose one of the listed options." };
    value = option.value;
  }
  if (field.maxLength && value.length > field.maxLength) return { value, error: "This detail is too long." };
  if (field.minLength && value.length < field.minLength) return { value, error: "This detail is too short." };
  if (field.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { value, error: "Please check the email address." };
  return { value };
}
const anchors = [
  { semantic: /name|नाम|பெயர்/i, pattern: /(?:mera\s+naam|my\s+name(?:\s+is)?|name\s*(?:is|:)?|मेरा\s+नाम|नाम|என்\s+பெயர்|பெயர்)\s*/giu },
  { semantic: /consumer\s*(?:number|no)|उपभोक्ता.*(?:संख्या|नंबर)/i, pattern: /(?:consumer\s*(?:number|no\.?)?|bill\s*(?:number|no\.?)|upbhokta\s*(?:number)?|उपभोक्ता\s*(?:संख्या|नंबर)?|कंज्यूमर\s*नंबर)\s*(?:is|hai|:)?\s*/giu },
  { semantic: /mobile|phone|मोबाइल/i, pattern: /(?:mobile(?:\s*(?:number|no))?|phone(?:\s*number)?|मोबाइल(?:\s*नंबर)?|फ़ोन|தொலைபேசி)\s*(?:is|hai|:)?\s*/giu },
  { semantic: /address|पता|முகவரி/i, pattern: /(?:mera\s+pata|address|पता|முகவரி)\s*(?:is|hai|:)?\s*/giu },
  { semantic: /district|city|जिला/i, pattern: /(?:district|city|zilla|zila|जिला|शहर|மாவட்டம்)\s*(?:is|hai|:)?\s*/giu },
  { semantic: /request|service\s*type|अनुरोध/i, pattern: /(?:request(?:\s*type)?|service\s*type)\s*(?:is|hai|:)?\s*/giu }
];
export function rulesPlan(input: PlanRequest): ProposedPlan {
  const { transcript, snapshot, language } = input, m = messages(language);
  const base: ProposedPlan = { intent: "unknown", assignments: [], clarification: null, reply: m.unknown };
  if (/bete ko|beta ko|family|परिवार|बेटे को|குடும்ப/i.test(transcript)) return { ...base, intent:"family_help", reply:m.family };
  if (/^(?:stop|cancel|ruko|रुको|रुकिए|நிறுத்து)[.! ]*$/i.test(transcript)) return { ...base, intent:"cancel", reply:m.paused };
  if (/^(?:haan kar do|haan|yes|confirm|हाँ|हां|சரி)[.! ]*$/i.test(transcript)) return { ...base, intent:"confirm_review", reply:m.review };
  if (/kis baare|kya hai|explain|what.*page|बारे|समझा|என்ன/i.test(transcript)) return { ...base, intent:"explain", reply:m.explain };
  const found: { start: number; end: number; field: FieldDescriptor }[] = [];
  for (const anchor of anchors) {
    const field = snapshot.fields.find(f => anchor.semantic.test(f.label) && !f.sensitive && f.kind !== "button");
    if (!field) continue;
    for (const match of transcript.matchAll(anchor.pattern)) found.push({ start: match.index!, end: match.index! + match[0].length, field });
  }
  found.sort((a,b) => a.start - b.start);
  const assignments: Assignment[] = found.map((hit,i) => {
    const value = transcript.slice(hit.end, found[i+1]?.start ?? transcript.length)
      .replace(/^[\s,:]+|[\s,;.।]+$/g,"")
      .replace(/\s+(?:hai|hain|है|हैं)\s*$/i,"")
      .replace(/\s+(?:aur|and|और)\s*$/i,"").trim();
    return { fieldId: hit.field.id, value, sourceText: value };
  }).filter(a => a.value);
  if (!assignments.length && input.focusedField) {
    const field = snapshot.fields.find(f => f.id === input.focusedField && !f.sensitive);
    if (field) assignments.push({ fieldId: field.id, value: transcript, sourceText: transcript });
  }
  return assignments.length ? { ...base, intent:"fill", assignments, reply:m.filled } : base;
}
export function validateAssignments(snapshot: PlanRequest["snapshot"], assignments: Assignment[]) {
  const accepted: Assignment[] = [], repairs: { fieldId:string; heard:string; message:string }[] = [];
  const seen = new Set<string>();
  for (const a of assignments) {
    if (seen.has(a.fieldId)) continue;
    seen.add(a.fieldId);
    const field = snapshot.fields.find(f => f.id === a.fieldId);
    if (!field) continue;
    const result = validateValue(field, a.value);
    if (result.error) repairs.push({ fieldId:a.fieldId, heard:result.value, message:result.error });
    else accepted.push({ ...a, value:result.value });
  }
  return { accepted, repairs };
}
