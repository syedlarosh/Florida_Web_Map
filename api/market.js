const {getCache,waitUntil}=require('@vercel/functions')
const {gzipSync,gunzipSync}=require('node:zlib')
const {createHash}=require('node:crypto')
const {Readable}=require('node:stream')
const {createInterface}=require('node:readline')
const root='https://econdata.s3-us-west-2.amazonaws.com/Reports/Core/RDC_Inventory_Core_Metrics_Zip'
const fields=['active_listing_count','median_listing_price','median_days_on_market','new_listing_count','pending_listing_count','median_listing_price_per_square_foot','total_listing_count'].flatMap(k=>[k,k+'_yy']).concat('quality_flag')
const key='fl-market-v1-'+(process.env.VERCEL_PROJECT_ID||'atlas')+'-'
const ttl=60*86400
const pack=obj=>gzipSync(JSON.stringify(obj)).toString('base64')
const unpack=s=>JSON.parse(gunzipSync(Buffer.from(s,'base64')))
const pending=new Map()
async function parse(body){
 const names={},months={}
 let keys
 for await(const line of createInterface({input:Readable.fromWeb(body),crlfDelay:Infinity})){
  if(!keys){
   const header=line.replace(/^\uFEFF/,'').replaceAll('"','').trim().toLowerCase().split(',')
   keys=['month_date_yyyymm','postal_code','zip_name',...fields].map(h=>header.indexOf(h))
   if(keys.includes(-1))throw Error('Source columns changed')
   continue
  }
  if(!/,\s*fl"?,/i.test(line))continue
  const cells=line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x=>x.replace(/^"|"$/g,'').trim())
  const [month,zip,name,...nums]=keys.map(i=>cells[i])
  if(!/,\s*fl$/i.test(name))continue
  if(!/^20\d\d(0[1-9]|1[0-2])$/.test(month)||!/^3[234]\d{3}$/.test(zip))throw Error('Invalid geography or month')
  const values=nums.map(x=>x===''?null:Number(x))
  if(values.some(x=>x!==null&&!Number.isFinite(x)))throw Error('Invalid metric')
  names[zip]=name.replace(/,\s*fl$/i,'').replace(/[^a-zA-Z .'-]/g,'').replace(/\b[a-z]/g,c=>c.toUpperCase())
  ;(months[month]??={})[zip]=values
 }
 const dates=Object.keys(months).sort()
 if(!dates.length||dates.some(d=>Object.keys(months[d]).length<650||Object.values(months[d]).filter(v=>v[0]!=null&&v[2]!=null).length<500))throw Error('Incomplete source')
 return {names,months,dates}
}
async function refresh(kind,cache,old){
 const history=kind==='history'
 const response=await fetch(root+(history?'_History':'')+'.csv',{headers:old?.etag?{'If-None-Match':old.etag}:{},signal:AbortSignal.timeout(history?240000:30000)})
 const checked=Date.now()
 let next
 if(response.status===304&&old)next={...old,checked}
 else {
  if(!response.ok)throw Error('Source returned '+response.status)
  const {names,months,dates}=await parse(response.body)
  if(dates.at(-1)<(old?.dates.at(-1)||'202611')||(!history&&dates.length!==1))throw Error('Regressed or invalid release')
  next={dates,checked,etag:response.headers.get('etag'),modified:response.headers.get('last-modified')}
  if(!history)Object.assign(next,{names,months})
  else {
   if(dates[0]>'201607'||dates.some((d,i)=>i&&+d-+dates[i-1]!==1&&!(d.endsWith('01')&&+d-+dates[i-1]===89)))throw Error('History gap')
   next.parts={}
   for(const year of new Set(dates.map(x=>x.slice(0,4)))){
    const part=pack({names,months:Object.fromEntries(dates.filter(d=>d.startsWith(year)).map(d=>[d,months[d]]))})
    const version=createHash('sha256').update(part).digest('hex').slice(0,20)
    if(version!==old?.parts?.[year]||!await cache.get(key+version))await cache.set(key+version,part,{ttl})
    if(!await cache.get(key+version))throw Error('History cache unavailable')
    next.parts[year]=version
   }
  }
 }
 await cache.set(key+kind,next,{ttl})
 return next
}
function sync(kind,cache,old){
 if(!pending.has(kind))pending.set(kind,refresh(kind,cache,old).finally(()=>pending.delete(kind)))
 return pending.get(kind)
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 const manual=req.method==='POST'&&req.headers['x-market-refresh']==='1'
 if(req.method!=='GET'&&!manual)return res.status(405).end()
 try{
 const cache=getCache(),year=req.query?.year
 const hist=await cache.get(key+'history')
 if(year!==undefined){
  if(!/^20\d\d$/.test(year)||!hist?.parts[year])return res.status(404).json({error:'Year unavailable'})
  const part=await cache.get(key+hist.parts[year])
  if(!part){await cache.delete(key+'history');return res.status(503).json({error:'History rebuilding'})}
  return res.json({...unpack(part),version:hist.parts[year]})
 }
 const cron=req.headers['user-agent']==='vercel-cron/1.0'&&(!process.env.CRON_SECRET||req.headers.authorization==='Bearer '+process.env.CRON_SECRET)
 if(cron)waitUntil(require("./permits").refresh().catch(()=>{}))
 let current=await cache.get(key+'current'),stale=false
 if(manual||!current||Date.now()-current.checked>3600000){
  try{current=await sync('current',cache,current)}catch(err){console.warn('Market refresh',err.message);stale=true}
 }
 let info=hist
 if(manual||!hist||Date.now()-hist.checked>86400000||(cron&&Date.now()-hist.checked>3600000)){
  const task=sync('history',cache,hist).catch(err=>{console.warn('History refresh',err.message);return hist})
  if(cron||manual)info=await task
  else waitUntil(task)
 }
 if(!current)return res.status(503).json({error:'Current release unavailable'})
 return res.json({current,stale,history:info||null,historyFailed:manual&&info===hist})
 }catch(err){console.warn('Market API',err.message);return res.status(503).json({error:'Market data temporarily unavailable'})}
}
