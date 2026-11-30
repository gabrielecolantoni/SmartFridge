import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const template = await readFile(new URL("./service-worker.template.js", import.meta.url), "utf8");

// Deterministic PNG generation, without native or npm dependencies.
function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(Buffer.concat([name,data])));
  return Buffer.concat([len,name,data,crc]);
}
function rounded(x,y,left,top,w,h,r) {
  const dx = Math.max(left+r-x,0,x-(left+w-r));
  const dy = Math.max(top+r-y,0,y-(top+h-r));
  return x>=left && x<=left+w && y>=top && y<=top+h && dx*dx+dy*dy<=r*r;
}
function icon(size, maskable) {
  const raw = Buffer.alloc(size*(size*3+1));
  for (let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const px=(x+.5)/size, py=(y+.5)/size;
    let color=[17,19,24];
    if (maskable || rounded(px,py,.08,.08,.84,.84,.20)) color=[145,173,245];
    if (rounded(px,py,.32,.20,.36,.60,.075)) color=[17,28,53];
    if (rounded(px,py,.36,.24,.28,.52,.035)) color=[145,173,245];
    if (px>=.34&&px<=.66&&py>=.42&&py<=.46) color=[17,28,53];
    if (rounded(px,py,.40,.30,.035,.075,.015)||rounded(px,py,.40,.51,.035,.14,.015)) color=[17,28,53];
    const i=y*(size*3+1)+1+x*3;
    raw[i]=color[0];raw[i+1]=color[1];raw[i+2]=color[2];
  }
  const header=Buffer.alloc(13);
  header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",header),chunk("IDAT",deflateSync(raw)),chunk("IEND",Buffer.alloc(0))]);
}
await mkdir(join(root,"icons"),{recursive:true});
for (const [name,size,maskable] of [["icon-192.png",192,false],["icon-512.png",512,false],["maskable-512.png",512,true],["apple-touch-icon.png",180,false]]) {
  await writeFile(join(root,"icons",name),icon(size,maskable));
}
async function walk(dir, prefix="") {
  const result=[];
  for(const entry of await readdir(dir,{withFileTypes:true})) {
    const path=prefix+entry.name;
    if(entry.isDirectory()) result.push(...await walk(join(dir,entry.name),path+"/"));
    else if(entry.isFile()) result.push(path);
  }
  return result;
}
const assets=(await walk(join(root,"assets"),"assets/")).sort();
const paths=["favicon.svg","manifest.webmanifest","offline.html","icons/icon-192.png","icons/icon-512.png","icons/maskable-512.png","icons/apple-touch-icon.png",...assets];
const hash=createHash("sha256").update(template);
for(const path of ["index.html",...paths]) hash.update(path).update(await readFile(join(root,path)));
const id=hash.digest("hex").slice(0,20);
await writeFile(join(root,"sw.js"),template.replace("__BUILD_ID__",id).replace("__PRECACHE__",JSON.stringify(paths.map(path=>"/"+path))));
console.log("SmartFridge PWA:",id,paths.length,"static resources");
