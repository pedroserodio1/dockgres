import { z } from "zod";

export const dockerContainersQuerySchema = z.object({
  runningOnly: z
    .union([z.literal("true"), z.literal("false")])
    .optional()
    .transform((value) => value === "true"),
  name: z.string().min(1).max(120).optional()
});

export const dockerPostgresQuerySchema = z.object({
  runningOnly: z
    .union([z.literal("true"), z.literal("false")])
    .optional()
    .transform((value) => value === "true")
});

export type DockerContainersQuery = z.infer<typeof dockerContainersQuerySchema>;
export type DockerPostgresQuery = z.infer<typeof dockerPostgresQuerySchema>;
