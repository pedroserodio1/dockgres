import { Parser } from "node-sql-parser";

const parser = new Parser();

export type LocalSqlValidation = { valid: true } | { valid: false; message: string };

export function validateSqlLocally(sql: string): LocalSqlValidation {
  try {
    parser.astify(sql, { database: "postgresql" });
    return { valid: true };
  } catch (error) {
    return {
      valid: false,
      message: error instanceof Error ? error.message : "erro de parser"
    };
  }
}
