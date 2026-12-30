"""Shared forming pass for the editable shell, seals, light modules and bumpers.
Coordinates are local to the body jig. Wheels and mechanical parts stay rigid.
"""
import numpy as np

# Shoulder lift and header drop at the passenger window, tumblehome at the
# rear pillars, side fall at the cowl, shut-face return, roof-end roll.
STATIONS={
    'long':    (.052,.055,.020,.012,.013,.044),
    'kapsul':  (.026,.012,.022,.018,.024,.026),
    'classic': (.017,.012,.015,.007,.011,.016),
    'futura':  (.007,.010,.018,.014,.016,.024),
    'van':     (.029,.026,.021,.017,.026,.026),
    'modern':  (.018,.004,.008,.021,.018,.016),
    'apv':     (.022,.007,.012,.022,.022,.012)
}

def smooth(a,b,x):
    t=np.clip((x-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)

def form_panels(collection,family,spacing=0.):
    rise,fall,taper,roll,tip,roof=STATIONS[family]
    buffers=[]
    for obj in collection.objects:
        if obj.type!='MESH' or obj.get('channel') in ('simple','wheel'):continue
        mesh=obj.data
        co=np.empty(len(mesh.vertices)*3,dtype='f')
        mesh.vertices.foreach_get('co',co)
        # The separate optic modules are built in body coordinates. Only
        # the Fleet collection arranges components along the studio floor.
        offset=(obj.location.x-spacing,obj.location.y,obj.location.z) if 'channel' in obj else (0.,0.,0.)
        buffers.append((obj,co.reshape(-1,3)+offset,offset))
    if not buffers:return
    points=np.concatenate([c for obj,c,offset in buffers])
    x,forward,y=points.T
    z=-forward
    a=np.abs(x)
    wing=smooth(.45,.95,a)
    aft=smooth(-.3,1.,z)
    rear=smooth(1.38,2.12,z)
    front=smooth(-1.31,-2.18,z)
    shoulder=smooth(.78,1.18,y)*(1-smooth(1.18,1.69,y))
    pelmet=smooth(1.34,1.77,y)*(1-smooth(1.78,2.04,y))
    # A rising sill and descending header give the quarter glass its
    # individual outline. Drop the eaves into the D pillar on both sides.
    dy=aft*(rise*shoulder-fall*pelmet)
    dy-=roof*smooth(1.7,2.06,y)*smooth(.64,1.91,z)
    dy-=roll*front*wing*smooth(.59,1.,y)*(1-smooth(1.06,1.38,y))
    # A rising window sill across the front doors of the newer coaches.
    # Apply it to both the seals and the sheet, fading into the B pillar.
    if family in ('apv','modern'):
        door=smooth(-1.77,-.52,z)*(1-smooth(-.36,-.12,z))
        dy+=.04*door*wing*smooth(.7,1.16,y)*(1-smooth(1.22,1.63,y))
    # Narrow the upper corners only. Keep the bonnet and arch openings
    # wide and do not move the hinges or mirrors at the base of the glass.
    sweep=taper*np.clip((y-.93)/1.08,0,1)*smooth(.56,2.24,z)
    dx=-np.sign(x)*smooth(.19,.91,a)*(sweep+tip*rear*smooth(.36,.95,y))
    # Fold the bumper ends back into the wheel apron; keep the plate pad
    # planar. Leave the crowns of the arches exactly over the tyre hubs.
    turn=wing*smooth(1.79,2.18,np.abs(z))
    dz=-np.sign(z)*tip*turn*(1.-smooth(.85,1.2,y))
    # Blend the base of the bumper into a lower, inset chin.
    lower=(1-smooth(.25,.46,y))*smooth(1.8,2.26,np.abs(z))
    dz-=np.sign(z)*lower*(.028 if family in ('long','classic') else .049)
    points+=np.stack((dx,-dz,dy),axis=1)
    start=0
    for obj,original,offset in buffers:
        end=start+len(original)
        local=points[start:end]-offset
        label=obj.name.split('.')[0]
        if obj.data.get('flat_plate'):
            # The bracket seats against the rolled bumper. The plate
            # itself stays flat across its face, even at the bottom lip.
            local=original-offset
        elif label in ('Rail','GEO-Low rail'):
            # Straight, level rails bridge the crown. The rear pedestal
            # must reach down to the rolled eave, not float above it.
            local=original-offset
        elif label in ('Shoe','GEO-Rail mount'):
            local=original-offset
            lo,hi=original[:,2].min(),original[:,2].max()
            local[:,2]-=roof*smooth(.64,1.91,-original[:,1].mean())*(hi-original[:,2])/(hi-lo)
        elif obj.modifiers:
            # Rigid handles, feet and lamp boxes keep their bevel widths.
            local=original-offset+(points[start:end]-original).mean(axis=0)
        obj.data.vertices.foreach_set('co',np.ascontiguousarray(local,dtype='f').ravel())
        obj.data.update()
        start=end
