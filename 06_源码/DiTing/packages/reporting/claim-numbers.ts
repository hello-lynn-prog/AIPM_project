import type {Database,Row} from '../domain/db.js';

/** Stable within the reviewed claim version; exact positional binding, never fuzzy ID repair. */
export function reportClaimNumbers(db:Database,taskId:string,input:unknown):any{
 const ids=db.rows('SELECT id FROM claims WHERE task_id=? ORDER BY created_at,rowid',taskId).map(c=>c.id);
 const visit=(value:any):any=>{
  if(Array.isArray(value))return value.map(visit);if(!value||typeof value!=='object')return value;
  const result:Row=Object.fromEntries(Object.entries(value).filter(([key])=>key!=='claim_numbers').map(([key,item])=>[key,visit(item)]));
  if(Object.hasOwn(value,'claim_numbers')){if(Object.hasOwn(value,'claim_ids'))throw Error('claim_numbers和claim_ids二选一');if(!Array.isArray(value.claim_numbers)||!value.claim_numbers.length)throw Error('claim_numbers须为非空结论序号数组');const invalid=value.claim_numbers.filter((n:unknown)=>!Number.isInteger(n)||Number(n)<1||Number(n)>ids.length);if(invalid.length)throw Error(`结论序号不存在于本任务当前版本：${[...new Set(invalid.map(String))].join('、')}；当前仅有1–${ids.length}号。只提交patch.claim_numbers：删除不存在的序号，保留经task_context核对的序号；如正文事实只依赖被删除序号，须先核对原文并修正该句。不要猜测替代序号或重写整章`);result.claim_ids=[...new Set(value.claim_numbers.map((n:number)=>ids[n-1]))];}
  return result;
 };return visit(input);
}
