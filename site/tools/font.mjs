// node tools/font.mjs <folder with Pretendard woff2 files>
import sf from 'subset-font';import fs from 'fs';let t='’×';for(let i=32;i<127;i++)t+=String.fromCharCode(i);
for(const[w,n]of[['Medium',500],['Bold',700]])fs.writeFileSync(`src/p${n}.woff2`,await sf(fs.readFileSync(`${process.argv[2]}/Pretendard-${w}.woff2`),t,{targetFormat:'woff2'}));
