const url='https://www.huduser.gov/socds/permits/report?counties%5B0%5D=12003&counties%5B1%5D=12011&geography=states&periods=monthlyP&report%5B0%5D=all_county_jurisdictions&series%5B0%5D=6&series%5B1%5D=1&series%5B2%5D=5&states%5B0%5D=12&years%5B0%5D=2026&years%5B1%5D=2025'
const origin='https://www.huduser.gov'
async function report(){
 const jar=new Map()
 async function request(path,opts={},depth=0){
  if(depth>5||new URL(path).origin!==origin)throw Error('redirect')
  const r=await fetch(path,{...opts,signal:AbortSignal.timeout(9000),redirect:'manual',headers:{Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),Referer:url}})
  for(const c of r.headers.getSetCookie()){
   const s=c.split(';')[0],i=s.indexOf('=');jar.set(s.slice(0,i),s.slice(i+1))
  }
  if([301,302,303].includes(r.status))return request(new URL(r.headers.get('location'),path).href,{},depth+1)
  if(!r.ok)throw Error('HUD unavailable')
  return r.text()
 }
 let html=await request(url)
 if(html.includes('terms-accept')){
  if(process.env.HUD_TERMS_ACCEPTED!=='true')throw Error('Review HUD terms before enabling refresh')
  const token=html.match(/name=["']_token["']\s+value=["']([^"']+)/)?.[1]
  if(!token)throw Error('form')
  await request(origin+'/socds/permits/terms-accept',{method:'POST',body:new URLSearchParams({_token:token})})
  html=await request(url)
 }
 return html
}
function parse(html){
 const data={}
 let name,year
 for(const match of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
  const cells=Array.from(match[1].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi),m=>m[1].replace(/<[^>]*>|&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim())
  const loc=cells.find(x=>/, FL \((Baker|Broward) County\)/i.test(x))
  if(loc){name=loc.split(', FL')[0];data[name]=[];year=null}
  if(!name)continue
  const y=cells.join(' ').match(/Jan\.?\s*(202[56])/i)
  if(y){year=Number(y[1]);continue}
  if(!year||cells.length!==14)continue
  const k=[/^Total Units$/i,/^Units in Single Family/i,/^Units in All Multifamily/i].findIndex(re=>re.test(cells[0]))
  if(k<0)continue
  const values=cells.slice(1).map(x=>/^\d+$/.test(x.replace(/,/g,''))?Number(x.replace(/,/g,'')):NaN)
  if(!values.every(Number.isSafeInteger)||values.pop()!==values.reduce((a,b)=>a+b,0))throw Error('totals')
  values.forEach((v,i)=>{(data[name][(year-2025)*12+i]??=[])[k]=v})
 }
 if(Object.keys(data).length!==33)throw Error('coverage')
 for(const a of Object.values(data)){
  if(a.length!==24)throw Error('months')
  for(const row of a)if(!row||row[0]!==row[1]+row[2])throw Error('units')
 }
 return data
}
module.exports=async(req,res)=>{
 try{
  const data=parse(await report())
  res.setHeader('Cache-Control','public, s-maxage=21600, stale-while-revalidate=3600')
  res.json({data,checked:new Date().toISOString()})
 }catch(e){res.status(503).json({error:e.message.startsWith('Review')?e.message:'HUD report unavailable or incomplete'})}
}
