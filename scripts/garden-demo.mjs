import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { mkdir, writeFile } from 'node:fs/promises'

const result = await build({
  configFile: false,
  envFile: false,
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': '"production"',
    'import.meta.env.VITE_USE_DEMO_DATA': '"true"',
    'import.meta.env.VITE_API_URL': '""',
  },
  build: {
    write: false,
    lib: { entry: 'scripts/garden-demo.tsx', name: 'BunayGarden', formats: ['iife'] },
    cssCodeSplit: false,
  },
})
const output = [result].flat()[0].output
const js = output.find(f => f.type === 'chunk').code
const css = output.find(f => f.fileName.endsWith('.css')).source
if (js.split('data:image/webp').length < 11 || js.includes('</script>')) throw Error('Check standalone build')
const html = `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>بستاني | بُنَيّ</title><style>
*{box-sizing:border-box}body{margin:0;font-family:Tahoma,system-ui,sans-serif}button{font:inherit}a{color:inherit;text-decoration:none}
img{max-width:100%;display:block}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
${css}</style><div id="root"></div><script>${js}</script></html>`
await mkdir('dist-demo', {recursive:true})
await writeFile('dist-demo/Bunay-Garden.html', html)
console.log('Guest preview ready in dist-demo/Bunay-Garden.html')
