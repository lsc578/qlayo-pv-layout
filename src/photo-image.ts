import {useEffect,useState} from 'react';

/** Keep the portable data URL in the project and use a short object URL in the browser. */
export function usePhotoImageSource(dataUrl?:string,file?:Blob){
 const [image,setImage]=useState<{dataUrl:string;source:string}>();
 useEffect(()=>{
  if(!dataUrl)return;
  let blob=file;
  try{blob??=photoBlob(dataUrl);}catch{return;}
  const source=URL.createObjectURL(blob);
  setImage({dataUrl,source});
  return()=>URL.revokeObjectURL(source);
 },[dataUrl,file]);
 return image?.dataUrl===dataUrl?image?.source:undefined;
}

function photoBlob(url:string){
 const separator=url.indexOf(','),type=url.slice(5,url.indexOf(';'));
 const parts:Uint8Array<ArrayBuffer>[]=[];
 // Decode on base64 quartet boundaries to avoid an extra full-size binary string.
 for(let offset=separator+1;offset<url.length;offset+=65536){
  const binary=atob(url.slice(offset,offset+65536));
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  parts.push(bytes);
 }
 return new Blob(parts,{type});
}
