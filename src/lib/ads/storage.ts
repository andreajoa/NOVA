import { d1Rows, queryD1 } from "@/lib/db";
import { ensureAdEngineSchema, isD1Configured } from "@/lib/ad-engine/schema";
export class Notice extends Error {}
export async function rows(sql: string, ...args: unknown[]) {
  return d1Rows(await queryD1(sql, args));
}
export const tables = [
  "CREATE TABLE IF NOT EXISTS nova_ads (id TEXT PRIMARY KEY,owner TEXT,account TEXT,config TEXT,state TEXT,busy TEXT,updated TEXT,last_action TEXT)",
  "CREATE INDEX IF NOT EXISTS nova_ads_owner ON nova_ads(owner,account)",
  "CREATE TABLE IF NOT EXISTS nova_reports (owner TEXT,account TEXT,data TEXT,checked TEXT,PRIMARY KEY(owner,account))",
  "CREATE TABLE IF NOT EXISTS nova_log (owner TEXT,id TEXT,msg TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP)",
  "CREATE TABLE IF NOT EXISTS nova_sales (source TEXT,event TEXT,id TEXT,amount REAL,currency TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(source,event,id))",
  "CREATE TABLE IF NOT EXISTS nova_channels (owner TEXT,channel TEXT,secret TEXT,PRIMARY KEY(owner,channel))",
];
let init: Promise<unknown> | undefined;
export async function setup() {
  if (!isD1Configured()) throw new Notice("D1 indisponível");
  await ensureAdEngineSchema();
  await (init ??= Promise.all(
    tables.filter((x) => !x.includes("INDEX")).map((x) => rows(x)),
  )
    .then(() => rows(tables[1]))
    .catch((e) => {
      init = undefined;
      throw e;
    }));
}
export async function log(owner: string, id: string, msg: string) {
  await rows(
    "INSERT INTO nova_log(owner,id,msg) VALUES(?,?,?)",
    owner,
    id,
    msg,
  );
}
