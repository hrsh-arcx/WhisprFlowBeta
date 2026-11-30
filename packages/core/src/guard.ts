import { getDomain } from "tldts";
import type { GuardVerdict, PageSnapshot } from "./contracts";
const secretWords = /\b(?:otp|one.time.password|upi\s*pin|password|cvv|card\s*(?:number|pin)|verification\s*code)\b|ओटीपी|पासवर्ड|ஓடிபி|கடவுச்சொல்/i;
export function isSensitive(label: string, type = ""): boolean {
  return type === "password" || secretWords.test(label) || /\b(?:pin|passcode)\b/i.test(label);
}
const urgent = /disconnect(?:ed|ion)?|suspend(?:ed)?|block(?:ed)?|tonight|immediately|within\s+\d+\s+(?:hour|minute)|urgent|बंद हो|तुरंत|आज रात/i;
const knownBrands: Record<string, string[]> = {
  sbi: ["sbi.co.in", "onlinesbi.sbi", "sbi.bank.in"],
  irctc: ["irctc.co.in"], epfo: ["epfindia.gov.in"], ors: ["ors.gov.in"]
};
export function inspectPage(snapshot: Pick<PageSnapshot, "url" | "title" | "excerpt" | "fields">): GuardVerdict {
  const url = new URL(snapshot.url);
  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  const domain = getDomain(hostname) ?? hostname;
  const text = snapshot.title + " " + snapshot.excerpt;
  const secrets = snapshot.fields.some(f => f.sensitive || isSensitive(f.label)) || secretWords.test(text);
  const reasons: string[] = [], codes: string[] = [];
  let blocked = false;
  const add = (code: string, reason: string, hard = true) => { codes.push(code); reasons.push(reason); blocked ||= hard; };
  if (!["https:", "http:"].includes(url.protocol)) add("UNSUPPORTED_SCHEME", "This page uses an unsupported address.");
  if (url.protocol !== "https:" && secrets) add("HTTP_SECRET", "This page asks for a secret without a secure HTTPS connection.");
  if (url.username || url.password) add("URL_USERINFO", "The address contains a misleading sign-in-style prefix.");
  if (hostname.includes("xn--")) add("IDN_REVIEW", "This internationalized address needs a careful check.", false);
  for (const [brand, domains] of Object.entries(knownBrands)) {
    const trusted = domains.includes(domain) || domains.includes(hostname);
    const impersonation = new RegExp("(^|[.-])" + brand + "([.-]|$)").test(hostname);
    if (!trusted && impersonation && (/kyc|update|verify|login|secure/.test(hostname) || domains.some(d=>hostname.includes(d+"."))))
      add("LOOKALIKE_DOMAIN", "This address imitates a familiar service using an unrelated domain.");
  }
  if (urgent.test(text) && secrets) add("URGENCY_SECRET", "Urgent threats are being used to ask for an OTP, PIN, or password.");
  else if (urgent.test(text)) add("PRESSURE_COPY", "This page uses urgent language. Check the details carefully.", false);
  if (secrets && !blocked) add("SECRET_MANUAL_ONLY", "Enter authentication secrets yourself only after checking the actual address.", false);
  return { level: blocked ? "blocked" : reasons.length ? "caution" : "no-known-signals", reasons, codes, hostname };
}
