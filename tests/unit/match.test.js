const test=require("node:test"),assert=require("node:assert/strict");
test("recaps compare matching classes, subtract penalties, and exclude incomplete sheets",async()=>{
 const {breakdown}=await import("../../accounts/compare.mjs");
 const row=["2026-08-01","Show","World","A",0,0,30,0,0,0,20,0,0,0,25,0,75];
 const other=[...row];other[3]="B";other[15]=.1;other[16]=74.9;
 const [r]=breakdown([row,other],"A","B");assert.equal(r.gap,.1);assert.equal(r.parts[3][1],.1);
 other[2]="Open";assert.deepEqual(breakdown([row,other],"A","B"),[]);
 other[2]="World";other[6]=null;assert.deepEqual(breakdown([row,other],"A","B"),[]);
});
