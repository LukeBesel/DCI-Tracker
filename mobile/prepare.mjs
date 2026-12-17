// Package only the synthetic web build, never the working score archive.
import {cpSync,readFileSync,existsSync,renameSync,mkdtempSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const output=join(mkdtempSync(join(tmpdir(),"cadence-build-")),"preview");
execFileSync(process.env.PYTHON || 'python3',['../scripts/build_preview.py',output]);
const meta=JSON.parse(readFileSync(join(output,'data/meta.json')));
if(meta.source.name!=="Fictional sample results") throw Error('Expected fictional preview');
if(existsSync("www")) renameSync("www",mkdtempSync("./.previous-")+"/www");
cpSync(output,'www',{recursive:true});
