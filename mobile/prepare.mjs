import {cpSync,writeFileSync} from 'node:fs';
cpSync('../docs/planner','www',{recursive:true});
writeFileSync('www/config.js','window.CAD_PLANNER_ONLY = true;');
