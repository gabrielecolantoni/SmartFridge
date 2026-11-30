import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const template = readFileSync(new URL("../scripts/service-worker.template.js", import.meta.url), "utf8");
const manifest = JSON.parse(readFileSync(new URL("../public/manifest.webmanifest", import.meta.url), "utf8"));
const origin = "https://192.168.1.9";
function worker({network = async () => ({status:200}), cached = undefined} = {}) {
  const handlers = {};
  const offline = {status:200,offline:true};
  const cache = {match: async request => request === "/offline.html" ? offline : cached, addAll: async () => {}};
  runInNewContext(template.replace("__BUILD_ID__","test").replace("__PRECACHE__",JSON.stringify(["/offline.html","/assets/app.js"])), {
    self:{location:{origin},addEventListener:(name,fn)=>handlers[name]=fn,clients:{claim:async()=>{}}},
    caches:{open:async()=>cache,keys:async()=>[],delete:async()=>true},
    URL,Request,Response,fetch:network
  });
  function request(path,method="GET",mode="cors") {
    let result;
    handlers.fetch({request:{url:new URL(path,origin).href,method,mode},respondWith:promise=>result=promise});
    return result;
  }
  return {request,offline};
}

test("manifest has standalone mode and required raster icon sizes",()=>{
  assert.equal(manifest.display,"standalone");
  assert.equal(manifest.start_url,"/");
  assert.equal(manifest.scope,"/");
  for(const size of ["192x192","512x512"]) assert.ok(manifest.icons.some(icon=>icon.sizes===size&&icon.purpose==="any"));
  assert.ok(manifest.icons.some(icon=>icon.purpose==="maskable"));
});
test("API, mutations, external origin and non-precache resources bypass worker",()=>{
  const {request}=worker();
  for(const path of ["/api","/api/inventory","/api/health?x=1","https://example.com/image.png","/other.js","/assets/app.js?v=1"]) assert.equal(request(path),undefined,path);
  for(const method of ["POST","PUT","PATCH","DELETE"]) assert.equal(request("/assets/app.js",method),undefined);
  assert.equal(request("/api/inventory","GET","navigate"),undefined);
});
test("navigation uses network; failure or server error returns dedicated offline page",async()=>{
  for(const network of [async()=>{throw Error("offline");},async()=>({status:503})]) {
    const {request,offline}=worker({network});
    assert.equal(await request("/inventory","GET","navigate"),offline);
  }
  const response={status:200};
  const {request}=worker({network:async()=>response});
  assert.equal(await request("/scanner","GET","navigate"),response);
});
test("only known static assets use precache",async()=>{
  const cached={status:200,static:true};
  const {request}=worker({cached,network:async()=>{throw Error("unexpected network");}});
  assert.equal(await request("/assets/app.js"),cached);
});
