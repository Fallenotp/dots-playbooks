import assert from "node:assert/strict";
import { createSupervisor } from "./supervisor.mjs";
import { pickTask } from "./task-picker.mjs";

const wake = { projectId:"sample-project", laneId:"lane-a", runId:"wake-a" };
const tests = [];
const test = (name, run) => tests.push([name, run]);

function setup(opts = {}) {
  let clock = 0, sequence = 0, lease = null, unresolved = null;
  const snapshot = { revision:"rev-a", workerId:"worker-a", generation:1, checkpoint:"checkpoint-a" };
  const worker = { id:"worker-a", projectId:wake.projectId, laneId:wake.laneId, generation:1, state:"stopped" };
  const queue = [{ id:"item-a", ready:false }, { id:"item-b", ready:true }, { id:"item-c", ready:true }];
  const calls = [], proofs = [], reservations = new Set();
  const validFence = fence => lease?.fence === fence && lease.expiry > clock;
  const adapter = {
    grantClaim: () => {
      if (lease?.expiry > clock) return null;
      lease = { fence:"f"+ ++sequence, expiry:clock+10 };
      return { fence:lease.fence };
    },
    revalidateClaim: (_scope, claim) => validFence(claim.fence),
    releaseClaim: (_scope, claim) => { if (claim.fence === lease?.fence) lease = null; },
    getProject: () => ({...snapshot}),
    getWorker: () => ({...worker}),
    nextItem: ({exclude}) => queue.find(x=>x.ready && x.id!==exclude) ?? null,
    verifyProjectEvidence: ({snapshot:s}) => ({revision:s.revision,complete:opts.evidence===true}),
    getUnresolved: () => unresolved,
    reserveDispatch: r => {
      if (!validFence(r.fence)) return "stale";
      if (reservations.has(r.key)) return "duplicate";
      reservations.add(r.key);
      unresolved = r;
      return "reserved";
    },
    resumeIfCurrent: r => {
      if (!validFence(r.fence) || !reservations.has(r.key) || worker.state !== "stopped" ||
          r.workerId !== worker.id || r.generation !== worker.generation) return null;
      calls.push(r);
      if (opts.lost && calls.length === 1) throw new Error("fixture lost reply");
      worker.state = "running";
      if (opts.acceptedButLost && calls.length === 1) throw new Error("fixture accepted the dispatch but lost reply");
      return {...r,state:"running"};
    },
    confirmDispatch: r => {
      if (!validFence(r.fence) || unresolved?.key !== r.key) return false;
      unresolved = null;
      return true;
    },
    appendProof: row => proofs.push(row),
  };
  return { adapter, snapshot, worker, queue, calls, proofs, setClock: n=>{clock=n;} };
}

