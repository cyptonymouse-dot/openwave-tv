// Run "node scripts/index-sources.cjs" when the bundled playlists change.
// Index only identifiers. Stream URLs and VLC options always come from the playlists.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'../playlists');
const output = path.join(root,'source-index.json');
const index = {};
for (const dir of ['', 'categories/']) {
  for (const file of fs.readdirSync(path.join(root,dir)).sort()) {
    if (!/^[a-z]+\.m3u$/.test(file)) continue;
    const text = fs.readFileSync(path.join(root,dir,file),'utf8');
    const ids = Array.from(text.matchAll(/^#EXTINF:.*?\btvg-id="([^"\r\n]+)"/gm), m => m[1]);
    index[dir+file] = [...new Set(ids)].sort();
  }
}
const content = JSON.stringify(index,null,1)+'\n';
if (process.argv.includes('--check')) {
  if (fs.readFileSync(output,'utf8') !== content) {
    throw Error('Playlist index is stale. Run node scripts/index-sources.cjs');
  }
} else {
  fs.writeFileSync(output,content);
}
