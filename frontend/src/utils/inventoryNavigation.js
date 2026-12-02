import { groupInventory } from "./inventoryGrouping.js";
import { filterInventory } from "./inventoryFilters.js";
import { categoryKey } from "./categoryExpiry.js";

export const ALL_CATEGORY = "all";
export const NO_CATEGORY = "uncategorized";
export function inventoryCategory(value) {
  const name = String(value ?? "").trim();
  return name ? { key: "category:" + categoryKey(name), name } : { key: NO_CATEGORY, name: "Senza categoria" };
}

// Join on product ID, not on barcode or name. Never merge unrelated lots.
export function buildInventoryEntries(products, batches) {
  const groups = groupInventory(filterInventory(batches, {showEmpty:true}));
  const byId = new Map(groups.filter(group => group.product_id != null).map(group => [String(group.product_id), group]));
  const known = new Set(products.map(product => String(product.id)));
  const entries = products.map(product => {
    const group = byId.get(String(product.id));
    return {
      key: "product-" + product.id, product, group: group || null,
      name: product.name, category: inventoryCategory(product.category)
    };
  });
  for (const group of groups) {
    if (group.product_id != null && known.has(String(group.product_id))) continue;
    entries.push({key:group.key, product:null, group, name:group.product || "Prodotto", category:inventoryCategory(null)});
  }
  return entries.sort((a,b)=>a.name.localeCompare(b.name,"it",{sensitivity:"base"}) || a.key.localeCompare(b.key));
}

export function visibleInventoryEntries(entries, {category=ALL_CATEGORY, search="", adding=false, showEmpty=false, allProducts=false}={}) {
  const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const terms=normalize(search).split(/\s+/).filter(Boolean);
  return entries.filter(entry => {
    if (adding ? !entry.product : allProducts ? !entry.product && !entry.group : !entry.group || (!showEmpty && !entry.group.active_batches)) return false;
    if (category !== ALL_CATEGORY && entry.category.key !== category) return false;
    const haystack=normalize([entry.name,entry.product?.brand,entry.category.name,entry.product?.barcode ?? entry.group?.barcode].join(" "));
    return terms.every(term=>haystack.includes(term));
  });
}

export function inventoryCategories(entries, options={}) {
  const visible=visibleInventoryEntries(entries,{...options,category:ALL_CATEGORY,search:""});
  const categories=new Map();
  for(const entry of entries) {
    if(options.adding && !entry.product) continue;
    if(!categories.has(entry.category.key)) categories.set(entry.category.key,{...entry.category,count:0});
  }
  for(const entry of visible) categories.get(entry.category.key).count++;
  return [{key:ALL_CATEGORY,name:"All",count:visible.length},...Array.from(categories.values()).sort((a,b)=>a.name.localeCompare(b.name,"it"))];
}

export function stockSummary(group) {
  if(!group?.active_batches) return "Esaurito";
  const formatter=new Intl.NumberFormat("it-IT",{maximumFractionDigits:3});
  return Object.entries(group.quantities).filter(([,quantity])=>quantity>0).map(([unit,quantity])=>formatter.format(quantity)+" "+unit).join(" · ");
}
