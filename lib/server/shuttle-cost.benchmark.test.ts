// @vitest-environment node
import {mkdirSync,writeFileSync} from "node:fs";
import path from "node:path";
import {performance} from "node:perf_hooks";
import {afterEach,expect,it,vi} from "vitest";
import {shuttlePlaces} from "../shuttle-visits";
import type {PilotObservation} from "../shuttle-observations";

type Ref={path:string};
type Write={ref:Ref;data:Record<string,unknown>;create:boolean};
const mock=vi.hoisted(()=>({
  records:new Map<string,Record<string,unknown>>(),reads:0,revisionReads:0,writes:0,attempts:0,
  activePath:"site_public_data/current",activeRevision:7,
  rollbackOnce:false,failOnce:false,tail:Promise.resolve() as Promise<unknown>,
}));
vi.mock("./shuttle-metrics",async importOriginal=>({
  ...await importOriginal<typeof import("./shuttle-metrics")>(),
  recordShuttleFrame:()=>undefined,
}));
vi.mock("./firestore",()=>({
  admin:{firestore:{Timestamp:{fromMillis:(n:number)=>n}}},
  getFirestore:()=>({
    collection:(name:string)=>({doc:(id:string)=>({path:name+"/"+id})}),
    runTransaction:(run:(transaction:unknown)=>Promise<unknown>)=>{
      // Serialize lock holders like a server transaction, and discard all staged writes on retry.
      const operation=mock.tail.then(async()=>{
        for(let attempt=0;attempt<2;attempt++){
          mock.attempts++;
          const staged:Write[]=[];
          const read=(ref:Ref)=>{
            if(staged.length)throw new Error("Read after write");
            mock.reads++;
            if(ref.path===mock.activePath)mock.revisionReads++;
            return {exists:mock.records.has(ref.path),data:()=>mock.records.get(ref.path)};
          };
          const result=await run({
            get:async(ref:Ref)=>read(ref),getAll:async(...refs:Ref[])=>refs.map(read),
            create:(ref:Ref,data:Record<string,unknown>)=>staged.push({ref,data,create:true}),
            set:(ref:Ref,data:Record<string,unknown>)=>staged.push({ref,data,create:false}),
          });
          if(mock.revisionReads!==mock.attempts)throw new Error("Expected one active revision read per transaction attempt");
          if(mock.failOnce){mock.failOnce=false;throw new Error("Simulated commit failure");}
          if(mock.rollbackOnce){mock.rollbackOnce=false;continue;}
          for(const write of staged)if(write.create&&mock.records.has(write.ref.path))throw new Error("Duplicate create");
          for(const write of staged)mock.records.set(write.ref.path,write.data);
          mock.writes+=staged.length;
          return result;
        }
        throw new Error("Retry exhausted");
      });
      mock.tail=operation.catch(()=>undefined);
      return operation;
    },
  }),
}));
const output=process.env.SHUTTLE_BENCHMARK_OUTPUT;
const start=Date.parse("2026-11-03T08:00:00+09:00"),frames=4800,step=7500;
const saveEvery=60_000/step,storedFrames=Math.ceil(frames/saveEvery);
function points(count:number,at:number):PilotObservation[]{
  return Array.from({length:count},(_,i)=>({
    vehicleKey:"benchmark-"+i,routeId:1,status:2,pattern:"benchmark",
    lat:shuttlePlaces.hwarang5.point[0],lon:shuttlePlaces.hwarang5.point[1],
    observedAt:at,measuredAt:at,measurementSource:"receiver",
  }));
}
async function workers(count:number){
  mock.records.clear();mock.reads=0;mock.revisionReads=0;mock.writes=0;mock.attempts=0;
  mock.records.set(mock.activePath,{revision:mock.activeRevision});
  mock.rollbackOnce=false;mock.failOnce=false;mock.tail=Promise.resolve();
  const list=[];
  for(let i=0;i<count;i++){
    vi.resetModules();
    const {savePilotSample}=await import("./shuttle-pilot-store");
    list.push((rows:PilotObservation[],at:number,field?:Parameters<typeof savePilotSample>[3])=>
      savePilotSample(rows,at,()=>undefined,field,mock.activeRevision));
  }
  return list;
}
function counts(){return {reads:mock.reads,revisionReads:mock.revisionReads,writes:mock.writes,attempts:mock.attempts};}
function delta(before:ReturnType<typeof counts>){
  const after=counts();return {reads:after.reads-before.reads,revisionReads:after.revisionReads-before.revisionReads,
    writes:after.writes-before.writes,attempts:after.attempts-before.attempts};
}
afterEach(()=>vi.useRealTimers());

