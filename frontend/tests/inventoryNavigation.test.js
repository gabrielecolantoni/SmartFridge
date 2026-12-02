import { test } from "node:test";
import assert from "node:assert/strict";
import { ALL_CATEGORY, NO_CATEGORY, inventoryCategory, buildInventoryEntries, inventoryCategories, visibleInventoryEntries, stockSummary } from "../src/utils/inventoryNavigation.js";

const products=[
  {id:1,name:"Mele Golden",category:"Frutta",brand:"Fattoria",barcode:"12345678"},
  {id:2,name:"Père",category:" frutta ",barcode:null},
  {id:3,name:"Latte",category:"Latticini",barcode:"87654321"},
  {id:4,name:"Pasta",category:"Pasta e riso"},
  {id:5,name:"Pane",category:null},
  {id:6,name:"Altro",category:"All"}
];
const batch=(id,product_id,quantity_remaining,unit="g",expiry_date=null)=>({batch_id:id,product_id,product:products.find(p=>p.id===product_id)?.name??"Storico",quantity_remaining,unit,expiry_date,location:"Frigo"});
const batches=[batch(1,1,100,"g","2027-01-03"),batch(2,1,200,"g","2027-01-01"),batch(3,1,2,"pcs"),batch(4,2,20),batch(5,3,0,"ml"),batch(6,5,50),batch(7,99,10)];
const entries=buildInventoryEntries(products,batches);

test("join preserves IDs, independent units, lot ordering and unmatched inventory",()=>{
  const apples=entries.find(e=>e.product?.id===1);
  assert.deepEqual(apples.group.quantities,{g:300,pcs:2});
  assert.equal(apples.group.next_expiry_date,"2027-01-01");
  assert.deepEqual(apples.group.batches.map(lot=>lot.batch_id),[2,1,3]);
  assert.match(stockSummary(apples.group),/300 g/);
  assert.match(stockSummary(apples.group),/2 pcs/);
  assert.equal(entries.find(e=>e.key==="product-99").product,null);
  assert.equal(entries.find(e=>e.product?.id===4).group,null);
});

test("category grid normalizes case and spacing and avoids reserved All collision",()=>{
  const categories=inventoryCategories(entries);
  assert.equal(categories[0].key,ALL_CATEGORY);
  assert.equal(categories[0].count,4);
  assert.equal(categories.find(c=>c.key==="category:frutta").count,2);
  assert.equal(categories.find(c=>c.key==="category:latticini").count,0);
  assert.equal(categories.find(c=>c.key===NO_CATEGORY).count,2);
  assert.notEqual(inventoryCategory("All").key,ALL_CATEGORY);
});

test("inventory hides exhausted and never-stocked products by default",()=>{
  const ids=opts=>visibleInventoryEntries(entries,opts).map(e=>e.product?.id??99).sort((a,b)=>a-b);
  assert.deepEqual(ids({}),[1,2,5,99]);
  assert.deepEqual(ids({showEmpty:true}),[1,2,3,5,99]);
  assert.deepEqual(ids({adding:true}),[1,2,3,4,5,6]);
  assert.deepEqual(ids({adding:true,category:"category:latticini"}),[3]);
});

test("search is global at root and scoped inside a category",()=>{
  assert.equal(visibleInventoryEntries(entries,{search:"mele fattoria"})[0].product.id,1);
  assert.equal(visibleInventoryEntries(entries,{search:"pere"})[0].product.id,2);
  assert.equal(visibleInventoryEntries(entries,{search:"12345678"})[0].product.id,1);
  assert.equal(visibleInventoryEntries(entries,{search:"mele",category:"category:latticini"}).length,0);
  assert.equal(visibleInventoryEntries(entries,{search:"pane",category:NO_CATEGORY})[0].product.id,5);
});

test("empty catalog and inventory still expose All and no false stock",()=>{
  assert.deepEqual(inventoryCategories([]),[{key:ALL_CATEGORY,name:"All",count:0}]);
  assert.deepEqual(visibleInventoryEntries([],{adding:true}),[]);
  assert.equal(stockSummary(null),"Esaurito");
});


test("unified all-products scope includes never-stocked, exhausted and unmatched records",()=>{
  const all=visibleInventoryEntries(entries,{allProducts:true});
  assert.equal(all.length,7);
  assert.equal(inventoryCategories(entries,{allProducts:true})[0].count,7);
  assert.equal(visibleInventoryEntries(entries,{allProducts:true,category:"category:pasta e riso"})[0].product.id,4);
  assert.equal(visibleInventoryEntries(entries,{allProducts:true,adding:true}).length,6);
});

test("discarded zero-quantity batch disappears from stock but retains catalog product",()=>{
  const discarded=batches.map(lot=>lot.product_id===1?{...lot,quantity_remaining:0,quantity_discarded:lot.quantity_remaining}:lot);
  const updated=buildInventoryEntries(products,discarded);
  assert.ok(!visibleInventoryEntries(updated).some(e=>e.product?.id===1));
  const historical=visibleInventoryEntries(updated,{allProducts:true}).find(e=>e.product?.id===1);
  assert.equal(stockSummary(historical.group),"Esaurito");
  assert.equal(historical.group.batches.length,3);
  assert.equal(historical.group.batches.filter(lot=>lot.unit==="g").reduce((sum,lot)=>sum+lot.quantity_discarded,0),300);
  assert.equal(historical.group.batches.find(lot=>lot.unit==="pcs").quantity_discarded,2);
});
