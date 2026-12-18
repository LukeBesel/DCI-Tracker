"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");

test("relay scores reach visible clients immediately, group alerts stay out of the page",async()=>{
 const handlers={},visible=[],hidden=[],notifications=[];
 const self={
   addEventListener:(name,fn)=>handlers[name]=fn,
   registration:{showNotification:async title=>notifications.push(title)},
   clients:{matchAll:async()=>[
    {visibilityState:"visible",postMessage:data=>visible.push(data)},
    {visibilityState:"hidden",postMessage:data=>hidden.push(data)}
   ]}
 };
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,"../../docs/sw.js"),"utf8"),{self});
 async function push(tag){
   const tasks=[];
   handlers.push({data:{json:()=>({tag,title:"Fixture",body:"Sample 94.000"})},waitUntil:task=>tasks.push(task)});
   await Promise.all(tasks);
 }
 await push("cadence-group:test");
 await push("cadence-scores:dci:test");
 await push("cadence-scores:wgi:test");
 assert.equal(notifications.length,3);
 assert.equal(visible.length,2);
 assert.equal(hidden.length,0);
 assert.equal(visible[0].type,"score-alert");
 assert.equal(visible[0].body,"Sample 94.000");
});
