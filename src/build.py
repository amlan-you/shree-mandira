import sys
mode = sys.argv[1] if len(sys.argv) > 1 else 'local'
journey = len(sys.argv) > 2 and sys.argv[2] == 'journey'
explore = len(sys.argv) > 2 and sys.argv[2] in ('explore', 'journey')
t = open('page.tpl.html').read()
if explore:
    import explore_tpl; t = explore_tpl.adapt(t)
if journey:
    import journey_tpl; t = journey_tpl.adapt(t)
bvh = './vendor/three-mesh-bvh.module.js' if mode == 'local' else 'https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.5.24/build/index.module.js'
t = t.replace('"three/addons/":"__ADDONS__"', '"three/addons/":"__ADDONS__","three-mesh-bvh":"' + bvh + '"')
if mode == 'local': th, ad = './three/build/three.module.js', './three/examples/jsm/'
else: th, ad = 'https://cdn.jsdelivr.net/npm/three@0.147.0/build/three.module.js', 'https://cdn.jsdelivr.net/npm/three@0.147.0/examples/jsm/'
t = t.replace('__THREE__', th).replace('__ADDONS__', ad).replace('__PLAN__', open('plan.min.json').read()).replace('__GLB__', open('/home/claude/tmodel/temple.b64').read().strip()).replace('__STATUES__', open('statues.json').read()).replace('__PEOPLE_DATA__', open('people.json').read()).replace('__PHOTOS__', '{}').replace('__SG__', open('sg.json').read()).replace('__APP__', open('app.js').read().replace('__TREES__', open('trees.js').read()).replace('__GROUND__', open('ground.js').read()).replace('__EXPLORE_IMPORT__', "import { computeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';" if explore else '').replace('__EXPLORE__', (open('explore.js').read() + ('\n' + __import__('journey_tpl').code() if journey else '')) if explore else '').replace('__PEOPLE__', open('people.js').read()).replace('__HOLLOW__', open('hollow.js').read()).replace('__VIMANA__', "import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';\n" + open('vimana.body.js').read()))
open((('journey' if journey else 'explore') if explore else 'index') + '.html' if mode == 'local' else (('journey_publish.html' if journey else 'explore_publish.html') if explore else 'publish.html'), 'w').write(t); print(mode, len(t))
