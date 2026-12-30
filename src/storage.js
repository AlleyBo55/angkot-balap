// A standalone file or a browser with disabled storage can still run a race.
const memory=new Map()
export const storage={
 getItem(key){
   if(memory.has(key))return memory.get(key)
   try{return localStorage.getItem('angkot:'+key)}catch{return null}
 },
 removeItem(key){
   memory.set(key,null)
   try{localStorage.removeItem('angkot:'+key)}catch{}
 },
 setItem(key,value){
   memory.set(key,String(value))
   try{localStorage.setItem('angkot:'+key,String(value))}catch{}
 }
}
