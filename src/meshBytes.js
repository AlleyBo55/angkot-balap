// Decode directly where available. Uint8Array.from(string, fn) otherwise
// builds an intermediate iterator of boxed characters for every mesh.
export function meshBytes(encoded){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
 const data=atob(encoded),bytes=new Uint8Array(data.length)
 for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
 return bytes
}
