// Regression cases for conservative zoning and public inputs.
// Pairs below are fixed cpe10 and cpe1 expectations at 10 m².
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as wind from "../dist/index.js";

const house = {b:20,d:12,h:6,area:10};
const roofs = (kind,pitch,direction=0) => wind.roofZones(house,{kind,pitch,direction});
function check(zones, expected) {
  for (const [name,[large,small]] of Object.entries(expected)) {
    const matches = zones.filter(z=>z.name===name);
    assert.ok(matches.length,name);
    for (const z of matches) assert.deepEqual([z.cpe10,z.cpe1,z.cpe],[large,small,large],name);
  }
}

test("edition and secondary evidence only",()=>{
  const read = file=>readFileSync(new URL("../"+file,import.meta.url),"utf8");
  assert.doesNotMatch(read("README.md")+read("src/data.ts"),/phd\.eng\.br|consolidated PDF/i);
  assert.match(read("README.md"),/0\.334/);
});

test("hip J and K share the stronger suction at both areas",()=>{
  for (const zones of roofs("hip",15)) check(zones,{J:[-1.2,-2],K:[-1.2,-2]});
  for (const zones of roofs("hip",30)) check(zones,{J:[-.7,-1.2],K:[-.7,-1.2]});
});

test("signed governing net pressure per zone",()=>{
  assert.equal(wind.governingNetPressure(500,-1),-600);
  assert.equal(wind.governingNetPressure(500,.7),500);
  assert.equal(wind.governingNetPressure(500,0),150);
});

test("building height through 15 m only",()=>{
  for (const run of [wind.wallZones,b=>wind.roofZones(b,{kind:"flat"})]) {
    assert.ok(run({...house,h:15}).length);
    assert.throws(()=>run({...house,h:15.01}),/15 m/);
  }
});

test("steep roofs preserve the 45 degree zero pattern",()=>{
  for (const kind of ["mono","duo","hip"]) {
    const patterns = roofs(kind,52.5);
    assert.ok(patterns.some(z=>z[0].cpe===0));
    assert.ok(patterns.some(z=>z[0].cpe===.35));
    if (kind==="duo") assert.ok(patterns.some(z=>z.find(p=>p.name==="I").cpe===-.1));
    assert.ok(patterns.some(z=>Math.abs(z.find(p=>p.name==="H").cpe-.65)<1e-10));
  }
});

test("trough retains downward and uplift patterns",()=>{
  for (const pitch of [-14,-10,-6]) {
    const patterns = roofs("duo",pitch);
    for (const name of ["I","J"]) {
      const values = patterns.map(z=>z.find(p=>p.name===name).cpe);
      assert.ok(values.includes(.2) && values.some(x=>x<0));
    }
  }
});

test("short parapet retains sharp-edge interpolation",()=>{
  const [[f,g,h]] = wind.roofZones(house,{kind:"flat",parapet:.075});
  assert.deepEqual([f.name,g.name,h.name],["F","F","G"]);
  assert.ok(Math.abs(f.cpe+1.7)<1e-10 && Math.abs(f.cpe1+2.35)<1e-10);
  assert.ok(Math.abs(h.cpe+1.15)<1e-10 && Math.abs(h.cpe1+1.9)<1e-10);
});

test("unknown roof kind is rejected",()=>{
  assert.throws(()=>roofs("other",15),/kind/);
});

test("narrow walls beyond ten thousand strips",()=>{
  assert.ok(wind.wallZones({...house,b:.00059}).length>10000);
});

test("back and monoSide at 15 degrees",()=>{
  check(roofs("mono",15,180)[0],{F:[-2.5,-2.8],G:[-1.3,-2],H:[-.9,-1.2]});
  check(roofs("mono",15,90)[0],{
    Fup:[-2.4,-2.9],Flow:[-1.6,-2.4],G:[-1.9,-2.5],H:[-.8,-1.2],I:[-.7,-1.2]
  });
});

test("trough normal wind and hip side coefficients",()=>{
  check(roofs("duo",-15)[0],{F:[-2.5,-2.8],G:[-1.3,-2],H:[-.9,-1.2],I:[-.5,-.5],J:[-.7,-1.2]});
  const [zones] = wind.roofZones({...house,b:12,d:20},{kind:"hip",direction:90,pitch:15});
  check(zones,{I:[-.5,-.5],L:[-1.4,-2],M:[-.6,-1.2],N:[-.3,-.3]});
});

test("wall C D E at quarter aspect",()=>{
  check(wind.wallZones({...house,d:24}),{C:[-.5,-.5],D:[.7,1],E:[-.3,-.3]});
});

test("short parapet selects a stronger first row independently by area",async t=>{
  const {flat} = await import("../dist/data.js");
  const original = flat[.025];
  t.after(()=>{ flat[.025] = original; });
  // Synthetic stronger local suction exercises the other branch of the envelope.
  flat[.025] = [[-1.6,-3],...original.slice(1)];
  const [[f]] = wind.roofZones({...house,area:1},{kind:"flat",parapet:.075});
  assert.equal(f.cpe1,-3);
  assert.equal(f.cpe,-3);
  assert.ok(Math.abs(f.cpe10+1.7)<1e-10);
});
