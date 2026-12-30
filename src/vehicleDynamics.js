import {deckGrade,ramp,deckEnd} from './flyoverProfile.js'

// Estimated race trim, in tonnes and metres. Columns are the mass the
// drivetrain was tuned for, payload, static front share and loaded CG height.
// The traffic payload includes cargo. These are gameplay estimates, not
// measured weights or certified axle limits for an individual vehicle.
// Reference checks for the Futura, APV and Canter chassis respectively:
// https://www.carmudi.co.id/journal/review-suzuki-carry-futura-spesifikasi-dan-harga/
// https://www.suzuki.co.id/tips-trik/review-spesifikasi-dan-harga-suzuki-apv-terbaru?pages=all
// https://www.ktbfuso.co.id/product-detail/canter-fe-74-hd/
const setup={
 van:     [1.17,.075,.547,.67],
 classic: [1.02,.075,.535,.61],
 futura:  [1.07,.075,.541,.66],
 long:    [1.26,.09, .566,.65],
 kapsul:  [1.43,.09, .564,.66],
 apv:     [1.28,.09, .535,.69],
 modern:  [1.22,.09, .527,.67],
 truck:   [3.75,1.05,.421,1.04],
 delivery:[1.19,.36, .47, .69],
 wagon:   [1.44,.15, .54, .69],
 pickup:  [1.16,.42, .454,.72],
 mpv:     [1.09,.12, .562,.58]
}
export function loadVehicle(q,model){
 const [tare,payload,front,cg]=setup[model]
 q.mass=tare+payload
 q.driveMass=tare
 q.frontStatic=front
 q.cgHeight=cg
}

const g=9.80665
// Resolve one fixed step in the road frame. A tonne times m/s² is a kN.
// Keep arcade pedal ratings and the separate launch / NOS boost. The rear
// tyres still have to supply the ordinary engine torque. Service brakes
// can use all four contact patches. No weather or frame timing enters here.
export function traction(q,road,dt,pedal,grip=1,thrust=0,limit=Infinity){
 let gravity=0,normal=1
 if(road.key==='bekasi-kota'&&q.d>=ramp&&q.d<=deckEnd){
   const slope=deckGrade(q.d),cos=1/Math.sqrt(1+slope*slope)
   gravity=-g*slope*cos
   // Curvature reduces the normal force over a crest and adds compression
   // at the foot of a ramp. Sample the two actual axle positions.
   const rear=q.d-q.frontStatic*q.wheelbase
   const curvature=(deckGrade(rear+q.wheelbase)-deckGrade(rear))/q.wheelbase
   normal=Math.max(0,cos+q.v*q.v*curvature*cos*cos*cos/g)
 }
 q.normalLoad=normal
 q.gradeAccel=gravity
 const weight=q.mass*g*normal
 const corner=Math.min(.86,Math.abs(q.sideAccel)/(grip*(33-.235*Math.min(48,q.v))))
 // Elliptical envelope: the previous step's cornering force reserves a
 // share of the contact patch. Arcade grip preserves the short stop distance.
 const mu=1.59*(.6+.4*grip)*Math.sqrt(1-corner*corner)
 const transfer=q.cgHeight/q.wheelbase
 // Rear load rises with drive force. Solve F <= mu*(Wr + F*h/L) once
 // instead of iterating. Preserve a minimum steering load under NOS.
 const rear=Math.min(.77,(1-q.frontStatic)/Math.max(.1,1-mu*transfer))
 const capacity=mu*weight*(pedal>0?rear:1)
 const requested=pedal*q.driveMass
 const force=Math.max(-capacity,Math.min(capacity,requested))
 const before=q.v
 q.v=Math.max(0,Math.min(limit,before+dt*(force/q.mass+thrust+gravity)))
 const ground=(q.v-before)/dt-gravity
 q.frontLoad=Math.min(.85,Math.max(.23,q.frontStatic-ground*transfer/(g*Math.max(.1,normal))))
 // Signed tread speed relative to rolling speed. Suppress wheelspin at
 // the speed governor and on stopped wheels with the brake held.
 const usage=Math.min(1,Math.abs(ground)*q.mass/Math.max(.01,capacity))
 const slip=Math.min(.33,Math.max(0,Math.abs(requested)-capacity)/q.mass*.065)
 q.tyreSlip=Math.min(1,q.v/2)*usage*(pedal<0?-.12*usage-Math.min(.11,slip):
    Math.min(.45,.079*usage+slip+Math.min(.29,Math.max(0,thrust)*.028)))
}
