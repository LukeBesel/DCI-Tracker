"use strict";
const comparisons=document.getElementById("matchups");
const season=document.getElementById("matchYear");
const sideA=document.getElementById("leftCorps"),sideB=document.getElementById("rightCorps");
function roster(){
 const names=rosters[season.value];
 for(const [idx,select] of [sideA,sideB].entries()){
  const prev=select.value;
  select.replaceChildren(...names.map(n=>new Option(n,n)));
  select.value=names.includes(prev)?prev:names.includes(["Bluecoats","Boston Crusaders"][idx])?["Bluecoats","Boston Crusaders"][idx]:names[idx];
 }
 comparisons.replaceChildren();
}
for(const year of Object.keys(rosters).sort().reverse())season.add(new Option(year,year));
season.onchange=roster;roster();
const pts=n=>(n>0?"+":"")+n.toFixed(3);
document.getElementById("match").onsubmit=e=>{
 e.preventDefault();
 run(async()=>{
  const left=sideA.value,right=sideB.value;
  comparisons.replaceChildren();
  if(left===right)throw Error("Choose two different corps.");
  const {shows}=await request("/functions/v1/cadence-live",{action:"compare",year:Number(season.value),left,right});
  if(!shows.length){comparisons.textContent="No complete recaps for these corps in the same class at a shared show. Try another pair.";return;}
  const newest=shows[0],previous=shows[1];
  const summary=document.createElement("h3");
  const wins=shows.filter(r=>r.gap>0).length,losses=shows.filter(r=>r.gap<0).length;
  summary.textContent=left+" "+wins+" · "+right+" "+losses+" · "+(shows.length-wins-losses)+" ties";
  comparisons.append(summary);
  if(previous){
    const change=newest.gap-previous.gap;
    const swing=document.createElement("p");
    const shifts=newest.parts.map(([name,n],i)=>[name,n-previous.parts[i][1]]).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
    swing.textContent=(Math.abs(change)<.0005?"The margin stayed the same.":"The margin moved "+Math.abs(change).toFixed(3)+" toward "+(change>0?left:right)+" since "+previous.name+".")+
      " Biggest swing for "+left+" · "+shifts[0][0]+" "+pts(shifts[0][1]);
    comparisons.append(swing);
  }
  for(const [i,r] of shows.entries()){
   const details=document.createElement("details");details.open=i===0;
   const title=document.createElement("summary");title.textContent=r.date+" · "+r.name+" · "+pts(r.gap);details.append(title);
   const totals=document.createElement("p");totals.textContent=left+" "+r.left.toFixed(3)+" · "+right+" "+r.right.toFixed(3);details.append(totals);
   const max=Math.max(.01,...r.parts.map(([,n])=>Math.abs(n)));
   for(const [name,value] of r.parts){
    const row=document.createElement("div");row.className="split";
    const bar=document.createElement("i"),label=document.createElement("span");
    bar.style.width=Math.abs(value)/max*50+"%";
    bar.style[value>=0?"left":"right"]="50%";
    bar.style.background=value>=0?"#067368":"#bd5c25";
    label.textContent=name+"  "+pts(value);row.append(label,bar);details.append(row);
   }
   comparisons.append(details);
  }
 });
};
