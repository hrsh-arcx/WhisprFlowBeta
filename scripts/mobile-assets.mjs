import {deflateSync} from "node:zlib";
import {mkdir,writeFile} from "node:fs/promises";
import {dirname} from "node:path";
function crc32(bytes){
  let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  return (crc^0xffffffff)>>>0;
}
function chunk(name,data){
  const type=Buffer.from(name),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([type,data])));
  return Buffer.concat([length,type,data,crc]);
}
export async function writeBrandIcon(filename,size){
  const pixels=Buffer.alloc((size*4+1)*size),bars=[[18,27,4,10],[26,20,4,24],[34,14,4,36],[42,23,4,18]];
  const capsule=(x,y,[left,top,width,height])=>{
    const cx=left+width/2,cy=Math.max(top+width/2,Math.min(top+height-width/2,y));
    return (x-cx)**2+(y-cy)**2<=(width/2)**2;
  };
  for(let y=0;y<size;y++){const row=y*(size*4+1);for(let x=0;x<size;x++){
    const ink=bars.some(bar=>capsule((x+.5)*64/size,(y+.5)*64/size,bar));
    const color=ink?[255,251,245,255]:[19,34,56,255];for(let c=0;c<4;c++)pixels[row+1+x*4+c]=color[c];
  }}
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=6;
  await mkdir(dirname(filename),{recursive:true});await writeFile(filename,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",deflateSync(pixels)),chunk("IEND",Buffer.alloc(0))]));
}
