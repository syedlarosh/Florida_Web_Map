const SHEET_ID = process.env.FL_GIS_SHEET_ID;
const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json`;

const fallback = process.env.FL_GIS_FALLBACK;

async function fetchPasswordFromSheet() {
    try {
        const response = await fetch(SHEET_URL,{signal:AbortSignal.timeout(18000)});
        const text = await response.text();
        
        const jsonStart = text.indexOf('{');
        const jsonEnd = text.lastIndexOf('}');
        
        if (jsonStart === -1 || jsonEnd === -1) throw new Error("Could not find JSON");
        
        const jsonStr = text.substring(jsonStart, jsonEnd + 1);
        const data = JSON.parse(jsonStr);

        if (data.table && data.table.rows && data.table.rows.length > 0) {
            for (let r = 0; r < data.table.rows.length; r++) {
                const row = data.table.rows[r];
                if (row.c && row.c.length > 0) {
                    for (let c = 0; c < row.c.length; c++) {
                        const cell = row.c[c];
                        if (cell && cell.v != null) {
                            const val = String(cell.v).trim();
                            if (val.toLowerCase() !== "password" && val !== "") {
                                return val;
                            }
                        }
                    }
                }
            }
        }
    } catch (err) {
    }
}


const {randomBytes,createHmac}=require('node:crypto')
const {getCache}=require('@vercel/functions')
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 if(req.method!=='POST')return res.status(405).end()
 const token=(req.headers.cookie||'').match(/(?:^|; *)fl_session=([a-f0-9]{64})(?:;|$)/)
 const password=req.body?.password
 if(!password&&!token)return res.json({ok:false})
 const correct=(SHEET_ID?await fetchPasswordFromSheet():null)||fallback
 if(!correct)return res.status(503).json({ok:false})
 const cache=getCache()
 const proof=t=>createHmac('sha256',t).update(correct).digest('hex')
 const key=t=>'fl-login-'+(process.env.VERCEL_PROJECT_ID||'atlas')+'-'+t
 if(!password)return res.json({ok:await cache.get(key(token[1]))===proof(token[1])})
 if(typeof password!=='string'||correct!==password)return res.json({ok:false})
 const ttl=req.body.remember?2592000:0,t=randomBytes(32).toString('hex')
 if(ttl)await cache.set(key(t),proof(t),{ttl})
 res.setHeader('Set-Cookie','fl_session='+t+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+ttl)
 res.json({ok:true})
}
