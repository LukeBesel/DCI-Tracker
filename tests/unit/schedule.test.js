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
