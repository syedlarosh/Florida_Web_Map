const url='https://www.huduser.gov/socds/permits/report?geography=states&states%5B%5D=12&counties%5B%5D=12001&counties%5B%5D=12003&counties%5B%5D=12005&counties%5B%5D=12007&counties%5B%5D=12009&counties%5B%5D=12011&counties%5B%5D=12013&counties%5B%5D=12015&counties%5B%5D=12017&counties%5B%5D=12019&counties%5B%5D=12021&counties%5B%5D=12023&counties%5B%5D=12027&counties%5B%5D=12029&counties%5B%5D=12031&counties%5B%5D=12033&counties%5B%5D=12035&counties%5B%5D=12037&counties%5B%5D=12039&counties%5B%5D=12041&counties%5B%5D=12043&counties%5B%5D=12045&counties%5B%5D=12047&counties%5B%5D=12049&counties%5B%5D=12051&counties%5B%5D=12053&counties%5B%5D=12055&counties%5B%5D=12057&counties%5B%5D=12059&counties%5B%5D=12061&counties%5B%5D=12063&counties%5B%5D=12065&counties%5B%5D=12067&counties%5B%5D=12069&counties%5B%5D=12071&counties%5B%5D=12073&counties%5B%5D=12075&counties%5B%5D=12077&counties%5B%5D=12079&counties%5B%5D=12081&counties%5B%5D=12083&counties%5B%5D=12085&counties%5B%5D=12086&counties%5B%5D=12087&counties%5B%5D=12089&counties%5B%5D=12091&counties%5B%5D=12093&counties%5B%5D=12095&counties%5B%5D=12097&counties%5B%5D=12099&counties%5B%5D=12101&counties%5B%5D=12103&counties%5B%5D=12105&counties%5B%5D=12107&counties%5B%5D=12113&counties%5B%5D=12115&counties%5B%5D=12117&counties%5B%5D=12109&counties%5B%5D=12111&counties%5B%5D=12119&counties%5B%5D=12121&counties%5B%5D=12123&counties%5B%5D=12125&counties%5B%5D=12127&counties%5B%5D=12129&counties%5B%5D=12131&counties%5B%5D=12133&report%5B%5D=all_county_jurisdictions&sum_counties_name=&periods=monthlyP&years%5B%5D=2026&years%5B%5D=2025&series%5B%5D=6&series%5B%5D=1&series%5B%5D=5'
const initial=require('../reports/florida-permits.json')
const origin='https://www.huduser.gov'
const key='socds-fl-2025-v3-'+(process.env.VERCEL_PROJECT_ID||'gis')
function reportURL(year){
 const u=new URL(url)
 u.searchParams.delete('years[]')
 for(let y=year;y>=2025;y--)u.searchParams.append('years[]',y)
 return u.href
}
async function report(year){
 const target=reportURL(year),jar=new Map(),signal=AbortSignal.timeout(140000)
 async function request(path,opts={},depth=0){
  if(depth>6||new URL(path).origin!==origin)throw Error('redirect')
  const r=await fetch(path,{...opts,signal,redirect:'manual',headers:{Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),Referer:opts.method==='POST'?origin+'/socds/permits/terms-popup':target}})
  for(const c of r.headers.getSetCookie()){
   const s=c.split(';')[0],i=s.indexOf('=');jar.set(s.slice(0,i),s.slice(i+1))
  }
  if([301,302,303].includes(r.status))return request(new URL(r.headers.get('location'),path).href,{},depth+1)
  if(r.status!==200)throw Error('HUD '+r.status)
  return r.text()
 }
 let page=await request(target)
 if(page.includes('terms-accept')){
  if(process.env.HUD_TERMS_ACCEPTED!=='true')throw Error('HUD terms required')
  const token=page.match(/name=["']_token["']\s+value=["']([^"']+)/)?.[1]
  if(!token)throw Error('HUD form')
  page=await request(origin+'/socds/permits/terms-accept',{method:'POST',body:new URLSearchParams({_token:token})})
  if(!page.includes('data-reports='))page=await request(target)
 }
 return parse(page)
}
function parse(page){
 const raw=page.match(/data-reports="([^"]+)"/)?.[1]
 if(!raw)throw Error('Missing report')
 const model=JSON.parse(raw.replaceAll('&quot;','"').replaceAll('&#039;',"'").replaceAll('&amp;','&'))
 const areas=Object.entries(model.jurisdictions)
 const data={},counties=new Set(),dates=new Set()
 for(const [code,p] of areas){
  const name=p.title.split(', FL (')[0]
  if(!/^12\d{9}$/.test(code)||!name||Object.hasOwn(data,name))throw Error('HUD identifier')
  counties.add(code.slice(0,5))
  const rows=[]
  for(const y of Object.keys(p.rows).sort()){
   if(!/^20\d\d$/.test(y)||+y<2025)continue
   const year=p.rows[y]
   for(let m=1;m<=12;m++){
    const a=['Total Units','Units in Single Family','Units in All Multifamily'].map(k=>{
     const value=String(year[k]?.[m+'.0']).replaceAll(',','')
     if(!/^\d+$/.test(String(value)))throw Error('HUD value')
     return Number(value)
    })
    if(a[0]!==a[1]+a[2])throw Error('HUD total')
    rows[(+y-2025)*12+m-1]=a
    if(a[0]>0)dates.add(y+String(m).padStart(2,'0'))
   }
  }
  data[name]=rows
 }
 const n=Object.values(data)[0]?.length
 if(counties.size!==67||areas.length<377||!n||n<24||!dates.size)throw Error('HUD coverage')
 for(const r of Object.values(data))if(r.length!==n||r.includes(undefined))throw Error('HUD months')
 return {data,checked:Date.now(),latest:[...dates].sort().at(-1),lastYear:2024+n/12,source:'HUD SOCDS'}
}
function valid(snapshot,baseline){
 const n=snapshot.lastYear
 return Number.isInteger(n)&&n>=baseline.lastYear&&n<=2100&&snapshot.latest>=baseline.latest&&Number.isFinite(snapshot.checked)&&Object.keys(initial.data).every(k=>{
  const rows=snapshot.data[k]
  return Array.isArray(rows)&&rows.length===12*(n-2024)&&rows.every(v=>Array.isArray(v)&&v.length===3&&v.every(x=>Number.isSafeInteger(x)&&x>=0)&&v[0]===v[1]+v[2])
 })
}
let running
async function refresh(){
 const cache=require('@vercel/functions').getCache()
 const old=await cache.get(key)
 if(old&&Date.now()-(old.retrieved||old.checked)<6*3600000)return old
 try{
 const fresh=await report(Math.max(2026,new Date().getUTCFullYear()))
 if(!valid(fresh,old||initial))throw Error('Older or incomplete HUD report')
 await cache.set(key,fresh,{ttl:60*86400})
 return fresh
 }catch(error){
 console.warn('SOCDS',error.message.slice(0,45))
 let best=old||initial
 try{
  const r=await fetch('https://raw.githubusercontent.com/syedlarosh/Florida_Web_Map/main/reports/florida-permits.json',{signal:AbortSignal.timeout(15000)})
  if(!r.ok)throw Error('Snapshot unavailable')
  const snapshot=await r.json()
  if(valid(snapshot,best)&&snapshot.checked>=best.checked)best={...snapshot,source:'HUD snapshot'}
 }catch{}
 const fallback={...best,source:'HUD snapshot',retrieved:Date.now(),stale:true}
 await cache.set(key,fallback,{ttl:60*86400})
 return fallback
 }
}
module.exports=async(req,res)=>{
 try{
 running??=refresh().finally(()=>running=null)
 const result=await running
 res.setHeader('Cache-Control','public,s-maxage=900')
 res.json(result)
 }catch(err){res.status(503).json({error:'HUD report unavailable or incomplete'})}
}
module.exports.refresh=refresh
module.exports.parse=parse

module.exports.report=report