const run = (fixtures, input=wake) => createSupervisor(fixtures.adapter).run(input);
const state = async (fixtures, expected, input) => assert.equal((await run(fixtures,input)).status,expected);
test("required adapters fail closed", async()=>{
  assert.throws(()=>createSupervisor({}),/Missing adapter/);
  const f=setup(); f.adapter.verifyProjectEvidence=()=>({revision:"wrong",complete:true});
  await assert.rejects(run(f),/Evidence adapter/); assert.equal(f.calls.length,0);
});
test("only independent evidence or authorized user stop closes",async()=>{
  const f=setup({evidence:true}); await state(f,"evidence-complete"); assert.equal(f.calls.length,0);
  const stopped=setup();stopped.snapshot.authorizedStop=true; await state(stopped,"user-stopped");assert.equal(stopped.calls.length,0);
  const g=setup();await state(g,"dispatch-confirmed",{...wake,report:"I'm done, close it."});
  assert.equal(g.calls[0].itemId,"item-b"); assert.equal(g.calls[0].workerId,"worker-a");
});
test("no ready item does not close project",async()=>{
  const f=setup();f.queue.forEach(x=>{x.ready=false;}); await state(f,"no-runnable-item"); assert.equal(f.calls.length,0);
});
test("running, unknown, wrong and absent workers are never replaced",async()=>{
  const f=setup(); f.worker.state="running";await state(f,"worker-active");
  f.worker.state="suspended";await state(f,"worker-state-unknown");
  f.worker.id="worker-b";await state(f,"worker-mismatch");
  f.adapter.getWorker=()=>null;await state(f,"worker-absent");assert.equal(f.calls.length,0);
});
test("stale checkpoint before dispatch does not trust the first snapshot",async()=>{
  const f=setup();
  const original=f.adapter.nextItem;
  f.adapter.nextItem=x=>{f.snapshot.checkpoint="checkpoint-b";return original(x);};
  await state(f,"project-changed");assert.equal(f.calls.length,0);
});
test("concurrent run sees one lane claim and dispatch",async()=>{
  const f=setup(); const pair=await Promise.all([run(f),run(f,{...wake,runId:"wake-b"})]);
  assert.deepEqual(pair.map(x=>x.status),["dispatch-confirmed","busy"]);assert.equal(f.calls.length,1);
});
test("expired scheduler A cannot dispatch, or release scheduler B claim",async()=>{
  const f=setup(); let count=0;
  let enteredA,enteredB,unblockA,unblockB;
  const atA=new Promise(r=>{enteredA=r;}),atB=new Promise(r=>{enteredB=r;});
  const waitA=new Promise(r=>{unblockA=r;}),waitB=new Promise(r=>{unblockB=r;});
  const original=f.adapter.revalidateClaim;
  f.adapter.revalidateClaim=async(s,c)=>{
    if(++count===1){enteredA();await waitA;}
    else if(count===2){enteredB();await waitB;}
    return original(s,c);
  };
  const a=run(f);await atA;f.setClock(11);
  const b=run(f,{...wake,runId:"wake-b"});await atB;
  unblockA();assert.equal((await a).status,"stale-claim");
  await state(f,"busy",{...wake,runId:"wake-c"});
  unblockB();assert.equal((await b).status,"dispatch-confirmed");assert.equal(f.calls.length,1);
});
test("lost acknowledgment does not re-run same assignment and next requires exact fresh stopped worker",async()=>{
  const f=setup({lost:true}); await state(f,"dispatch-unconfirmed");
  let count=0;const original=f.adapter.getWorker;
  f.adapter.getWorker=()=>{count++;return original();};
  await state(f,"prior-dispatch-unresolved",{...wake,runId:"wake-b"});assert.equal(count,1);assert.equal(f.calls.length,1);
  f.snapshot.generation=2;
  await state(f,"worker-mismatch");
  f.worker.generation=2;f.worker.state="running";
  await state(f,"worker-active");
  f.worker.state="stopped";await state(f,"dispatch-confirmed");
  assert.equal(f.calls.length,2);assert.equal(f.calls[1].itemId,"item-c");
});
test("a confirmed dispatch cannot be reissued for the same generation",async()=>{
  const f=setup();await state(f,"dispatch-confirmed");
  f.worker.state="stopped";await state(f,"duplicate",{...wake,runId:"wake-b"});
  assert.equal(f.calls.length,1);
});
test("wrong acknowledgment is left unresolved",async()=>{
  const f=setup(); f.adapter.resumeIfCurrent=x=>({...x,workerId:"other-worker",state:"running"});
  await state(f,"dispatch-unconfirmed");await state(f,"prior-dispatch-unresolved");
});

test("lease loss after reservation also blocks resume and the attempt stays unresolved",async()=>{
  const f=setup();const original=f.adapter.appendProof;
  f.adapter.appendProof=row=>{original(row); if(row.status==="dispatch-reserved") f.setClock(11);};
  await state(f,"dispatch-unconfirmed");assert.equal(f.calls.length,0);
  await state(f,"prior-dispatch-unresolved",{...wake,runId:"wake-b"});assert.equal(f.calls.length,0);
});

test("accepted dispatch with lost reply cannot be repeated after worker stops",async()=>{
  const f=setup({acceptedButLost:true});await state(f,"dispatch-unconfirmed");assert.equal(f.worker.state,"running");
  await state(f,"worker-active");f.worker.state="stopped";await state(f,"prior-dispatch-unresolved");assert.equal(f.calls.length,1);
});

test("the existing nextItem seam accepts the deterministic picker without giving it dispatch controls", async()=>{
  const f=setup(), nowMs=Date.parse("2026-01-02T12:00:00.000Z"), hi="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  const t=(id,priority,requires=[])=>({id,lane:"lane-a",priority,requires,revision:hi});
  const s=(id,status,verified)=>({id,status,revision:hi,permissionApproved:true,...(verified?{evidence:{receiptId:"proof-a",verified:true,taskRevision:hi}}:{})});
  const input={approvedPlanRevision:hi,plan:{project:wake.projectId,revision:hi,tasks:[t("item-a",0,["base"]),t("item-c",2),t("item-b",1),t("base",10)]},snapshot:{
    project:wake.projectId,planRevision:hi,observedAt:new Date(nowMs).toISOString(),worker:{id:"worker-a",lane:"lane-a",state:"stopped",checkpoint:hi},
    states:[s("item-a","queued"),s("item-c","queued"),s("item-b","queued"),s("base","done",false)],attempts:[],
  }};
  f.adapter.nextItem=()=>{const selected=pickTask(input,{nowMs}).item;return selected===null?null:{id:selected.taskId};};
  await state(f,"dispatch-confirmed");assert.equal(f.calls.length,1);assert.equal(f.calls[0].itemId,"item-b");
});

for (const [name,runTest] of tests) { await runTest(); console.log("PASS "+name); }
console.log(tests.length+" offline fixture checks passed");
