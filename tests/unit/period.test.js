const test=require("node:test"),assert=require("node:assert/strict");
test("Stripe portal cancellation, reversal, renewal and revocation",async()=>{
 const {period}=await import("../../accounts/period.mjs");
 const end=1829106846,item={current_period_end:end};
 const scheduled={status:"active",cancel_at_period_end:false,cancel_at:end,canceled_at:1797570866,ended_at:null};
 const snapshot={expires_at:"2027-12-18T05:14:06.000Z",cancel_at_period_end:true};
 assert.deepEqual(period(scheduled,item),snapshot);
 assert.deepEqual(period({...scheduled,cancel_at:null,cancel_at_period_end:true},item),snapshot);
 assert.equal(period({...scheduled,cancel_at:null},item).cancel_at_period_end,false);
 assert.equal(period({...scheduled,cancel_at:end-60},item).expires_at,"2027-12-18T05:13:06.000Z");
 assert.equal(period({}, {current_period_end:end+31622400}).expires_at,"2028-12-18T05:14:06.000Z");
 assert.equal(period(null,null).expires_at,null);
});
