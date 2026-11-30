import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/design-system.css", import.meta.url), "utf8");
const tokens = Object.fromEntries([...css.matchAll(/\.sf-app(?:\[data-theme="(light|system)"\])? \{([^{}]*--sf-bg:[^{}]*)\}/g)].map(match => [
  match[1] ?? "dark",
  Object.fromEntries([...match[2].matchAll(/--sf-([\w-]+):\s*(#[a-f0-9]+)/gi)].map(token => [token[1], token[2]]))
]));

function luminance(hex) {
  assert.match(hex, /^#(?:[\da-f]{3}|[\da-f]{6})$/i);
  let value = hex.slice(1);
  if (value.length === 3) value = [...value].map(c => c + c).join("");
  const rgb = [0,2,4].map(i => parseInt(value.slice(i,i+2),16) / 255)
    .map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
function contrast(a,b) {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x,y) + .05) / (Math.min(x,y) + .05);
}
for (const theme of ["dark","light","system"]) {
  test(theme + " theme shared text colors meet 4.5:1 on neutral surfaces", () => {
    const t = tokens[theme];
    assert.ok(t, "theme token block missing");
    for (const fg of ["text","muted","accent","warning","danger","success","info"]) {
      for (const bg of ["bg","surface","elevated"]) {
        assert.ok(contrast(t[fg],t[bg]) >= 4.5, fg + " on " + bg);
      }
    }
    assert.ok(contrast(t["on-accent"],t.accent) >= 4.5);
    assert.ok(contrast(t["on-warning"],t.warning) >= 4.5);
  });
}
