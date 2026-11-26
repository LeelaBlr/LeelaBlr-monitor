import {getStore} from "@netlify/blobs";
import crypto from "node:crypto";
import seed from "./seed.json";
const DEF={open:{date:"2026-06-16",org:150,alg:90,bio:20},sup:[{"id":"c84174ba9181","date":"2026-07-03","chem":"org","qty":150,"note":"Supplied (order details sheet)"},{"id":"d7fe0305eaf0","date":"2026-07-03","chem":"alg","qty":90,"note":"Supplied (order details sheet)"},{"id":"4d6fb97db878","date":"2026-07-03","chem":"bio","qty":20,"note":"Supplied (order details sheet)"},{"id":"48a8ba0f959c","date":"2026-08-07","chem":"org","qty":150,"note":"Supplied (order details sheet)"},{"id":"19aee948dfd9","date":"2026-08-07","chem":"alg","qty":90,"note":"Supplied (order details sheet)"},{"id":"f539a492ff4a","date":"2026-08-07","chem":"bio","qty":20,"note":"Supplied (order details sheet)"},{"id":"db5be45ba5d5","date":"2026-09-17","chem":"org","qty":150,"note":"Supplied (order details sheet)"},{"id":"bc1037b49a3a","date":"2026-09-17","chem":"alg","qty":90,"note":"Supplied (order details sheet)"},{"id":"c22ca01ba5c3","date":"2026-09-17","chem":"bio","qty":20,"note":"Supplied (order details sheet)"},{"id":"3ce2eaa1ea14","date":"2026-10-26","chem":"org","qty":150,"note":"Supplied (order details sheet)"},{"id":"11e4ca7ddb84","date":"2026-10-26","chem":"alg","qty":90,"note":"Supplied (order details sheet)"},{"id":"849257e1263e","date":"2026-10-26","chem":"bio","qty":20,"note":"Supplied (order details sheet)"}]};
export const config={path:"/api"};
const hp=(p,s)=>crypto.scryptSync(p,s,32).toString("hex");
const mk=p=>{const s=crypto.randomBytes(8).toString("hex");return{s,h:hp(p,s)}};
const ist=(o=0)=>new Date(Date.now()+19800000-o*864e5).toISOString().slice(0,10);
export default async req=>{
  const b=await req.json().catch(()=>({})),st=getStore("atria"),J=(o,c=200)=>Response.json(o,{status:c});
  let users=await st.get("users",{type:"json"}),cfg=await st.get("cfg",{type:"json"});
  if(!users||!cfg){users={admin:mk("Leela@Adm26"),tech:mk("Leela@Tech26"),customer:mk("Leela@Cust26")};
    cfg={sec:crypto.randomBytes(24).toString("hex"),sug:{},rep:{}};
    await st.setJSON("users",users);await st.setJSON("cfg",cfg);await st.setJSON("recs",seed)}
  const sg=d=>crypto.createHmac("sha256",cfg.sec).update(d).digest("hex");
  if(b.a==="login"){const u=users[b.role];
    if(!u||hp(String(b.pw||""),u.s)!==u.h)return J({e:"Wrong password"},401);
    const p=Buffer.from(JSON.stringify({r:b.role,x:Date.now()+12*36e5})).toString("base64");
    return J({t:p+"."+sg(p),role:b.role})}
  let role;try{const[p,s]=String(b.t).split(".");if(sg(p)!==s)throw 0;const d=JSON.parse(Buffer.from(p,"base64"));if(d.x<Date.now())throw 0;role=d.r}catch{return J({e:"auth"},401)}
  const adm=role==="admin",recs=await st.get("recs",{type:"json"})||[];
  if(b.a==="get")return J({role,recs:role==="tech"?recs.filter(r=>r.date>=ist(1)):recs,sug:cfg.sug,stk:role==="tech"?undefined:(cfg.stk||structuredClone(DEF)),rep:Object.keys(cfg.rep).sort()});
  if(b.a==="rep")return J({d:await st.get("rep-"+b.m)});
  if(b.a==="save"&&(adm||role==="tech")){const r=b.r;
    if(!r||!/^\d{4}-\d{2}-\d{2}$/.test(r.date))return J({e:"Bad date"},400);
    if(!adm&&r.date!==ist()&&r.date!==ist(1))return J({e:"Tech can only enter today's or yesterday's data"},403);
    const o=recs.filter(x=>x.date!==r.date);o.push({date:r.date,c:r.c||{},v:r.v||{},notes:String(r.notes||"")});
    o.sort((x,y)=>x.date<y.date?-1:1);await st.setJSON("recs",o);return J({ok:1})}
  if(!adm)return J({e:"Not allowed"},403);
  if(b.a==="del"){await st.setJSON("recs",recs.filter(x=>x.date!==b.date));return J({ok:1})}
  if(b.a==="pw"){if(!users[b.role]||String(b.pw||"").length<6)return J({e:"Password min 6 characters"},400);
    users[b.role]=mk(b.pw);await st.setJSON("users",users);return J({ok:1})}
  if(b.a==="sug"){cfg.sug[b.m]=String(b.text||"");await st.setJSON("cfg",cfg);return J({ok:1})}
  if(b.a==="up"){if(!/^\d{4}-\d{2}$/.test(b.m)||b.d.length>5.5e6)return J({e:"Bad month or file over ~4 MB"},400);
    await st.set("rep-"+b.m,b.d);cfg.rep[b.m]=1;await st.setJSON("cfg",cfg);return J({ok:1})}
  const SK=()=>cfg.stk=cfg.stk||structuredClone(DEF),DT=/^\d{4}-\d{2}-\d{2}$/;
  if(b.a==="stk"){const o=b.open||{};if(!DT.test(o.date))return J({e:"Bad date"},400);
    const n={date:o.date};for(const k of["org","alg","bio"])if(o[k]!=null&&isFinite(+o[k]))n[k]=+o[k];
    SK().open=n;await st.setJSON("cfg",cfg);return J({ok:1,stk:cfg.stk})}
  if(b.a==="sup"){const u=b.u||{};if(!DT.test(u.date)||!["org","alg","bio"].includes(u.chem)||!(+u.qty>0))return J({e:"Bad entry"},400);
    SK().sup.push({id:crypto.randomUUID(),date:u.date,chem:u.chem,qty:+u.qty,note:String(u.note||"").slice(0,100)});await st.setJSON("cfg",cfg);return J({ok:1,stk:cfg.stk})}
  if(b.a==="supdel"){SK().sup=cfg.stk.sup.filter(x=>x.id!==b.id);await st.setJSON("cfg",cfg);return J({ok:1,stk:cfg.stk})}
  return J({e:"Unknown"},400)};
