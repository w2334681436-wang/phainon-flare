import { build } from 'esbuild';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const dev = process.argv.includes('--test');
const read = (f) => fs.readFileSync(f, 'utf8');
const { outputFiles } = await build({
  entryPoints: ['src/index.js'],
  bundle: true,
  loader: { '.png': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl', '.webm': 'dataurl' },
  write: false,
  format: 'iife',
  target: 'es2020',
  charset: 'utf8',
  minify: !dev,
  legalComments: 'none',
  define: { __TEST__: String(dev) },
});
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = read('src/ui.css').replace(
  /@art:([a-z-]+)@/g,
  (_, n) => 'data:image/webp;base64,' + fs.readFileSync('art/' + n + '.webp').toString('base64'),
);
const boot=dev?js:read('src/landscape.js')+`
if(window === window.top && !navigator.userAgent.includes('FlareShell/') &&
   (navigator.maxTouchPoints>0 || innerHeight>innerWidth)) {
  mountWideGame();
} else {
  ${js}
}
`;
const template = read('src/template.html')
  .replace('/*STYLE*/', () => css)
  .replace('/*SCRIPT*/', () => boot);
const page=template + '\n<!--\n' + read('node_modules/three/LICENSE') + '\n-->\n';
const version=read('app/AndroidManifest.xml').match(/android:versionCode="(\d+)"/)[1];
const core=page+'<!--FLARE-SOLAR/'+version+'/';
const sha=createHash('sha256').update(core).digest('hex');
fs.writeFileSync(dev?'test.html':'Flare.html',dev?page:core+sha+'-->\n');
