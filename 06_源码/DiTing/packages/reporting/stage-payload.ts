/** Decode only a complete JSON value, or a known stage wrapper missing its final brace. */
function decodeStageValue(stage:string,input:unknown):unknown{
 if(typeof input!=='string')return input;
 try{return JSON.parse(input);}catch{
  const trimmed=input.trim();
  // A model occasionally closes the chapter object but omits the enclosing
  // {"chapter": ...} brace. Repair only that exact structural suffix. The
  // decoded chapter still has to pass the normal schema and reference checks.
  if(!new RegExp(`^\\{\\s*"${stage}"\\s*:\\s*\\{`).test(trimmed))return input;
  try{
   const repaired=JSON.parse(`${trimmed}}`);
   if(repaired&&typeof repaired==='object'&&!Array.isArray(repaired)&&Object.keys(repaired).length===1&&repaired[stage]&&typeof repaired[stage]==='object'&&!Array.isArray(repaired[stage]))return repaired;
  }catch{/* Keep the original input for the schema error. */}
  return input;
 }
}

/** Unwrap redundant same-stage envelopes without guessing fields or changing prose. */
export function stagePayload(stage:string,input:unknown):any{
 let value:any=decodeStageValue(stage,input);
 for(let depth=0;depth<5;depth++){
  if(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===1&&Object.hasOwn(value,stage)){
   const nested=value[stage];
   if(nested&&typeof nested==='object'&&!Array.isArray(nested)){value=nested;continue;}
  }
  if(!value||typeof value!=='object'||Array.isArray(value)||value.stage!==stage||!Object.hasOwn(value,'data'))break;
  const {stage:ignored,data,...overrides}=value;const nested=decodeStageValue(stage,data);
  if(!nested||typeof nested!=='object'||Array.isArray(nested))break;
  const decoded=nested as Record<string,any>;
  if(overrides.id&&decoded.id&&overrides.id!==decoded.id)throw Error('章节封装中的id冲突，不能猜测目标章节');
  value={...decoded,...overrides};
 }return value;
}
