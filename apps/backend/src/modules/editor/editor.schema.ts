import { z } from "zod";

const connectionSchema = z
  .object({
    host: z.string().min(1),
    port: z.number().int().min(1).max(65535),
    user: z.string().min(1),
    password: z.string(),
    database: z.string().min(1)
  })
  .partial();

const identifierRegex = /^[A-Za-z_][A-Za-z0-9_]*$/;

const sqlIdentifierSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(identifierRegex, "Use apenas letras, números e underscore, sem iniciar com número.");

export const editorExecuteSchema = z.object({
  sql: z.string().min(1, "SQL é obrigatório."),
  connectionId: z.string().uuid().optional(),
  connection: connectionSchema.optional()
});

export const editorValidateSchema = z.object({
  sql: z.string().min(1, "SQL é obrigatório."),
  connectionId: z.string().uuid().optional(),
  connection: connectionSchema.optional()
});

const sortItemSchema = z.object({
  column: sqlIdentifierSchema,
  direction: z.enum(["asc", "desc"])
});

export const editorExecutePagedSchema = editorExecuteSchema.extend({
  /** Página 1-based */
  page: z.number().int().min(1).max(1_000_000),
  pageSize: z.number().int().min(1).max(500),
  sort: z.array(sortItemSchema).max(16).optional().default([]),
  countMode: z.enum(["exact", "skip"]).default("exact")
});

export const editorExportSchema = editorExecuteSchema.extend({
  format: z.enum(["csv", "json"]),
  columns: z.array(sqlIdentifierSchema).optional()
});

export const editorImportSchema = z.object({
  schema: sqlIdentifierSchema.default("public"),
  table: sqlIdentifierSchema,
  connectionId: z.string().uuid().optional(),
  connection: connectionSchema.optional(),
  rows: z.array(z.record(z.string(), z.unknown())).min(1).max(5000),
  chunkIndex: z.number().int().min(0).optional(),
  chunkTotal: z.number().int().min(1).optional(),
  /** Índice global da primeira linha deste chunk (para mensagens de erro). */
  rowOffsetBase: z.number().int().min(0).optional().default(0)
});

const jsonScalarSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

export const editorCreateTableSchema = z.object({
  schema: sqlIdentifierSchema.default("public"),
  table: sqlIdentifierSchema,
  connectionId: z.string().uuid().optional(),
  columns: z
    .array(
      z.object({
        name: sqlIdentifierSchema,
        type: z.string().min(1).max(64),
        nullable: z.boolean().optional(),
        primaryKey: z.boolean().optional()
      })
    )
    .min(1)
});

export const editorInsertSchema = z.object({
  schema: sqlIdentifierSchema.default("public"),
  table: sqlIdentifierSchema,
  connectionId: z.string().uuid().optional(),
  values: z.record(sqlIdentifierSchema, jsonScalarSchema).refine(
    (value) => Object.keys(value).length > 0,
    "Informe ao menos um campo para insert."
  )
});

export const editorUpdateSchema = z.object({
  schema: sqlIdentifierSchema.default("public"),
  table: sqlIdentifierSchema,
  connectionId: z.string().uuid().optional(),
  where: z.record(sqlIdentifierSchema, jsonScalarSchema).refine(
    (value) => Object.keys(value).length > 0,
    "Informe ao menos um filtro para update."
  ),
  values: z.record(sqlIdentifierSchema, jsonScalarSchema).refine(
    (value) => Object.keys(value).length > 0,
    "Informe ao menos um campo para update."
  )
});

export type EditorExecuteInput = z.infer<typeof editorExecuteSchema>;
export type EditorValidateInput = z.infer<typeof editorValidateSchema>;
export type EditorExecutePagedInput = z.infer<typeof editorExecutePagedSchema>;
export type EditorExportInput = z.infer<typeof editorExportSchema>;
export type EditorImportInput = z.infer<typeof editorImportSchema>;

const connectionQuerySchema = z.object({
  host: z.string().optional(),
  port: z.coerce.number().optional(),
  user: z.string().optional(),
  password: z.string().optional(),
  database: z.string().optional(),
  connectionId: z.string().uuid().optional()
});

export const metadataTreeFullQuerySchema = connectionQuerySchema.extend({
  sections: z.string().optional()
});

export const sqlTemplatesQuerySchema = connectionQuerySchema.extend({
  schema: z.string().min(1).max(128),
  objectName: z.string().min(1).max(128),
  kind: z.enum(["table", "view"]),
  limit: z.coerce.number().int().min(1).max(1_000_000).optional()
});

export type MetadataTreeFullQueryInput = z.infer<typeof metadataTreeFullQuerySchema>;
export type SqlTemplatesQueryInput = z.infer<typeof sqlTemplatesQuerySchema>;
