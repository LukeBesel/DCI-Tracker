
if(token){
 el("proof").hidden=false;
 async function probe(){
   const output=el("sample");
   output.textContent="Checking sandbox access…";
   try{
    const res=await fetch(base+"/functions/v1/cadence-billing-test",{
      method:"POST",headers:{apikey,Authorization:"Bearer "+token,"Content-Type":"application/json"},
      body:JSON.stringify({action:"sample"}),cache:"no-store"});
    const data=await res.json();
    if(res.ok&&data.synthetic===true)output.textContent=data.show+" · "+data.scores.join(" · ");
    else output.textContent=data.error||"Access unavailable";
   }catch{output.textContent="Unable to reach the sandbox.";}
 }
 el("probe").onclick=()=>run(async()=>{await probe();await load();});
 probe();
}
