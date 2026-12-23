// Run with Node 24 and HUD_TERMS_ACCEPTED=true only after accepting HUD's terms.
const fs=require('node:fs')
const path=require('node:path')
const {report,parse}=require('../api/permits')
const file=path.join(__dirname,'../reports/florida-permits.json')
async function run(){
 if(process.env.HUD_TERMS_ACCEPTED!=='true')throw Error('Review and accept HUD terms first')
 const old=JSON.parse(fs.readFileSync(file))
 const fresh=process.argv[2]?parse(fs.readFileSync(process.argv[2],'utf8')):await report(Math.max(2026,new Date().getUTCFullYear()))
 if(fresh.latest<old.latest||fresh.lastYear<old.lastYear||Object.keys(old.data).some(k=>!fresh.data[k]))throw Error('Incomplete or older report')
 if(fresh.lastYear===old.lastYear&&Object.keys(fresh.data).length===Object.keys(old.data).length&&Object.keys(old.data).every(k=>JSON.stringify(old.data[k])===JSON.stringify(fresh.data[k]))){console.log('No changes');return}
 fs.writeFileSync(file,JSON.stringify(fresh))
 console.log('Updated',fresh.latest,Object.keys(fresh.data).length)
}
run().catch(e=>{console.error(e.message.slice(0,70));process.exitCode=1})
