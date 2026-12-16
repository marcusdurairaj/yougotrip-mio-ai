import {safeText,validateIssue} from './rules.mjs';
export const MAX_CASES=3, MAX_TURNS=3, MAX_BATCH_TURNS=6;
const manual=new Set(['visuals','pdf','itinerary','other']);
// Only explicitly marked customer messages become separate turns. Never parse assistant role text.
export function customerTurns(prompt){
 const s=safeText(prompt,5,2000,'test input');
 const lines=s.split(/\r?\n/), turns=[];let current='',style=null;
 for(const line of lines){
  if(/^\s*(?:assistant|mio|system|developer)\s*:/i.test(line))throw Error('Use customer turns only; remove assistant or system messages.');
  const numbered=line.match(/^\s*Turn\s+(\d+)\s*:\s*(.*)$/i), follow=line.match(/^\s*Follow[- ]?up\s*:\s*(.*)$/i);
  if(numbered){
   if(style==='follow'||(!style&&current.trim()))throw Error('Use consecutive Turn 1:, Turn 2:, Turn 3: labels from the start.');
   if(style==='numbered')turns.push(safeText(current,1,2000,'customer turn'));
   style='numbered';if(Number(numbered[1])!==turns.length+1)throw Error('Turn numbers must be consecutive from 1.');current=numbered[2];
  }else if(follow){
   if(style==='numbered')throw Error('Do not mix numbered turns and Follow-up labels.');
   turns.push(safeText(current,1,2000,'customer turn'));style='follow';current=follow[1];
  }else{
   if(/^\s*(?:turn\s*\d+|follow[- ]?up)\b/i.test(line))throw Error('Use explicit Turn N: or Follow-up: labels.');
   current+=(current?'\n':'')+line;
  }
 }
 turns.push(safeText(current,1,2000,'customer turn'));
 if(turns.length>MAX_TURNS||style&&turns.length<2)throw Error('Use 2–3 customer turns for a conversation sequence.');
 return turns;
}
export function batchCase(row){
 if(!['approved','resolved'].includes(row.status))throw Error('Approve the case before automated testing.');
 if(row.source_type!=='synthetic')throw Error('Only fictional cases can run automatically.');
 if(manual.has(row.category))throw Error('This category requires manual feature testing.');
 const record=validateIssue(row);
 return {record,turns:customerTurns(record.prompt)};
}
