'use strict';
const express=require('express');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
// Production mount is fixed. The factory accepts a temporary isolated mount for integration tests.
function createRouter(MOUNT='/italyguksi-data'){
const router=express.Router(),DIR=path.join(MOUNT,'.cert-sync');
const MAX_BODY=2000000, MAX_TOTAL=24*1024*1024, MAX_PROFILES=24;
const rate=new Map();
let windowStart=Date.now(), hits=0;
const tokenRE=/^[a-f0-9]{64}$/;
const fileFor=t=>path.join(DIR,crypto.createHash('sha256').update('cert-sync-storage:'+t).digest('hex')+'.json');
function allow(token){
 const now=Date.now();
 if(now-windowStart>=60000){windowStart=now;hits=0;rate.clear()}
 if(++hits>240)return false;
 const n=(rate.get(token)||0)+1;rate.set(token,n);return n<=80;
}
router.use((req,res,next)=>{
 res.set('Cache-Control','no-store, private, max-age=0');
 res.set('Pragma','no-cache');res.set('X-Content-Type-Options','nosniff');
 const auth=req.get('authorization')||'',token=auth.startsWith('Bearer ')?auth.slice(7):'';
 if(!tokenRE.test(token))return res.status(401).json({error:'invalid authorization'});
 if(!allow(token))return res.status(429).json({error:'rate limit'});
 if(!fs.existsSync(MOUNT))return res.status(503).json({error:'persistent storage unavailable'});
 try{fs.mkdirSync(DIR,{recursive:true,mode:0o700});req.certFile=fileFor(token);next()}catch{return res.status(503).json({error:'storage unavailable'})}
});
router.use(express.json({limit:'3mb',strict:true}));
function read(file){try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
const b64=/^[A-Za-z0-9+/]+={0,2}$/;
function valid(b){return b&&Number.isInteger(b.revision)&&b.revision>=0&&b.revision<Number.MAX_SAFE_INTEGER-1&&typeof b.iv==='string'&&b64.test(b.iv)&&Buffer.from(b.iv,'base64').length===12&&typeof b.body==='string'&&b.body.length<=MAX_BODY&&b64.test(b.body)&&Buffer.from(b.body,'base64').length>=16&&(b.formatVersion===undefined||b.formatVersion===3)&&Object.keys(b).every(k=>['revision','iv','body','formatVersion'].includes(k))}
router.get('/',(req,res)=>{
 try{const record=read(req.certFile);if(!record)return res.status(404).json({error:'not found'});res.json(record)}catch{return res.status(503).json({error:'storage unavailable'})}
});
router.put('/',(req,res)=>{
 if(!valid(req.body))return res.status(400).json({error:'invalid encrypted snapshot'});
 let temp=null;
 try{
   const cur=read(req.certFile),rev=cur?.revision||0;
   if(req.body.revision!==rev)return res.status(409).json({revision:rev});
   if(cur?.formatVersion===3&&req.body.formatVersion!==3)return res.status(409).json({revision:rev,error:'backup format upgrade required'});
   const version=req.body.formatVersion===3?{formatVersion:3}:{};
   const data=JSON.stringify({revision:rev+1,iv:req.body.iv,body:req.body.body,...version});
   const files=fs.readdirSync(DIR).filter(f=>/^[a-f0-9]{64}\.json$/.test(f));
   if(!cur&&files.length>=MAX_PROFILES)return res.status(507).json({error:'profile quota'});
   const total=files.reduce((sum,f)=>sum+(path.join(DIR,f)===req.certFile?0:fs.statSync(path.join(DIR,f)).size),0);
   if(total+Buffer.byteLength(data)>MAX_TOTAL)return res.status(507).json({error:'storage quota'});
   temp=req.certFile+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';
   fs.writeFileSync(temp,data,{mode:0o600,flag:'wx'});
   fs.renameSync(temp,req.certFile);temp=null;
   res.json({revision:rev+1,...version});
 }catch(e){if(temp)try{fs.unlinkSync(temp)}catch{}return res.status(503).json({error:'storage unavailable'})}
});
router.delete('/',(req,res)=>{try{fs.unlinkSync(req.certFile)}catch(e){if(e.code!=='ENOENT')return res.status(503).json({error:'storage unavailable'})}res.json({deleted:true})});
router.use((err,req,res,next)=>{if(res.headersSent)return next(err);res.status(err.type==='entity.too.large'?413:400).json({error:'invalid request'})});
return router;
}
module.exports=createRouter();
module.exports.createRouter=createRouter;
