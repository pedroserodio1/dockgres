import { z } from "zod";

const identifierSchema = z.string().min(1).max(128);

export const createConnectionSchema = z.object({
  name: identifierSchema,
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  user: z.string().min(1),
  password: z.string(),
  database: z.string().min(1)
});

export const patchConnectionSchema = z
  .object({
    name: identifierSchema.optional(),
    host: z.string().min(1).optional(),
    port: z.number().int().min(1).max(65535).optional(),
    user: z.string().min(1).optional(),
    password: z.string().optional(),
    database: z.string().min(1).optional()
  })
  .refine(
    (v) =>
      v.name !== undefined ||
      v.host !== undefined ||
      v.port !== undefined ||
      v.user !== undefined ||
      v.password !== undefined ||
      v.database !== undefined,
    { message: "Ao menos um campo deve ser atualizado." }
  );

export const inlineConnectionFields = {
  host: z.string().min(1),
  port: z.number().int().min(1).max(65535),
  user: z.string().min(1),
  password: z.string(),
  database: z.string().min(1)
};

const inlineConnectionSchema = z.object(inlineConnectionFields);

export const testConnectionSchema = z.union([
  z.object({ connectionId: z.string().uuid() }),
  inlineConnectionSchema
]);

export const updateSettingsSchema = z.object({
  theme: z.enum(["dark", "light"]),
  editorFontSize: z.number().int().min(10).max(24),
  editorWordWrap: z.enum(["on", "off"]),
  sqlTimeoutMs: z.number().int().min(1000).max(120000),
  defaultRowLimit: z.number().int().min(10).max(5000),
  sidebarWidth: z.number().int().min(180).max(600),
  resultsHeight: z.number().int().min(120).max(700),
  layoutMode: z.enum(["legacy", "v2"]),
  shortcuts: z.object({
    execute: z.string().min(1),
    validate: z.string().min(1)
  })
});

export const workspacePrefsSchema = z.object({
  activeConnectionId: z.union([z.string().uuid(), z.null()]),
  activeTabId: z.union([z.string().uuid(), z.null()])
});
