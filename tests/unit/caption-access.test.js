const test=require("node:test");
const assert=require("node:assert/strict");
test("private reports allow only caption, recap and judging files",async()=>{
 const {validReport}=await import("../../accounts/captions.mjs");
 for(const path of ["wgi/judges/2025.json","captions/index.json","recaps/2026.json","caption_titles.json"])assert.ok(validReport(path));
 for(const path of ["../captions/2026.json","captions/../../token","captions/x.json","wgi/recaps/2026.json","https://other",null,{},[]])assert.equal(validReport(path),false);
});
