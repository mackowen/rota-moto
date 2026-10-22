'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'..','app.js'),'utf8');
const start=source.indexOf('async function buildSyncPacket('),end=source.indexOf('async function uploadPendingProofMedia',start);
assert(start>=0&&end>start,'buildSyncPacket exists');
const implementation=source.slice(start,end);
assert.match(source,/const packet=await buildSyncPacket\(\{deviceId\}\)/u,'server sync passes the ID already used for installation and pull');
const canonical=Object.freeze({packet:({companyId,deviceId,app})=>({companyId,deviceId,app,data:{locationUpdates:[],deliveryEvents:[],proofs:[]}})});
const context=vm.createContext({
 Promise,Map,Object,Array,Number,JSON,Date,Error,
 syncSession:{companyId:'company-e2e'},state:{settings:{deviceId:'device-new',companyId:'company-e2e'}},
 RotaMotoContract:canonical,
 RotaMotoSyncReconciliation:{orderVersionedEvents:()=>[],isPendingFact:()=>false},
 needsSyncOperation:()=>true,withCanonicalBase:(_map,_type,row)=>row,
 ensureSyncDeviceId:async()=> 'device-from-current-settings',
 tx:async(_store,_mode,callback)=>callback({getAll(){const request={onsuccess:null,onerror:null};queueMicrotask(()=>{request.result=[];request.onsuccess?.()});return request}})
});
vm.runInContext(`${implementation}\nthis.buildSyncPacket=buildSyncPacket`,context);
(async()=>{
 const packet=await context.buildSyncPacket({deviceId:'device-registered-for-this-cycle'});
 assert.equal(packet.deviceId,'device-registered-for-this-cycle','packet reuses the installation ID snapshot');
 const defaultPacket=await context.buildSyncPacket();
 assert.equal(defaultPacket.deviceId,'device-from-current-settings','standalone export still resolves its own device ID');
 console.log('sync packet uses the device ID captured by its sync cycle: PASS');
})().catch(error=>{console.error(error);process.exitCode=1});
