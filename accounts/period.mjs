// Stripe can schedule a cancellation using either field. Never grant beyond
// the current paid period, even when cancellation is scheduled further out.
export function period(sub,item){
 if(!sub||!item)return {expires_at:null,cancel_at_period_end:false};
 const end=item.current_period_end,at=sub.cancel_at;
 if(!Number.isSafeInteger(end)||end<=0)throw Error("Missing period end");
 const scheduled=Number.isSafeInteger(at)&&at>0;
 return {
  expires_at:new Date((scheduled?Math.min(at,end):end)*1000).toISOString(),
  cancel_at_period_end:!!sub.cancel_at_period_end||(scheduled&&at<=end)
 };
}
