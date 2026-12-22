// Assemble the exact static script for the Vercel production build.
const fs = require('node:fs')
const {gunzipSync} = require('node:zlib')
fs.mkdirSync('dist', {recursive:true})
for(const file of ['index.html','Florida (1).html','style.css','logo.png']){
  fs.copyFileSync(file,'dist/'+file)
}
const source=fs.readFileSync('script.js','utf8')
const js=source.replace(/__INLINE_(zip|inventory|permits)__/g,(_,id)=>{
  const names=fs.readdirSync('data').filter(f=>f.startsWith(id+'.')).sort()
  const bytes=Buffer.concat(names.map(name=>fs.readFileSync('data/'+name)))
  return id==='inventory'?bytes.toString('base64'):gunzipSync(bytes).toString('utf8')
})
new Function(js)
fs.writeFileSync('dist/script.js',js)
