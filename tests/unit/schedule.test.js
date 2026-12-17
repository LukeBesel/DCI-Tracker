const test=require('node:test');
const assert=require('node:assert/strict');
const {appearances}=require('../../docs/planner/schedule.js');
test('summer announcements retain future lineups, suppress ceremony labels and yield to results',()=>{
  const show={date:'2027-07-05',name:'Festival',location:'City, IN',
    lineup:['Sample','Event Concludes','Other'],schedule:[['7:30 PM','Sample']]};
  const rows=appearances('2027',[],[show],()=>[40,-86]);
  assert.equal(rows.length,2);
  assert.equal(rows[0].scheduled,true);
  assert.match(rows[0].note,/7:30 PM/);
  const result={...show,classes:[{results:[{corps:'Sample'}]}]};
  const merged=appearances('2027',[result],[show],()=>null);
  assert.equal(merged.length,2);
  assert.equal(merged[0].scheduled,false);
  assert.equal(appearances('2026',[],[show],()=>null).length,0);
});
test("venue coordinates take precedence, shows without lineups stay listed",()=>{
 const event={name:"Finals",date:"2027-08-14",location:"Indianapolis, IN",coordinates:[39.76,-86.16],venue:"Lucas Oil Stadium"};
 const [pending]=appearances("2027",[],[event],()=>null);
 assert.ok(pending.unassigned);
 assert.deepEqual(pending.xy,event.coordinates);
 const [row]=appearances("2027",[],[{...event,lineup:["A"]}],()=>[0,0]);
 assert.deepEqual(row.xy,event.coordinates);
 assert.equal(row.show,event.name);
});
test('estimated distance accumulates between stops without counting practice as a result',()=>{
 const {routeStats}=require('../../docs/planner/insights.js');
 const stats=routeStats([{xy:[0,0],ms:0},{xy:[0,1],ms:100}],50);
 assert.ok(Math.abs(stats.total-69.09)<.1);
 assert.equal(stats.miles,stats.total/2);
 const rows=appearances("2026",[{date:"2026-07-01",classes:[{results:[{corps:"X",score:81.45}]}]}],[],()=>null);
 assert.equal(rows[0].score,81.45);
});
