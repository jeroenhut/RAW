import json, subprocess, re
css = open('src/base.css').read()
body = open('src/body.html').read()
app = open('src/app1.js').read() + open('src/app2.js').read() + open('src/app3.js').read()
model = open('model.js').read()
valid = subprocess.check_output(['node', '-e', "const M=require('./model.js'); const v=M.validation(); v.nta=v.nta.map(r=>({t:r.t,p:r.p,rvo:+r.rvo.toFixed(1),model:+r.model.toFixed(1)})); v.cbs=v.cbs.map(r=>Object.assign({},r,{model:Math.round(r.model),min:Math.round(r.min),max:Math.round(r.max)})); v.mc.forEach(m=>m.items.forEach(i=>i.model=Math.round(i.model))); process.stdout.write(JSON.stringify(v));"]).decode()
head = '''<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>RAW – Rekenmodel aardgasvrije woning</title>
<meta name="description" content="RAW rekent per uur een heel jaar door wat een woning nodig heeft om van het gas af te gaan: isolatie, warmtepomp, energierekening, netimpact, thuisbatterij en hitte in de zomer.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
'''
cdn = '''<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/d3-sankey@0.12.3/dist/d3-sankey.min.js"></script>
'''
def page(scripts):
    return head + css + '</style>\n</head>\n<body>\n' + body + scripts + '<script>\n' + model + '\n</script>\n<script>window.GAS_VALID = ' + valid + ';</script>\n<script>\n' + app + '</script>\n</body>\n</html>\n'
open('index.html', 'w').write(page(cdn))
local = '<script src="node_modules/d3/dist/d3.min.js"></script>\n<script src="node_modules/d3-sankey/dist/d3-sankey.min.js"></script>\n'
t = page(local)
t = re.sub(r'<link[^>]*fonts\.googleapis[^>]*>\n', '', t)
t = re.sub(r'<link rel="preconnect"[^>]*>\n', '', t)
open('test.html', 'w').write(t)
print('ok', len(page(cdn)) // 1024, 'kB; validatie', len(valid), 'tekens')
