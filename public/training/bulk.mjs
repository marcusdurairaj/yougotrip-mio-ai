// One request at a time: keep the existing authenticated, validated publish endpoint.
export async function publishSelected(items, publish, onResult=()=>{}) {
 const results=[];
 for(const item of items){
  let result;
  try{
   const data=await publish('publish',{record:item.record,confirm:true,expected_updated_at:item.expected_updated_at});
   if(!data?.record||data.record.source_key!==item.record.source_key||data.record.approved!==true)throw Error('Publication was not confirmed; refresh and verify before retrying.');
   result={index:item.index,title:item.record.title,ok:true,record:data.record};
  }catch(e){result={index:item.index,title:item.record.title,ok:false,error:e instanceof Error?e.message:'Publication failed.'};}
  results.push(result);onResult(result,results.length,items.length);
 }
 return results;
}
