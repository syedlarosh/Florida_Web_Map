const url='https://www.huduser.gov/socds/permits/report?geography=states&states%5B%5D=12&counties%5B%5D=12001&counties%5B%5D=12003&counties%5B%5D=12005&counties%5B%5D=12007&counties%5B%5D=12009&counties%5B%5D=12011&counties%5B%5D=12013&counties%5B%5D=12015&counties%5B%5D=12017&counties%5B%5D=12019&counties%5B%5D=12021&counties%5B%5D=12023&counties%5B%5D=12027&counties%5B%5D=12029&counties%5B%5D=12031&counties%5B%5D=12033&counties%5B%5D=12035&counties%5B%5D=12037&counties%5B%5D=12039&counties%5B%5D=12041&counties%5B%5D=12043&counties%5B%5D=12045&counties%5B%5D=12047&counties%5B%5D=12049&counties%5B%5D=12051&counties%5B%5D=12053&counties%5B%5D=12055&counties%5B%5D=12057&counties%5B%5D=12059&counties%5B%5D=12061&counties%5B%5D=12063&counties%5B%5D=12065&counties%5B%5D=12067&counties%5B%5D=12069&counties%5B%5D=12071&counties%5B%5D=12073&counties%5B%5D=12075&counties%5B%5D=12077&counties%5B%5D=12079&counties%5B%5D=12081&counties%5B%5D=12083&counties%5B%5D=12085&counties%5B%5D=12086&counties%5B%5D=12087&counties%5B%5D=12089&counties%5B%5D=12091&counties%5B%5D=12093&counties%5B%5D=12095&counties%5B%5D=12097&counties%5B%5D=12099&counties%5B%5D=12101&counties%5B%5D=12103&counties%5B%5D=12105&counties%5B%5D=12107&counties%5B%5D=12113&counties%5B%5D=12115&counties%5B%5D=12117&counties%5B%5D=12109&counties%5B%5D=12111&counties%5B%5D=12119&counties%5B%5D=12121&counties%5B%5D=12123&counties%5B%5D=12125&counties%5B%5D=12127&counties%5B%5D=12129&counties%5B%5D=12131&counties%5B%5D=12133&report%5B%5D=all_county_jurisdictions&sum_counties_name=&periods=monthlyP&years%5B%5D=2026&years%5B%5D=2025&series%5B%5D=6&series%5B%5D=1&series%5B%5D=5'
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
  const loc=cells.find(x=>/, FL \([^()]+ County\)/i.test(x))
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
 if(Object.keys(data).length!==377)throw Error('coverage')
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
