/** 提取已有底衣的绑姿、骨重与面片，供 Blender 量体裁衣。根目录执行 node scripts/walk/blender/npc_forms.cjs 输出目录 [men] */
const fs = require('node:fs'), path = require('node:path'), z = require('node:zlib');
const req = require('node:module').createRequire(path.resolve('package.json'));
const code = req('esbuild').buildSync({ entryPoints:['src/lib/timeline/walk-kit.ts'], bundle:true,
  format:'cjs',platform:'node',write:false,define:{'import.meta.env.BASE_URL':'"/"'} }).outputFiles[0].text;
const kit = { exports:{} };
new Function('module','exports','require',code)(kit,kit.exports,req);
const dest = process.argv[2];
fs.mkdirSync(dest,{recursive:true});
const men = process.argv[3] === 'men';
const china = ['han','jin','tang','song','yuan','ming'];
const qing = men ? ['pao','ma','duan'] : ['ao','qi'];
for (const era of [...china,...qing,...(men ? ['short'] : [])]) {
  const key = era === 'short' ? 'people/man-npc-duan' : qing.includes(era) ? 'qing/'+era : 'people/'+(men ? 'man-' : 'woman-')+era;
  const raw = z.gunzipSync(fs.readFileSync('public/walk/'+key+'.bin'));
  const parts = kit.exports.readKit(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength)).parts;
  const data = {};
  for (const part of ['body','body~far']) {
    const g=parts[part];
    data[part]={index:Array.from(g.index.array)};
    for (const attr of ['position','bone','load']) data[part][attr]=Array.from(g.getAttribute(attr).array);
  }
  fs.writeFileSync(path.join(dest,(men ? 'man-' : '')+era+'.json'),JSON.stringify(data));
}
