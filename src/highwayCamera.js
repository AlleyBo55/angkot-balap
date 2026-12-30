// A camera boom in road coordinates, in metres and radians. The optical
// axis can turn into the bend before the boom swings around the back axle.
// This only reads the interpolated render pose, never the physics clock.
const clip=(v,min,max)=>Math.max(min,Math.min(max,v))
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a))
const damp=(from,to,f)=>from+(to-from)*f
const smooth=(v,start,end)=>{
 const x=clip((v-start)/(end-start),0,1)
 return x*x*(3-2*x)
}

export function highwayCamera(length,height,reduced=false){
 const view={},ahead={}
 let heading,sight,lateral,pace=0,turn=0,sweep=0,thrust=0,power=0,brake=0,shift=0,roll=0,drift=0,slide=0
 return (dt,r,pos,aspect)=>{
   const p=r.racers[0],night=!!r.midnight&&!reduced
   const portrait=clip((1.16-aspect)/.68,0,1)
   const snap=heading===undefined||r.t<0
   const follow=snap?1:1-Math.exp(-dt*8)
   const rack=snap?1:1-Math.exp(-dt*(night?11:15))
   const grid=1-smooth(p.v,1,16)
   pace=damp(pace,clip(p.v/48,0,1),follow)
   sweep=damp(sweep,smooth(p.v,8,75),follow)
   const reach=11+9*pace+(night?8*sweep:0)
   const road=r.track.at(p.d+reach,p.x*.9,ahead)
   const lead=clip(angle(road.a-pos.a),-.64,.64)
   turn=damp(turn,lead*pace,follow)
   const bend=clip(Math.abs(turn)*3,0,1)
   const burst=r.burst>0?Math.min(1,r.burst*4):0
   const boost=p.guardUntil>r.t||p.slingUntil>r.t?.82:r.boost?.52:0
   thrust=damp(thrust,reduced?0:Math.min(1,burst*.48+boost+(r.launch>0?.61*r.launch:0)),follow)
   // The turbo pulls the van away, the gear cut lets the camera catch up,
   // then it drops back as drive returns. Braking lifts the sightline.
   power=damp(power,night?p.turbo||0:0,follow)
   brake=damp(brake,night&&r.braking?1-grid:0,follow)
   shift=damp(shift,night&&p.shift>0?1:0,snap?1:1-Math.exp(-dt*19))
   drift=damp(drift,night&&r.drift?1:0,follow)
   // On narrow screens make space for the outside rear corner of a long
   // angkot when it turns broadside, especially on a tight low-speed exit.
   slide=reduced?1:damp(slide,smooth(Math.abs(p.lean),.19,.52),rack)
   const narrow=clip((.62-aspect)/.19,0,1)
   const room=slide*narrow
   const load=power-.65*shift
   const extra=night?sweep:0
   const clearance=4.22+1.55*(height-1.77)+1.17*portrait+.17*pace+.23*bend+.38*grid
     -.54*extra+.16*load+.22*thrust-.16*brake+.28*drift+.86*room
   const back=length*.5+clearance
   const lift=height+.68+.2*pace+.32*portrait+.42*grid+.32*bend
     -.26*extra-.06*load-.05*thrust+.17*brake+.16*drift
   const fov=50+10*portrait+(reduced?3+8*narrow:4.1*pace+1.8*bend+11*thrust)
     +extra*6.7+load*2.2-2*brake

   // Keep inertia through a flick, but let the tail step out independently
   // from the nose on a drift. Narrow portrait views need less swing.
   const swing=1-.49*portrait
   const point=clip(p.lean,-.36,.36)
   const desired=pos.a+lead*pace*.16+point*(night?.27-.14*drift:.12)
   heading=snap||reduced?pos.a:heading+angle(desired-heading)*rack
   lateral=snap||reduced?p.x:damp(lateral,p.x,rack)
   const yaw=clip(angle(heading-pos.a),-.13,.13)*swing
   const lag=clip(lateral-p.x,-.61,.61)*swing
   // Limit the boom in the road frame so an outside slide can't put
   // the camera through a shop or a lamp post beside the barrier.
   const offset=clip(lag-Math.sin(yaw)*back,-1.06*swing,1.06*swing)
   const side=clip(p.x+offset,-6.42,6.42)-p.x
   const look=clip(angle(Math.atan2(road.z-pos.z,road.x-pos.x)-pos.a),-.38,.38)
   const desiredSight=pos.a+swing*(look*.72+turn*.13+(reduced?0:point*(night?.22-.11*drift:.08)))
   sight=snap?desiredSight:sight+angle(desiredSight-sight)*rack
   const target=pos.a+clip(angle(sight-pos.a),-.28*swing,.28*swing)*(1-.84*room)
   roll=damp(roll,reduced?0:clip(-point*.07-p.roll*.23-(night?turn*.046:0),-.047,.047),rack)

   // Anchor the bumper in screen space while the lens opens up. Leave
   // more road below the tyres for the touch controls on portrait phones.
   const bottom=.91-.06*portrait+.03*grid-.04*thrust
   const pitch=Math.atan2(lift-.04,clearance+.04)-Math.atan((2*bottom-1)*Math.tan(fov*Math.PI/360))
   // Even at full boost keep a little more asphalt than sky in frame.
   view.pitch=Math.max(.025,pitch)
   view.x=pos.x+reach*Math.cos(target)
   view.z=pos.z+reach*Math.sin(target)
   view.back=back;view.side=side;view.lift=lift;view.roll=roll;view.fov=fov
   view.bend=bend;view.pace=pace;view.thrust=thrust
   return view
 }
}
