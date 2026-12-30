// Inspect staged blobs, including forced adds. Never echo matching file contents.
import {execFileSync} from 'node:child_process'
import {TextDecoder} from 'node:util'

const git=(args,options={})=>execFileSync('git',args,{maxBuffer:96*1024*1024,...options})
const list=args=>git(args).toString().split('\0').filter(Boolean)
const ignored=new Set(list(['ls-files','--cached','--ignored','--exclude-from=.gitignore','-z']))
const entries=list(['ls-files','--stage','-z']).map(item=>{
 const [mode,id,stage]=item.slice(0,item.indexOf('\t')).split(' ')
 return {mode,id,stage,path:item.slice(item.indexOf('\t')+1)}
})
const allowed=/^(?:\.env\.example|\.gitignore|\.gitattributes|LICENSE|Dockerfile\.multiplayer(?:\.dockerignore)?|.+\.(?:css|html|[mc]?js|json|md|py|ql|sql|svg|txt|webmanifest|ya?ml))$/
const blocked=/(^|\/)(?:\.env[^/]*|\.openai|\.git|\.tools|node_modules|dist|build|play|bin|coverage|__pycache__|\.venv[^/]*)(?:\/|$)/i
const suspicious=[
 /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
 /(?:https?|postgres(?:ql)?|mongodb(?:\+srv)?|redis):\/\/[^/\s@]+:[^/\s@]+@/i,
 /(?:^|[\s="'(])(?:\/(?:Users|home)\/[^/\s]+\/|[A-Z]:\\Users\\[^\\]+\\)/im,
 /(?:^|[\s"'])(?:gh[pousr]_[\da-zA-Z]{32,}|github_pat_[\w]{32,}|AIza[\w-]{35})(?![\w-])/,
 /(?:RADIO_KEY(?:_HASH)?|DATABASE_URL)\s*[:=]\s*["']?(?:[0-9a-f]{64}|postgres(?:ql)?:\/\/)/i
]
const reject=(path,reason)=>{
 console.error(JSON.stringify(path)+' — '+reason)
 process.exitCode=1
}
const decoder=new TextDecoder('utf-8',{fatal:true})
for(const {path,mode,stage} of entries){
 if(!/^100(?:644|755)$/.test(mode)||stage!=='0'||ignored.has(path)||!allowed.test(path)||
   (blocked.test(path)&&path!=='.env.example')||/[\x00-\x1f]/.test(path))reject(path,'unexpected file or index state')
}
if(process.exitCode)process.exit(1)
const data=git(['cat-file','--batch'],{input:entries.map(e=>e.id+'\n').join('')})
let offset=0
for(const {id,path} of entries){
 const end=data.indexOf(10,offset)
 const [sha,type,size]=data.toString('ascii',offset,end).split(' ')
 if(sha!==id||type!=='blob'||!Number.isSafeInteger(Number(size)))throw Error('Invalid Git object')
 const bytes=data.subarray(end+1,end+1+Number(size))
 offset=end+2+Number(size)
 let source
 try{source=decoder.decode(bytes)}catch{reject(path,'invalid UTF-8');continue}
 if(/[\x00-\x08\x0b\x0e-\x1f]/.test(source))reject(path,'binary control characters')
 if(suspicious.some(pattern=>pattern.test(source)))reject(path,'possible credential or personal path')
 if(path==='.env.example'&&source.split('\n').some(line=>line&&!line.startsWith('#')&&!/^[A-Z_]+=$/.test(line)))
   reject(path,'only empty settings are allowed in the environment template')
}
if(!process.exitCode)console.log('Checked '+entries.length+' indexed text files.')
