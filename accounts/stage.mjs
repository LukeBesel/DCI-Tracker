// Local sandbox only. Serve an explicit allowlist, never the checkout directory or repository.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
const read=file=>readFileSync(new URL(file,import.meta.url),"utf8");
const host="127.0.0.1:8787";
const page=read("./site/account/index.html")
 .replace("Make every step-off.","Cadence Plus · Sandbox")
 .replace('<section id="editor"', '<section id="proof" hidden><h2>Synthetic caption test</h2><p id="sample"></p><button id="probe">Check access without refreshing Stripe</button></section><section id="editor"');
// The localhost pilot deliberately has no provider redirects or persistent login.
const sandboxAuth=`"use strict";
const CadAuth={
 clear(){sessionStorage.removeItem("cad-session");},
 save(data){
  if(!data?.access_token)throw Error("Check the email code and try again.");
  sessionStorage.setItem("cad-session",data.access_token);
 }
};
`;
const script=sandboxAuth+read("./site/account/account.js")
 .replace('if(!el("portal").hidden){await billing("refresh");await load();}',"")
 +read("./stage-ui.js");
if(script.includes("cadence-live")||!script.includes("cadence-billing-test"))throw Error("Wrong billing endpoint");
createServer((req,res)=>{
 res.setHeader("Cache-Control","no-store");
 res.setHeader("Content-Security-Policy","default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src https://ggnjvgvtzmqqmzljpydp.supabase.co; frame-ancestors 'none'; base-uri 'none'");
 if(req.headers.host!==host||req.method!=="GET")return res.writeHead(403).end();
 if(req.url==="/")return res.writeHead(302,{Location:"/account/"}).end();
 if(req.url==="/account/")return res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"}).end(page);
 if(req.url==="/account/account.js")return res.writeHead(200,{"Content-Type":"text/javascript; charset=utf-8"}).end(script);
 res.writeHead(404).end();
}).listen(8787,"127.0.0.1",()=>console.log("Private sandbox: http://127.0.0.1:8787/account/"));