it.skipIf(!output)("measures ten-hour collection capacity with isolated mocked storage",async()=>{
  vi.useFakeTimers({toFake:["Date"]});const began=performance.now(),capacity=[];
  for(const vehicles of [1,2,3])for(const instances of [1,10]){
    const callers=await workers(instances);
    const before=performance.now();
    for(let frame=0;frame<frames;frame++){
      const at=start+frame*step;vi.setSystemTime(at);
      expect(await callers[0](points(vehicles,at),at)).toBe(frame%saveEvery===0?"saved":"duplicate");
      // Each worker learns the remote watermark once, then skips reads for the rest of the minute.
      for(const caller of callers.slice(1))expect(await caller(points(vehicles,at+100),at+100)).toBe("duplicate");
    }
    const result={vehicles,instances,frames,storedFrames,...counts(),durationMs:Math.round(performance.now()-before)};
    expect(result.writes).toBe(storedFrames*2);
    expect(result.revisionReads).toBe(storedFrames*instances);
    // Each instance reads the active revision and latest state. The saving worker also checks the receipt.
    expect(result.reads).toBe(storedFrames*(2*instances+1)+vehicles+1);
    expect([...mock.records.keys()].filter(key=>key.startsWith("shuttle_pilot_receipts/"))).toHaveLength(storedFrames);
    capacity.push(result);
  }
  const [same]=await workers(1);
  for(let frame=0;frame<frames;frame++){
    const at=start+frame*step;vi.setSystemTime(at);
    await same(points(2,at),at);
    for(let viewer=1;viewer<10;viewer++)expect(await same(points(2,at),at)).toBe("duplicate");
  }
  const sharedInstance={vehicles:2,viewers:10,frames,storedFrames,...counts()};
  expect(sharedInstance).toMatchObject({reads:1803,revisionReads:600,writes:1200});

  const [empty]=await workers(1);vi.setSystemTime(start);await empty(points(2,start),start);
  let before=counts();vi.setSystemTime(start+60000);await empty([],start+60000);
  const firstEmpty=delta(before);expect(firstEmpty).toMatchObject({reads:3,revisionReads:1,writes:2});
  before=counts();
  for(let frame=1;frame<=4800;frame++){const at=start+60000+frame*step;vi.setSystemTime(at);await empty([],at);}
  const continuedEmpty=delta(before);expect(continuedEmpty).toMatchObject({reads:1200,revisionReads:600,writes:0});

  const retryWorkers=await workers(10);vi.setSystemTime(start);mock.rollbackOnce=true;
  const concurrent=await Promise.all(retryWorkers.map(caller=>caller(points(2,start),start)));
  const retriedConcurrent=counts();expect(concurrent.filter(result=>result==="saved")).toHaveLength(1);
  expect(retriedConcurrent).toMatchObject({reads:30,revisionReads:11,writes:2,attempts:11});
  expect(mock.records.size).toBe(3);

  const [failure]=await workers(1);vi.setSystemTime(start);mock.failOnce=true;
  await expect(failure(points(2,start),start)).rejects.toThrow("Simulated commit failure");
  const failed=counts();expect([...mock.records.keys()]).toEqual([mock.activePath]);
  expect(failed).toMatchObject({reads:6,revisionReads:1,writes:0,attempts:1});
  before=counts();await failure(points(2,start),start);const recovered=delta(before);
  expect(recovered).toMatchObject({reads:6,revisionReads:1,writes:2,attempts:1});

  const [field]=await workers(1);vi.setSystemTime(start);await field(points(1,start),start);
  before=counts();
  await field(points(1,start),start,{vehicleId:"fixture-only",vehicleKey:"benchmark-0",visitId:"hwarangdae-5-campus",event:"pass",observedAt:start+1000});
  const fieldPass=delta(before);expect(fieldPass).toMatchObject({reads:4,revisionReads:1,writes:2});
  before=counts();
  await field(points(1,start),start,{vehicleId:"fixture-only",vehicleKey:"benchmark-0",visitId:"hwarangdae-5-campus",event:"arrival",observedAt:start+1000});
  const fieldArrival=delta(before);expect(fieldArrival).toMatchObject({reads:4,revisionReads:1,writes:2});
  before=counts();
  await field(points(1,start),start,{vehicleId:"fixture-only",vehicleKey:"benchmark-0",visitId:"hwarangdae-5-campus",event:"departure",observedAt:start+2000});
  const fieldDeparture=delta(before);expect(fieldDeparture).toMatchObject({reads:4,revisionReads:1,writes:3});

  const report={
    mode:"mock transaction document operations; no Firebase connection",
    assumptions:{hours:10,frames,intervalMs:step,storageIntervalMs:60_000,source:"stationary synthetic vehicles",sampling:"at least sixty elapsed seconds between accepted automatic frames",transactions:"serialized lock holders; forced retry rolls back staged writes",
      activeRevision:mock.activeRevision,revisionDocument:mock.activePath,
      revisionReads:"Included in reads once per transaction attempt, including retries and failed commits."},
    capacity,sharedInstance,firstEmpty,continuedEmpty,retriedConcurrent,failed,recovered,fieldPass,fieldArrival,fieldDeparture,
    etaAnalytic:{perInstanceCurrentReadsUpperBound:1200,currentCacheMs:30_000,historyReadsWithHourlyExpiry:10,historyReadsAtColdStart:1,modelReadsWithCurrentProfiles:0,extraSelectedVehicleReadsWhenSnapshotCached:0,
      note:"ETA figures are analytical and separate from measured collection operations. Per-process caches do not share reads across instances."},
    limits:["The mock revision stays fixed. Schedule changes and reads outside savePilotSample are excluded.","Model-change writes are absent in stationary capacity cases; learned model and operator reports add writes.","Cloud network latency, distributed contention and billed operation counts are unmeasured.","The collector window function is stubbed open for a ten-hour storage capacity run."],
    durationMs:Math.round(performance.now()-began),
  };
  mkdirSync(path.dirname(output!),{recursive:true});writeFileSync(output!,JSON.stringify(report,null,2));
  console.info("Collection benchmark written",report.durationMs,"ms");
},60000);
