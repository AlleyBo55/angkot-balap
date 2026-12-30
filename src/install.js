import {storage} from './storage.js'

const installedKey='pwa-installed'

export function installHelp(nav){
 const ua=nav.userAgent
 if(/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(nav.platform)&&nav.maxTouchPoints>1))
   return 'Open this game in Safari. Tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Leave <strong>Open as Web App</strong> on if shown, then tap <strong>Add</strong>.'
 if(/Android/.test(ua))
   return 'Open this game in Chrome. Tap the <strong>⋮</strong> menu, choose <strong>Add to Home screen</strong>, then <strong>Install</strong>.'
 if(/Mac/.test(nav.platform)&&/Safari/.test(ua)&&!/Chrome|Chromium|Edg/.test(ua))
   return 'In Safari, choose <strong>File → Add to Dock</strong>, then click <strong>Add</strong>.'
 return 'Open this game in Chrome or Edge. Look for the install icon in the address bar, or choose <strong>Install Angkot Balap</strong> from the browser’s apps menu.'
}

// Only completed installations and an explicit “Already installed” are
// remembered. Closing the snackbar lasts for this visit to the main menu.
export function installOffer(win,render,help){
 const nav=win.navigator
 const standalone=win.matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
 const inApp=()=>standalone.matches||nav.standalone===true
 let installed=!!storage.getItem(installedKey),pending,checking=false
 let home=true,dismissed=false,visit=0
 const update=()=>render(home&&!dismissed&&!installed&&!checking)
 function confirm(value='yes'){
   installed=true
   pending=null
   if(storage.getItem(installedKey)!==value)storage.setItem(installedKey,value)
   update()
 }
 function inspect(){
   if(inApp()){confirm();return}
   installed=!!storage.getItem(installedKey)
   if(installed||!nav.getInstalledRelatedApps||checking){update();return}
   // Allow the browser to check the manifest before showing the offer.
   // A slow or blocked API must never prevent manual installation.
   checking=true
   const finish=()=>{checking=false;update()}
   const timer=setTimeout(finish,350)
   Promise.resolve().then(()=>nav.getInstalledRelatedApps()).then(apps=>{
     if(apps.some(app=>app.platform==='webapp'&&(
       app.url&&new URL(app.url,win.location.href).href===win.location.origin+'/manifest.webmanifest'||
       app.id&&new URL(app.id,win.location.href).href===win.location.origin+'/'
     )))confirm()
   }).catch(()=>{}).finally(()=>{clearTimeout(timer);finish()})
 }
 win.addEventListener('appinstalled',()=>confirm())
 win.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault()
   if(inApp()||storage.getItem(installedKey)==='manual')return
   // An installable event is also the browser's signal after an uninstall.
   if(installed)storage.removeItem(installedKey)
   installed=false
   pending=event
   update()
 })
 standalone.addEventListener?.('change',()=>{if(inApp())confirm()})
 win.addEventListener('storage',e=>{if(e.key==='angkot:'+installedKey)inspect()})
 win.addEventListener('pageshow',e=>{if(e.persisted&&home)enter()})
 win.document.addEventListener('visibilitychange',()=>{
   if(!win.document.hidden&&home&&!dismissed&&!installed)inspect()
 })
 function enter(){
   home=true;visit++;dismissed=false
   inspect()
 }
 function close(){
   dismissed=true
   update()
 }
 inspect()
 return {
   close,
   home(active){
     if(home===active)return
     if(active)enter()
     else{home=false;update()}
   },
   async install(){
     if(!home||dismissed||installed)return
     const prompt=pending,started=visit
     if(prompt){
       pending=null
       try{
         // prompt() must run synchronously in the click handler, once per event.
         const result=await prompt.prompt()
         const choice=result??await prompt.userChoice
         if(choice?.outcome==='accepted'){confirm();return}
         if(choice?.outcome==='dismissed'){if(started===visit)close();return}
       }catch{}
     }
     if(home&&started===visit&&!installed&&!dismissed)help(installHelp(nav),()=>confirm('manual'))
   }
 }
}

export function setupInstall(modal){
 const bar=document.querySelector('#install-offer')
 const offer=installOffer(window,show=>{bar.hidden=!show},(message,confirmed)=>{
   modal('Install Angkot Balap','<p>'+message+'</p>',[['Got it',()=>{}],['Already installed',confirmed]])
 })
 bar.querySelector('#install-app').onclick=offer.install
 bar.querySelector('#install-close').onclick=offer.close
 bar.addEventListener('keydown',e=>{
   if(e.code==='Space')e.stopPropagation()
   if(e.code==='Escape'){e.stopPropagation();offer.close()}
 })
 if(import.meta.env.PROD&&window.isSecureContext&&'serviceWorker' in navigator){
   const version=new URL(import.meta.url).pathname.split('/').pop()
   navigator.serviceWorker.register('/sw.js?v='+encodeURIComponent(version)).catch(()=>{})
 }
 return offer
}
