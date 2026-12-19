// Published calculations use rounded pressures. Compare only the indicated steps.
// Additional tests exercise case combinations, zoning and input bounds.
import test from "node:test";
import assert from "node:assert/strict";
import * as wind from "../dist/index.js";

const office = {b:49.75,d:20.2,h:17.1,area:10};
// Scale the office uniformly for zoning while retaining its ratios.
const scaled = {b:24.875,d:10.1,h:8.55,area:10};
const house = {b:20,d:12,h:6,area:10};
function near(actual, expected, tolerance=1e-9) {
  assert.ok(Math.abs(actual-expected)<=tolerance, `${actual} vs ${expected}`);
}

test("Structural Basics, Wind Loads On A Pitched Roof, 6 m exposure", ()=>{
  const vb = wind.basicVelocity(24,1,1);
  const {kr,Iv,cr,vm,qp} = wind.exposure(vb,6,"III");
  near(kr,.215,.0005);
  near(Iv,.334,.0005);
  near(cr,.65,.005);
  near(vm,15.5,.05);
  near(qp,500,1);
});

test("Structural Basics, How To Calculate The Wind Loads Of A Flat Roof, office", ()=>{
  const {vm,qp} = wind.exposure(24,17.1,"III");
  near(vm,20.9,.05);
  near(qp,746,.5);
  const [zones] = wind.roofZones(scaled,{kind:"flat",parapet:.25});
  // Example rounds qp to 0.75 kPa. Zone I is invariant under parapet interpolation.
  near(wind.netPressure(750,zones.find(z=>z.name==="I").cpe,0),-150);
});

test("Structural Basics, Wind Load Calculation On Walls, office A and B", ()=>{
  const [a,b] = wind.wallZones(scaled);
  near(wind.netPressure(750,a.cpe,0),-900);
  near(wind.netPressure(750,a.cpe1,0),-1050);
  near(wind.netPressure(750,b.cpe,0),-600);
  near(wind.netPressure(750,b.cpe1,0),-825);
  near(wind.wallCorrelation(office.h/office.d),.85);
});

function area({polygon}) {
  return polygon.reduce((sum,[x,y],i)=>{
    const [u,v] = polygon[(i+1)%polygon.length];
    return sum+(x*v-y*u)/2;
  },0);
}

// First pattern, first upwind patch at 10 m². At mono 90° this is Flow.
// The 12° and 52° entries include linear pitch interpolation.
const pitches = [5,12,15,30,45,52,60,75];
const front = [-1.7,-1.14,-.9,-.5,0,.326666666666667,.7,.8];
const leading = {
  flat: {0:pitches.map(()=>-1.8),90:pitches.map(()=>-1.8)},
  mono: {0:front,90:[-2.1,-1.75,-1.6,-1.3,-1.3,-1.25333333333333,-1.2,-1.2],
    180:[-2.3,-2.44,-2.5,-1.1,-.6,-.55333333333333,-.5,-.5]},
  duo: {0:front,90:[-1.6,-1.39,-1.3,-1.1,-1.1,-1.1,-1.1,-1.1]},
  hip: {0:front,90:front}
};

for (const kind of ["flat","mono","duo","hip"]) {
  test(kind+" roof partitions each load case",()=>{
    for (const direction of kind==="mono"?[0,90,180]:[0,90]) {
      for (const pitch of pitches) {
        const building = direction===90 ? {...house,b:12,d:20} : house;
        const patterns = wind.roofZones(building,{kind,pitch,direction});
        assert.ok(patterns.length);
        const expected = leading[kind][direction][pitches.indexOf(pitch)];
        near(patterns[0][0].cpe,expected);
        near(patterns[0][0].cpe10,expected);
        for (const zones of patterns) {
          for (const zone of zones) {
            assert.ok(area(zone)>0 && Number.isFinite(zone.cpe));
          }
          near(zones.reduce((s,z)=>s+area(z),0),240);
        }
      }
    }
  });
}

test("independent slopes and distinct hip maximum",()=>{
  const cases = kind=>wind.roofZones(house,{kind,direction:0,pitch:30});
  assert.equal(cases("duo").length,4);
  near(cases("duo")[1].find(z=>z.name==="J").cpe,0);
  near(cases("mono")[1][0].cpe,.7);
  near(cases("hip")[1][0].cpe,.5);
  near(wind.roofZones(house,{kind:"duo",pitch:-30,direction:90})[0][0].cpe,-1.5);
});

test("area, parapet and wall interpolation",()=>{
  near(wind.areaCoefficient(-2,-1,2),-1.698970004336019);
  const [[f]] = wind.roofZones(house,{kind:"flat",parapet:.225});
  near(f.ze,6.225);
  near(f.cpe,-1.5);
  const walls = wind.wallZones({...house,b:2.5});
  assert.deepEqual(walls.filter(z=>z.name==="D").map(z=>z.ze),[2.5,3.5,6]);
  near(walls.at(-1).cpe,-.3-.2/3);
  near(walls.reduce((s,z)=>s+area(z),0),174);
});

test("terrain floor, orography, density and turbulence",()=>{
  // Independent evaluations of §§4.3–4.5 at the terrain floor, in return-field order.
  const expected = {
    "0":[.003,1,.1560357772,.9064341414,.1147616211,21.7544193928,2.1335878743,469.3893323448],
    I:[.01,1,.1697562218,.7817562914,.1447648273,18.7621509927,1.7718434968,389.8055692962],
    II:[.05,2,.19,.7008870963,.1807233538,16.8212903108,1.6022821638,352.5020760425],
    III:[.3,5,.2153893316,.6059786537,.2369603068,14.5434876887,1.4058859711,309.2949136428],
    IV:[1,10,.2343288173,.5395620417,.2895296546,12.9494890002,1.2688659274,279.1505040172]
  };
  for (const [terrain,values] of Object.entries(expected)) {
    for (const z of [0,values[1]]) {
      const e = wind.exposure(20,z,terrain,1.2,.8,1.1);
      ["z0","zmin","kr","cr","Iv","vm","ce","qp"].forEach((key,i)=>near(e[key],values[i]));
    }
  }
  near(wind.basicVelocity(25,.8,.9),18);
});

test("internal cases, signed pressure and resultant",()=>{
  assert.deepEqual(wind.internalPressure(),[.2,-.3]);
  assert.deepEqual(wind.internalPressure(1),[.2,-.3]);
  assert.deepEqual(wind.internalPressure(.625,1),[.2,-.3]);
  assert.deepEqual(wind.internalPressure(.25,.33),[.2,-.3]);
  near(wind.openingDifference(500,.8,-.5),650);
  near(wind.netPressure(500,-1,.2),-600);
  near(wind.overallForce(500,1.3,10,1.1,wind.wallCorrelation(3)),6613.75);
});

test("reject unsupported ranges",()=>{
  assert.throws(()=>wind.exposure(20,10,"V"),RangeError);
  assert.deepEqual(wind.internalPressure(1,.2),[.2,-.3]);
  assert.throws(()=>wind.roofZones(house,{kind:"mono",direction:0,pitch:80}),RangeError);
  assert.throws(()=>wind.areaCoefficient(1,2,0),RangeError);
});
