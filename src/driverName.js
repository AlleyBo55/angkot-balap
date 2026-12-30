// Match the leaderboard's nickname rules at both ends of a room.
export function driverName(value){
 if(typeof value!=='string')return ''
 const name=value.normalize('NFKC').trim().replace(/ +/g,' ')
 return /^[\p{L}\p{N}][\p{L}\p{N} ._'’-]{0,19}$/u.test(name)?name:''
}
