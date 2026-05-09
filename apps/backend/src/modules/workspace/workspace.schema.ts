import { z } from "zod";

const uuid = z.string().uuid();

export const createTabSchema = z.object({
  title: z.string().min(1).max(256),
  sqlText: z.string().max(2_000_000).optional(),
  connectionId: z.union([uuid, z.null()]).optional(),
  cursorJson: z.string().max(64_000).nullable().optional(),
  lastResultJson: z.string().max(4_000_000).nullable().optional(),
  sortIndex: z.number().int().min(0).optional()
});

export const patchTabSchema = z
  .object({
    title: z.string().min(1).max(256).optional(),
    sqlText: z.string().max(2_000_000).optional(),
    connectionId: z.union([uuid, z.null()]).optional(),
    cursorJson: z.string().max(64_000).nullable().optional(),
    lastResultJson: z.string().max(4_000_000).nullable().optional(),
    sortIndex: z.number().int().min(0).optional()
  })
  .refine(
    (v) =>
      v.title !== undefined ||
      v.sqlText !== undefined ||
      v.connectionId !== undefined ||
      v.cursorJson !== undefined ||
      v.lastResultJson !== undefined ||
      v.sortIndex !== undefined,
    { message: "Ao menos um campo deve ser atualizado." }
  );

export const reorderTabsSchema = z.object({
  orderedIds: z.array(uuid).min(1)
});

export const listHistoryQuerySchema = z.object({
  q: z.string().max(2000).optional(),
  connectionId: z.union([uuid, z.literal("")]).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional()
});

export const createFavoriteSchema = z.object({
  name: z.string().min(1).max(256),
  sqlText: z.string().min(1).max(2_000_000),
  connectionId: z.union([uuid, z.null()]).optional(),
  sourceHistoryId: uuid.nullable().optional()
});

export const patchFavoriteSchema = z
  .object({
    name: z.string().min(1).max(256).optional(),
    sqlText: z.string().min(1).max(2_000_000).optional(),
    connectionId: z.union([uuid, z.null()]).optional()
  })
  .refine(
    (v) => v.name !== undefined || v.sqlText !== undefined || v.connectionId !== undefined,
    { message: "Ao menos um campo deve ser atualizado." }
  );

export const createSnippetSchema = z.object({
  title: z.string().min(1).max(256),
  body: z.string().min(1).max(500_000),
  tags: z.array(z.string().min(1).max(64)).max(50).optional()
});

export const patchSnippetSchema = z
  .object({
    title: z.string().min(1).max(256).optional(),
    body: z.string().min(1).max(500_000).optional(),
    tags: z.array(z.string().min(1).max(64)).max(50).optional()
  })
  .refine(
    (v) => v.title !== undefined || v.body !== undefined || v.tags !== undefined,
    { message: "Ao menos um campo deve ser atualizado." }
  );
