-- Run only in the existing Cadence relay project qwjmrdkcoaiesaweaggp.
-- Suspend both schedules without deleting jobs, subscriptions or keys.
begin;
select cron.alter_job(job_id := jobid, active := false)
from cron.job
where jobname in ('cadence-relay-check','cadence-relay-fast') and active;
select jobname, active from cron.job
where jobname in ('cadence-relay-check','cadence-relay-fast');
commit;
