import { canonicalSnapshot, inspectPage, isSensitive, validateAssignments, type Assignment, type FieldDescriptor, type PageSnapshot } from "@bolsetu/core";

export class DomBridge {
  private elements = new Map<string, HTMLElement>();
  private ids = new WeakMap<Element, string>();
  private counter = 0;
  private revision = 0;
  private previous = "";
  private documentId = typeof crypto.randomUUID==="function" ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
  private allowedKey: string | null = null;
  private allowedUntil = 0;
  private frozen = false;
  private disposed = false;
  private observer: MutationObserver;
  private notifyTimer?: ReturnType<typeof setTimeout>;
  onChange?: () => void;
  onGateBlocked?: () => void;

  constructor(private root: HTMLElement | Document = document, private protect = true) {
    this.observer = new MutationObserver(records => {
      if (records.some(r => r.type === "childList" || ["required","disabled","value","selected","action"].includes(r.attributeName ?? ""))) this.changed();
    });
    this.observer.observe(root, { childList:true, subtree:true, attributes:true, attributeFilter:["required","disabled","value","selected","action"] });
    root.addEventListener("input", this.changed, true);
    root.addEventListener("change", this.changed, true);
    root.addEventListener("submit", this.submitGuard as EventListener, true);
    root.addEventListener("click", this.clickGuard as EventListener, true);
    root.addEventListener("keydown", this.keyGuard as EventListener, true);
    this.scan();
  }
  private changed = () => {
    if (this.disposed) return;
    clearTimeout(this.notifyTimer);
    this.notifyTimer = setTimeout(() => { this.scan(); this.onChange?.(); }, 70);
  };
  private terminal(el: Element | null): boolean {
    if (!el) return false;
    return el.matches('input[type="submit"],input[type="image"],button[type="submit"]') ||
      (el.tagName === "BUTTON" && !el.hasAttribute("type")) ||
      /\b(?:submit|pay|confirm|verify\s*otp|proceed)\b/i.test(el.textContent ?? "");
  }
  private permitted(): boolean {
    if (this.frozen || Date.now() >= this.allowedUntil) return false;
    const s = this.scan();
    return inspectPage(s).level !== "blocked" && this.allowedKey === canonicalSnapshot(s);
  }
  private reject(e: Event) {
    e.preventDefault(); e.stopImmediatePropagation(); this.onGateBlocked?.();
  }
  private manualAuthentication(el:Element|null):boolean {
    if(this.frozen||!el)return false;
    const form=el instanceof HTMLFormElement?el:((el as HTMLInputElement).form??el.closest("form"));
    const formId=form?(form.id||"form-"+Array.from(document.forms).indexOf(form)):"page";
    const s=this.scan();
    return inspectPage(s).level!=="blocked"&&s.fields.some(f=>f.formId===formId&&f.sensitive);
  }
  private submitGuard = (e: Event) => { if (this.protect && !this.manualAuthentication(e.target as Element) && !this.permitted()) this.reject(e); };
  private clickGuard = (e: Event) => {
    const el = (e.target as Element)?.closest("button,input,a");
    if(el?.closest("[data-bolsetu-ui]"))return;
    if (this.frozen || (this.protect && this.terminal(el) && !this.manualAuthentication(el) && !this.permitted())) this.reject(e);
  };
  private keyGuard = (e: KeyboardEvent) => {
    if (this.protect && e.key === "Enter" && (e.target as Element)?.closest("form") && !this.manualAuthentication(e.target as Element) && !this.permitted()) this.reject(e);
  };
  scan(): PageSnapshot {
    const found = Array.from(this.root.querySelectorAll<HTMLElement>('input:not([type="hidden"]),select,textarea,button'));
    const fields: FieldDescriptor[] = [];
    for (const el of found) {
      if (fields.length >= 60) break;
      if (el.closest("[data-bolsetu-ui]") || el.getClientRects().length === 0 || getComputedStyle(el).visibility === "hidden") continue;
      const input = el as HTMLInputElement;
      let id = this.ids.get(el);
      if (!id) { id = "bs-" + ++this.counter; this.ids.set(el,id); }
      el.dataset.bsId = id;
      this.elements.set(id,el);
      const labelEl = input.labels?.[0];
      const labelClone = labelEl?.cloneNode(true) as HTMLElement|undefined;
      labelClone?.querySelectorAll("input,select,textarea,button").forEach(e=>e.remove());
      const labelled = el.getAttribute("aria-labelledby")?.split(/\s+/).map(x => document.getElementById(x)?.textContent ?? "").join(" ");
      const label = (labelled || labelClone?.textContent || el.getAttribute("aria-label") || input.placeholder || el.textContent || input.name || "Field").trim().slice(0,200);
      const sensitive = isSensitive(label,input.type) || input.autocomplete === "one-time-code";
      const kind = el.tagName === "SELECT" ? "select" : el.tagName === "BUTTON" || ["submit","button","image","reset"].includes(input.type) ? "button" : input.type === "checkbox" ? "checkbox" : input.type === "tel" ? "tel" : input.type === "email" ? "email" : "text";
      const value = sensitive || kind === "button" ? "" : kind === "checkbox" ? (input.checked ? "Yes" : "") : input.value ?? "";
      const form = input.form;
      const formId = form ? (form.id || "form-" + Array.from(document.forms).indexOf(form)) : "page";
      fields.push({
        id, formId, label, kind, required:!!input.required, disabled:!!input.disabled, sensitive, value,
        valid: input.validity?.valid ?? true,
        ...(kind === "select" ? { options:Array.from((el as HTMLSelectElement).options).slice(0,100).map(o => ({ value:o.value, label:o.text })) } : {}),
        ...(input.minLength > 0 ? { minLength:input.minLength } : {}),
        ...(input.maxLength > 0 ? { maxLength:Math.min(input.maxLength,1000) } : {}),
        ...(input.pattern ? { pattern:input.pattern } : {})
      });
    }
    const excerptRoot = this.root instanceof Document ? this.root.body : this.root;
    const clone = excerptRoot.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("script,style,[data-bolsetu-ui]").forEach(e => e.remove());
    const s: PageSnapshot = { documentId:this.documentId, revision:0, url:location.href, title:document.title, excerpt:(clone.textContent ?? "").replace(/\s+/g," ").trim().slice(0,8000), fields };
    const key = canonicalSnapshot(s) + Array.from(this.root.querySelectorAll("form")).map(f => f.action).join("|");
    if (this.previous && key !== this.previous) { this.revision++; this.allowedKey = null; }
    this.previous = key;
    s.revision = this.revision;
    return s;
  }
  async fill(snapshot: PageSnapshot, assignments: Assignment[]) {
    const current = this.scan();
    if (this.frozen || inspectPage(current).level === "blocked") throw new Error("Scam Shield has locked this page.");
    if (canonicalSnapshot(current) !== canonicalSnapshot(snapshot)) throw new Error("The page changed. Please scan again.");
    const checked = validateAssignments(current,assignments), applied: string[] = [];
    const formIds = new Set(checked.accepted.map(a=>current.fields.find(f=>f.id===a.fieldId)!.formId));
    if(formIds.size>1)throw new Error("Please work on one form at a time.");
    for (const a of checked.accepted) {
      if (inspectPage(this.scan()).level === "blocked") throw new Error("The page is now blocked.");
      const el = this.elements.get(a.fieldId);
      if (!el?.isConnected) throw new Error("A field moved. Please scan again.");
      const ctor = el.tagName === "SELECT" ? HTMLSelectElement : el.tagName === "TEXTAREA" ? HTMLTextAreaElement : HTMLInputElement;
      Object.getOwnPropertyDescriptor(ctor.prototype,"value")?.set?.call(el,a.value);
      el.dispatchEvent(new Event("input",{bubbles:true}));
      el.dispatchEvent(new Event("change",{bubbles:true}));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if ((el as HTMLInputElement).value !== a.value) throw new Error("The website did not keep this value. Please enter it manually.");
      this.spotlight(a.fieldId,"filled"); applied.push(a.fieldId);
    }
    return { snapshot:this.scan(), applied, repairs:checked.repairs };
  }
  spotlight(id: string, state: "filled" | "repair") {
    const el = this.elements.get(id);
    if (!el) return;
    el.dataset.bsState = state;
    el.scrollIntoView({ behavior:matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block:"center" });
    if(state==="filled"){
      document.querySelectorAll("[data-bs-pill]").forEach(p=>p.remove());
      const pill=document.createElement("div");pill.dataset.bolsetuUi="true";pill.dataset.bsPill="true";pill.textContent="✓ Filled";
      const rect=el.getBoundingClientRect();
      pill.style.cssText="position:fixed;z-index:2147483645;background:#0f766e;color:white;border-radius:20px;padding:6px 12px;font:600 14px system-ui;pointer-events:none;box-shadow:0 3px 12px #13223820";
      pill.style.top=Math.max(5,Math.min(innerHeight-38,rect.top-15))+"px";pill.style.left=Math.max(5,Math.min(innerWidth-85,rect.right-75))+"px";
      document.body.append(pill);setTimeout(()=>pill.remove(),1400);
    }
  }
  allowManualSubmit(snapshot: PageSnapshot, expiresAt=Date.now()+120000) {
    const current = this.scan();
    if (canonicalSnapshot(current) !== canonicalSnapshot(snapshot) || inspectPage(current).level === "blocked") throw new Error("Approval no longer matches the form.");
    this.allowedKey = canonicalSnapshot(current);
    this.allowedUntil = Math.min(expiresAt,Date.now()+120000);
  }
  lock() { this.allowedKey = null; }
  freeze() {
    this.frozen = true; this.allowedKey = null;
    this.root.querySelectorAll<HTMLInputElement>("input,select,textarea,button").forEach(el => {
      if (!el.closest("[data-bolsetu-ui]")) el.disabled = true;
    });
  }
  simplify(enabled: boolean) {
    const parent = this.root instanceof Document ? this.root.body : this.root;
    parent.classList.toggle("bs-simplified",enabled);
  }
  dispose() {
    this.disposed = true; this.observer.disconnect(); clearTimeout(this.notifyTimer);
    this.root.removeEventListener("input",this.changed,true);
    this.root.removeEventListener("change",this.changed,true);
    this.root.removeEventListener("submit",this.submitGuard,true);
    this.root.removeEventListener("click",this.clickGuard,true);
    this.root.removeEventListener("keydown",this.keyGuard as EventListener,true);
  }
}

export function installBridgeStyles() {
  if (document.getElementById("bolsetu-bridge-style")) return;
  const style = document.createElement("style"); style.id = "bolsetu-bridge-style";
  style.textContent = `[data-bs-state="filled"]{outline:3px solid #0f766e!important;outline-offset:3px!important;box-shadow:0 0 0 7px #0f766e20!important}[data-bs-state="repair"]{outline:3px solid #b45309!important;outline-offset:3px!important}.bs-simplified aside,.bs-simplified [data-clutter]{opacity:.13;pointer-events:none}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}`;
  document.head.append(style);
}
