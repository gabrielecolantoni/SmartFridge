import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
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

test("production generator creates PNG icons, stable version and changed version on rebuild",()=>{
  const root=mkdtempSync(join(tmpdir(),"smartfridge-pwa-"));
  try {
    mkdirSync(join(root,"scripts"));
    mkdirSync(join(root,"dist","assets"),{recursive:true});
    for(const name of ["build-pwa.mjs","service-worker.template.js"]) {
      copyFileSync(new URL("../scripts/"+name,import.meta.url),join(root,"scripts",name));
    }
    for(const name of ["favicon.svg","manifest.webmanifest","offline.html"]) {
      copyFileSync(new URL("../public/"+name,import.meta.url),join(root,"dist",name));
    }
    writeFileSync(join(root,"dist","index.html"),"<html>fixture</html>");
    const asset=join(root,"dist","assets","app-test.js");
    writeFileSync(asset,"console.log(1)");
    const build=()=> {
      execFileSync(process.execPath,[join(root,"scripts","build-pwa.mjs")]);
      return readFileSync(join(root,"dist","sw.js"),"utf8");
    };
    const first=build();
    assert.ok(first.includes("/assets/app-test.js"));
    assert.ok(!first.includes("__BUILD_ID__")&&!first.includes("__PRECACHE__"));
    for(const [name,size] of [["icon-192.png",192],["icon-512.png",512],["maskable-512.png",512],["apple-touch-icon.png",180]]) {
      const png=readFileSync(join(root,"dist","icons",name));
      assert.equal(png.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
      assert.equal(png.readUInt32BE(16),size);
      assert.equal(png.readUInt32BE(20),size);
    }
    assert.equal(build(),first);
    writeFileSync(asset,"console.log(2)");
    assert.notEqual(build(),first);
  } finally {rmSync(root,{recursive:true,force:true});}
});
