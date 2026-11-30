import { z } from "zod";
export const LanguageSchema = z.enum(["en", "hi", "hinglish", "bho", "ta"]);
export type Language = z.infer<typeof LanguageSchema>;
export const FieldSchema = z.object({
  id: z.string().regex(/^bs-\d+$/),
  formId: z.string().max(100),
  label: z.string().min(1).max(200),
  kind: z.enum(["text", "tel", "email", "select", "checkbox", "button"]),
  required: z.boolean(),
  disabled: z.boolean(),
  sensitive: z.boolean(),
  value: z.string().max(1000),
  valid: z.boolean(),
  options: z.array(z.object({ value: z.string().max(200), label: z.string().max(200) })).max(100).optional(),
  minLength: z.number().int().min(0).max(1000).optional(),
  maxLength: z.number().int().min(0).max(1000).optional(),
  pattern: z.string().max(200).optional()
});
export type FieldDescriptor = z.infer<typeof FieldSchema>;
export const SnapshotSchema = z.object({
  documentId: z.string().max(100),
  revision: z.number().int().nonnegative(),
  url: z.string().url().max(2000),
  title: z.string().max(300),
  excerpt: z.string().max(8000),
  fields: z.array(FieldSchema).max(60)
}).superRefine((s, ctx) => {
  if (new Set(s.fields.map(f => f.id)).size !== s.fields.length)
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Duplicate field identifiers" });
});
export type PageSnapshot = z.infer<typeof SnapshotSchema>;
export const AssignmentSchema = z.object({
  fieldId: z.string().regex(/^bs-\d+$/),
  value: z.string().min(1).max(1000),
  sourceText: z.string().max(2000).optional()
}).strict();
export type Assignment = z.infer<typeof AssignmentSchema>;
export const ProposedPlanSchema = z.object({
  intent: z.enum(["fill", "explain", "family_help", "confirm_review", "cancel", "unknown"]),
  assignments: z.array(AssignmentSchema).max(30),
  clarification: z.string().max(500).nullable(),
  reply: z.string().max(1000)
}).strict();
export type ProposedPlan = z.infer<typeof ProposedPlanSchema>;
export const PlanRequestSchema = z.object({
  snapshot: SnapshotSchema,
  transcript: z.string().trim().min(1).max(2000),
  language: LanguageSchema,
  focusedField: z.string().regex(/^bs-\d+$/).optional()
});
export type PlanRequest = z.infer<typeof PlanRequestSchema>;
export type GuardVerdict = { level: "blocked" | "caution" | "no-known-signals"; reasons: string[]; codes: string[]; hostname: string };
export type ReviewField = { id: string; label: string; value: string };
export type Review = {
  id: string; snapshotHash: string; origin: string; documentId: string;
  fields: ReviewField[]; guard: GuardVerdict; expiresAt: number;
  status: "pending" | "approved" | "aborted" | "expired" | "invalidated" | "submitted";
  mode: "self" | "family";
};
export type SessionState = {
  id: string; roomCode?: string; pendingJoin?: { id: string; name: string };
  familyConnected: boolean; paired: boolean; review?: Review; locked: boolean;
};
export function canonicalSnapshot(s: PageSnapshot): string {
  return JSON.stringify({ documentId: s.documentId, revision: s.revision, url: s.url,
    fields: s.fields.filter(f => f.kind !== "button").map(f => ({
      id: f.id, formId: f.formId, label: f.label, kind: f.kind, value: f.sensitive ? "" : f.value,
      sensitive: f.sensitive, required: f.required, disabled: f.disabled, valid: f.valid, options: f.options,
      minLength:f.minLength,maxLength:f.maxLength,pattern:f.pattern
    })) });
}
export function shareableFields(s: PageSnapshot): ReviewField[] {
  return s.fields.filter(f => !f.sensitive && f.kind !== "button" && f.value.trim()).map(f => ({ id: f.id, label: f.label, value: f.value }));
}
export function missingFields(s: PageSnapshot): FieldDescriptor[] {
  return s.fields.filter(f => f.required && !f.disabled && f.kind !== "button" && !f.sensitive && (!f.value.trim() || !f.valid));
}
