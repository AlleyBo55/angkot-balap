"""Fit the front ends, hatch assemblies and rear bumpers of the angkots.
Run Blender --background --factory-startup --python tools/coachlights.py.
The collections use the same local units and origin as tools/fleet.py.
"""
import ast, bpy, json, math
from math import pi, cos, sin, sqrt
from pathlib import Path

root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/'tools'))
from coachwork import form_panels
from lamp_pack import pack_lights,finish_plate
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
def helpers(filename,names):
    # Load constructors alone. Running the other exporters would replace
    # both the current scene and its output files.
    tree=ast.parse((root/'tools'/filename).read_text())
    tree.body=[o for o in tree.body if
        isinstance(o,ast.FunctionDef) and o.name in names or
        isinstance(o,ast.Assign) and isinstance(o.targets[0],ast.Name) and o.targets[0].id in names]
    exec(compile(tree,filename,'exec'),globals())

helpers('fleet.py', ('mix','profile','cap','taper','widths','radii','van','kijang',
                     'classic','futura','modern','apv','kapsul'))
helpers('fascia.py', ('palette','grid','stroke','fold','intake_rib','lens','oval','wiper_seats','lamp_standoff','bumper_sweep','plate'))
helpers('kijang_lamps.py', ('beam','bead','rounded','badge','rubber','gap','chrome','halogen','clear','amber','seal','tail'))
plane=None
rear=False
def xyz(u,v,depth):
    # Bumper fittings use a flat mounting plane. The lights continue
    # around the actual curved cab corners and onto the side return.
    if plane:
        cy,forward,scale=plane
        return -u*scale,bumper_sweep(-u*scale,forward+depth),cy-v*scale
    if rear:
        i=next(i for i,q in enumerate(sections[1:]) if q[0]<=v)
        a,b=sections[i:i+2]
        t=(v-a[0])/(b[0]-a[0])
        l,h=(mix(a[j],b[j],t) for j in (1,2))
        if u<96:u=mix(l-11,96,(u-43)/53)
        s=max(-1,min(1,2*(u-l)/(h-l)-1))
        j=next(j for j,w in enumerate(widths[1:]) if w>=s)
        c,d=widths[j:j+2]
        def on(row):
            return [mix(p,q,(s-c)/(d-c)) for p,q in zip(cap(row,c,True),cap(row,d,True))]
        x,y,z=(mix(p,q,t) for p,q in zip(on(a),on(b)))
        turn=max(0,abs(s)-.86)/.14
        return x+math.copysign(depth*turn**2,x),-z-depth*(1-.86*turn**2)+.0043*max(0,l-u),y
    if family=='kapsul' and v>=350:
        # The F80 grille narrows toward the bumper. Both inboard lamp
        # edges follow the same diagonal as the grille and its surround.
        drop=max(0,min(1,(v-368)/83))
        pinch=max(0,1-abs(abs(u-937)-144)/117)
        u-=math.copysign(13*drop*pinch,u-937)
    if family in ('apv','modern') and v>319:
        # The outer edge of the APV headlight sweeps further up the nose.
        # Warp the entire lamp assembly and the matching bonnet hem through
        # one projection. Only the upper lip climbs above the stock opening.
        out=max(0,min(1,(798-min(u,1874-u))/141))
        rise=max(0,min(1,(428-v)/74))
        v-=(34 if family=='apv' else 24)*out**1.42*rise**1.51
    i=next(i for i,q in enumerate(sections[1:]) if q[3]<=v)
    a,b=sections[i:i+2]
    t=(v-a[3])/(b[3]-a[3])
    l,h=(mix(a[j],b[j],t) for j in (4,5))
    if u<713 and v>319:
        u=mix(l-8,713,(u-657)/56)
    extra=max(0,l-u)
    s=max(-1,min(1,1-2*(u-l)/(h-l)))
    j=next(j for j,w in enumerate(widths[1:]) if w>=s)
    c,d=widths[j:j+2]
    def sample(row):
        return [mix(p,q,(s-c)/(d-c)) for p,q in zip(cap(row,c,False),cap(row,d,False))]
    x,y,z=(mix(p,q,t) for p,q in zip(sample(a),sample(b)))
    if carry and high[3]<v<low[3]:
        # Keep the marker wrapped around the raised edge of the wing,
        # then ease into the straight seat under the rectangular beam.
        span=mix(a[9],b[9],t)
        width=mix(low[10],high[10],(span-low[9])/(high[9]-low[9]))
        x+=s*(width-mix(a[10],b[10],t))*min(1,(1-abs(s))/.055)
    if v>=314:return lamp_standoff(a,b,t,s,x,y,z,depth,.0044*extra)
    # Keep the windscreen wipers flush with the glass.
    edge=max(0,abs(s)-.865)/.135
    shift=edge**2
    return x+math.copysign(depth*shift,x),-z+depth*(1-.82*shift)-.0044*extra,y

def slab(name,verts,faces,inks):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    colors=list(dict.fromkeys(inks))
    for color in colors:mesh.materials.append(palette(color))
    for f,c in zip(mesh.polygons,inks):
        f.material_index=colors.index(c)
        f.use_smooth=True
    mesh.update()
    group.objects.link(bpy.data.objects.new('GEO-'+name,mesh))

def wiper(u,v,x,y,slope):
    # End points follow the baked paint so no second arm appears below it.
    bead('Spindle',u,v,5.5,.01,'202126')
    bead('Spindle cap',u,v,2.2,.018,'555455')
    path=[(mix(u,x,t),mix(v,y,t)-3*sin(pi*t),.026+.009*t) for t in (0,.32,.65,1)]
    stroke('Spring arm',path,3.6,gap)
    stroke('Arm edge',[(p,q-2.4,d+.004) for p,q,d in path],.65,'626369')
    blade=[(x+t*77,y+t*slope+3*t*t,.014) for t in (-1,-.75,-.5,-.25,0,.25,.5,.75,1)]
    wiper_seats(u,v,x,y,blade)
    stroke('Rubber blade',blade,2.1,'131418')
    for side in (-1,1):
        stroke('Blade yoke',[(x+side*t*66,y+side*t*slope-1,.035-t*.019) for t in (0,.41,.74,1)],1.59,'1f2125')

def registration(number):
    # Match each original plate, including the pair of letter suffixes.
    start=len(group.objects)
    lens('Plate backing',-89,89,-29,29,6,3,[rubber],.009,mirror=False,flute=False,base=-.041)
    lens('Pressed plate',-85,85,-26,26,8,4,['bd8a1e','d19a22','e6ad27','eeb72e'],.025,
         r=3,mirror=False,flute=False,base=.008,crown=0)
    rounded('Rolled edge',-84,-25,84,25,3,.025,'94651c',.7)
    relief=len(group.objects)
    paths={
      'B':'00 04 24 33 32 22 02|22 31 20 00',
      '2':'01 10 20 31 03 04 34','5':'30 00 02 22 33 24 04',
      '0':'01 10 20 31 33 24 14 03 01','3':'00 20 31 22 33 24 04|22 12',
      '8':'01 10 20 31 22 12 01|12 03 14 24 33 22',
      '9':'03 14 24 33 31 20 10 01 12 22 31','1':'11 20|20 24|14 34',
      'T':'00 30|10 14','Y':'00 12 30|12 14','U':'00 03 14 24 33 30',
      'V':'00 14 30','X':'00 34|30 04','6':'30 10 01 03 14 24 33 22 02'}
    for ch,u in zip(number,[-74,-46,-27,-8,11,43,62]):
        for path in paths[ch].split('|'):
            stroke('Plate '+ch,[(u+int(k[0])*4.4,(int(k[1])-2)*6.6-4.8,.028) for k in path.split()],1.79,'181914')
    for ch,u in zip('0628',[-19,-10,3,12]):
        for path in paths[ch].split('|'):
            stroke('GEO-Plate date',[(u+int(k[0])*1.81,12+int(k[1])*2.04,.026) for k in path.split()],.73,'3a3326')
    bead('GEO-Date separator',-.5,18,.99,.028,'383022')
    for u in (-54,35):
        bead('Plate stud',u,-16,1.48,.027,'625737')
        bead('Plate stud',u,16,1.48,.027,'7a6a41')
    finish_plate(group,start,relief)

def coat(shade):
    # Marks sheet metal or plastic moulded in the colour of the vehicle.
    # The game swaps this swatch for the paint of each route, so one
    # bumper pack serves every livery. 1.0 is the unshaded colour.
    return bytes((min(255,round(176*sqrt(shade))),0,min(255,round(176*sqrt(shade))))).hex()

def bumper():
    global plane
    painted=family in ('modern','futura')
    # Continuous swept bumper. Its top and bottom tuck back underneath
    # the stamped skin. End caps close just short of the wheel openings.
    top={'classic':.582,'futura':.566,'apv':.634,'modern':.663,'kapsul':.578}[family]
    bottom={'classic':.294,'futura':.281,'apv':.251,'modern':.279,'kapsul':.27}[family]
    at=2.244
    end={'classic':1.875,'futura':1.885,'apv':1.872,'modern':1.885,'kapsul':1.798}[family]
    mid=(top+bottom)*.5
    corner={'classic':.146,'futura':.181,'apv':.213,'kapsul':.217,'modern':.196}[family]
    half=[(0,at,0),(.332,at,0),(.637,at,0),(.982-corner,at-.011,0)]
    for i in range(1,10):
        a=pi*i/18
        half.append((.982-corner*(1-sin(a)),at-.011-corner*(1-cos(a)),a))
    half.extend([(.981,end+.026,pi/2),(.974,end,pi/2),(.96,end-.008,pi/2),(.876,end-.008,pi/2)])
    path=[(-x,z,-a) for x,z,a in half[:0:-1]]+half
    profile=[(bottom+.008,.165,'17191c'),(bottom,.06,'222528'),(bottom+.004,.034,'26282b'),
             (bottom+.018,.015,'292b2f'),(bottom+.044,.006,'303338'),(mid-.023,.001,'32353a'),
             (mid+.084,0,'373a3d'),(top-.043,.003,'3b3e42'),(top-.026,.008,'484c51'),
             (top-.011,.019,'5a5c5f'),(top-.002,.04,'505356'),(top,.073,'373a3e'),
             (top-.008,.185,'35373a')]
    if painted:
        # Moulded in body colour down to a black, turned-under chin.
        shades=(None,None,None,.62,.8,.95,1.,1.02,1.08,1.1,1.04,.9)
        profile=[(y,o,coat(shades[i]) if i<len(shades) and shades[i] else c) for i,(y,o,c) in enumerate(profile)]
    if family=='classic':
        # Twin grooves pressed into roll-formed steel with a dark folded
        # lower edge. The shallow setback extends around the corner caps.
        profile[4:7]=[
          (bottom+.039,.007,'292d31'),(mid-.064,.005,'323539'),
          (mid-.059,.009,'16181b'),(mid-.051,.009,'535657'),
          (mid-.047,.005,'343639'),(mid+.056,0,'26282a'),
          (mid+.064,.007,'15171a'),(mid+.07,.006,'35383c'),
          (mid+.077,.002,'494b4d')]
    verts=[];faces=[];inks=[]
    for row,(y,offset,color) in enumerate(profile):
        for col,(x,z,a) in enumerate(path):
            # Reduce the inset on the hidden inside of tight corners.
            o=min(offset,corner*.86) if abs(a)>0 else offset
            xx=x-o*sin(a)
            verts.append((xx,bumper_sweep(xx,z-o*cos(a)),y))
            if row and col:
                k=len(verts)-1;w=len(path)
                faces.append((k-w-1,k-1,k,k-w))
                inks.append(profile[row-1][2])
    slab('Swept impact bumper',verts,faces,inks)
    plane=(mid,at,.00355)
    if family=='classic':
        for u in (147,236):
            bead('GEO-Recessed cap',u,0,3.1,.006,'18191a',True)
            bead('GEO-Bumper fixing',u,0,1.74,.009,'818076',True)
        stroke('GEO-Lower steel bead',[(u,22,.002) for u in (88,122,168,205,232)],1.07,'5c5e60',True)
    if family!='classic':
        # The Gran Max breathes through one deep central mouth, the Futura
        # through a shallow slot, both cut into the painted moulding.
        w,h={'futura':(178,13),'modern':(172,25)}.get(family,(215,19))
        lens('Lower intake',-w,w,-h,h,15,4,['0b0d0f','15181b'],.004,r=8,mirror=False,flute=False,base=-.017)
        for y in ((-8,0,8) if family=='futura' else (-17,-6,6,17) if family=='modern' else (-13,0,13)):
            intake_rib((84,117,153,w-4 if painted else 182 if estate else 211),y,1.65)
        for u in (108,149):
            stroke('Intake stay',[(u,1-h,.01),(u,h-1,.01)],1.5,'26282d',True)
    if painted:pass
    elif carry or estate:
        rounded('Inset lamp seat',167,-16,223,16,6,.013,'141516',2.7,True)
        lens('Bumper flasher',169,221,-14,14,10,6,amber[:6] if carry else ['413323','694625','8b5428','b36832'],.019,r=3)
        for u in (174,216):bead('Recessed screw',u,0,1.63,.027,'483e34',True)
    else:
        stroke('Air dam trim',[(u,21,.014) for u in (86,132,191,210)],.99,'676767',True)
    registration('B2891YU' if carry else 'B2503TY' if estate else 'B2020VX')
    plane=None

def clear_beam():
    # Later vans have a faceted reflector behind a smooth injection-moulded
    # outer lens. Keep the mirrored bowl in the same opaque draw call.
    cols,rows=32,18
    x0,x1,y0,y1=699,790,359,423
    shape=[]
    for j in range(rows+1):
        y=2*j/rows-1
        cut=max(0,10-(1-abs(y))*32)
        dx=10-sqrt(100-cut*cut)
        line=[]
        for i in range(cols+1):
            x=2*i/cols-1
            u=mix(x0+dx,x1-dx,i/cols)
            v=mix(y0,y1,j/rows)
            d=.029+.015*(1-x*x)*(1-y*y)+.002*math.cos(3*pi*x)*max(0,.8-abs(y))
            line.append((u,v,d))
        shape.append(line)
    def reflection(i,j):
        x,y=(2*i+1)/cols-1,(2*j+1)/rows-1
        r=math.hypot(x*1.39,y)
        a=math.atan2(y,x*1.39)
        # The bowl's radial facets catch the upper sky and silver rim.
        ring=lambda v,w:math.exp(-((r-v)/w)**2)
        # Irregular refraction along the two stepped prism rows. Avoid a
        # concentric bullseye in the short, rectangular halogen reflector.
        l=.51-.104*y+.044*cos(12*a)+.13*ring(.83,.14)-.12*ring(.49,.18)
        l+=.23*ring(.22,.1)+.085*cos(pi*i*.5)*(.91-.28*y)
        l+=.33*math.exp(-((y-.652+.21*x*x)/.12)**2)
        l+=.25*math.exp(-((y+.54-.13*x*x)/.10)**2)
        k=round(28+223*max(0,min(1,l)))
        return bytes((k,min(255,k+3),min(255,k+5))).hex()
    grid('Pressed composite reflector',shape,reflection,True,True,glass=True)
    stroke('Upper silvered brow',shape[1][1:-1:3],1.13,chrome,True)
    stroke('Lower lens return',shape[-2][1:-1:3],1.13,'555858',True)

def optics():
    # Occlude every printed lamp edge and wrap indicator into both front
    # quarter panels. Sidewall caps cover the depth of the turned lens.
    top,bottom=((340,438) if carry else (366,451) if estate else (354,430))
    end=800 if carry else 797
    def strip(name,left,right,y1,y2,depth,c):
        columns=(left,662,665,667,669,671,674,678,684,694,704,718,748,778,right)
        if family in ('modern','apv'):
            # The outer corner goes round the wing in both axes. At the
            # steepest point several cm of depth fit in one atlas pixel.
            # Roll the end of the bezel into the stamp at the corner.
            stations=((y1+3,6),(y1+4,3),(y1+6,1),(y1+10,0),
                      ((y1+y2)*.5,0),(y2-10,0),(y2-5,1),(y2-2,4))
            rows=[]
            for v,inset in stations:
                turn=2.8*max(0,(y1+12-v)/9) if family=='apv' else 0
                rows.append([(u+inset*max(0,(678-u)/21),v+turn*max(0,(671-u)/14),depth)
                             for u in columns])
        else:
            rows=[[(u,v,depth) for u in columns] for v in (y1,y1+9,(y1+y2)*.5,y2-9,y2)]
        grid(name,rows,c,True,True)
        fold(name,rows,-.004,gap,True)
    strip('Integrated lamp housing',657,end,top,bottom,.012,'292829' if carry else '16191d')
    if carry:
        # Original Carry broad brushed alloy band around a sealed beam.
        strip('Alloy headlight frame',658,798,345,433,.018,'94938b' if family=='classic' else '1f2225')
        marker=lens('Marker glass',661,689,353,422,12,13,halogen[:-2] if family=='classic' else amber,.026,r=3)
        for u in (677,682,686):
            stroke('GEO-Prism',[(u,v,.032) for v in (357,380,395,417)],.46,'aca796' if family=='classic' else 'd98f3c',True)
        for u in (685,794):
            for v in (349,428):
                bead('GEO-Bezel screw',u,v,1.88,.02,'343331',True)
        rounded('GEO-Marker seal',661,352,689,423,3,.023,'27292a',1.08,True)
        lens('Sealed beam boot',689,791,351,424,13,6,[rubber],.025,r=7,flute=False)
        x0,x1,y0,y1=697,783,359,416
        rounded('Sealed beam bezel',695,357,785,418,8,.034,'79756e' if family=='classic' else '34373a',2.0,True)
    elif estate:
        marker=lens('Parking light',661,696,374,411,12,8,clear,.023,r=3)
        marker+=lens('Stacked turn signal',661,696,413,443,12,7,amber,.024,r=3)
        stroke('Lamp divider',[(u,412,.032) for u in (662,665,668,672,679,696)],1.02,rubber,True)
        x0,x1,y0,y1=702,789,376,440
        rounded('Kapsul bezel',700,374,791,442,9,.025,chrome,2,True)
    else:
        marker=lens('Corner marker glass',660,699,360,423,15,11,clear,.022,r=5,base=.011)
        if family=='apv':
            lens('Amber repeater',664,697,395,419,13,6,amber,.034,r=4)
            stroke('Marker split',[(u,392,.037) for u in (662,667,671,677,684,696)],1.37,chrome,True)
        else:
            lens('Amber repeater',669,694,382,407,10,8,amber[1:],.033,r=5)
        rounded('Lamp surround',698,358,792,424,10,.024,'858784',1.63,True)
    if carry or estate:beam(x0,x1,y0,y1,.034)
    else:clear_beam()
    # Follow the prism row, including its curvature and the turned corner.
    for row in (marker[1],marker[-2]):
        stroke('Marker glass rib',row[1:-1],.5,'d79250' if estate and row[0][1]>411 else 'e4d9c6',True)
    hem=top-.5 if carry or estate else top+3
    stroke('Bonnet hem',[(u,hem,.008) for u in range(694,1181,18)],1.15,'303032')

def slot():
    """Slim grille of the later vans, set low between the lamps.

    Everything above it is bonnet. The paint shader carries the clean
    bonnet enamel down over the photographed grille behind this opening.
    """
    apv=family=='apv'
    # Half width at the top and foot of the mouth, then its two edges.
    a,b,t,h=(116,98,384,424) if apv else (128,112,397,425)
    x=937
    def across(v,d,k=1.,n=20):
        w=mix(a,b,(v-t)/(h-t))*k
        return [(x+w*(2*j/n-1),v+2.5*(1-(2*j/n-1)**2),d) for j in range(n+1)]
    grid('Radiator mouth',[across(mix(t,h,j/5),.004) for j in range(6)],'0e1012',smooth=True)
    bars=(395,407) if apv else (406,415)
    for v in bars:
        grid('Moulded grille bar',[across(v+dv,d,.985) for dv,d in ((-3.2,.006),(-2.6,.016),(-.8,.021),(1.2,.019),(3,.008))],
             lambda i,j:['3a3d40','54575a','34373a','1b1d1f'][j],smooth=True)
    edge=across(t,.014)+[(x+mix(a,b,.5)+1,(t+h)*.5,.014)]+across(h,.014)[::-1]+[(x-mix(a,b,.5)-1,(t+h)*.5,.014)]
    stroke('Grille surround',edge+edge[:1],2.5,'26292b')
    if apv:
        stroke('Upper bright trim',across(t+1.5,.021,.97),1.25,'a9aaa6')
        lens('Badge plinth',x-16,x+16,390,420,6,4,[rubber],.035,r=4,
             mirror=False,flute=False,base=.002,crown=.001)
        for delta in (-1,1):
            stroke('Chrome chevron',[(x+i*delta,405+j*delta,.035) for i,j in ((14,-6),(3,-13),(-12,-5),(8,5))],2.9,chrome)
    else:
        # The Daihatsu badge sits on the bonnet itself.
        y=372
        lens('Enamel seal',x-19,x+19,y-11,y+11,8,4,[rubber],.014,r=9,
             mirror=False,flute=False,base=-.003,crown=.001)
        oval('Polished badge',x,y,19,11.5,.014,chrome,1.9,n=18)
        stroke('Wings',[(x-12,y-5,.016),(x+13,y-1,.016)],1.6,chrome)
        stroke('Wings',[(x+13,y-1,.016),(x-6,y+6.5,.016),(x-12,y-5,.016)],1.6,chrome)

def radiator():
    if family in ('apv','modern'):return slot()
    x,y=937,388 if carry else 405 if estate else 396
    vintage=family=='classic'
    l,r,t,b=(797,1079,340,438) if carry else (793,1081,367,456) if estate else (789,1085,364,435)
    lens('Recessed radiator',l,r,t,b,15,5,['101214','15181b'],.008,r=3,mirror=False,flute=False)
    for u in range(l+15,r,41):
        stroke('Vertical radiator brace',[(u,t+4,.016),(u,y,.018),(u,b-5,.016)],1.64,'393b3a')
    rows=[(344,366),(370,405),(409,433)] if vintage else [(t+4,t+11),(y-13,y-7),(y+8,y+14),(b-10,b-5)]
    if family=='futura':
        rows=[(350,358),(366,374),(403,411),(419,427)]
    if family=='apv':
        rows=[(367,379),(390,401),(415,422)]
    for a,b0 in rows:
        grid('Stamped radiator louvre', [[(mix(l+4,r-4,j/14),v,d) for j in range(15)]
             for v,d in [(a,.01),(a+1,.024),(a+1.75,.028),(b0-1.75,.027),(b0-1,.021),(b0,.008)]],
             lambda i,j: (['696963','d1cfc5','99978d','6f6b62','4c4946'] if vintage else ['525352','a0a19a','626362','393b3d','222427'])[j],smooth=True)
    for v in (t+2,b-2):
        stroke('Grille surround',[(mix(l,r,j/14),v,.026) for j in range(15)],2.1,'aaa9a1' if estate or vintage else '515355')
    if estate:
        stroke('Chromed upright',[(796,370,.024),(797,409,.024),(802,453,.024)],3.3,chrome,True)
        badge(x,y,23.4,15,.036)
    elif family=='modern':
        lens('Enamel seal',x-24,x+24,y-13,y+13,8,4,[rubber],.034,r=9,mirror=False,flute=False)
        oval('Polished badge',x,y,23,14,.043,chrome,2.15,n=18)
        stroke('Wings',[(x-14,y-7,.045),(x+16,y-1,.045)],1.85,chrome)
        stroke('Wings',[(x+16,y-1,.045),(x-7,y+8,.045),(x-14,y-7,.045)],1.85,chrome)
    else:
        lens('Badge plinth',x-16,x+16,y-16,y+16,6,4,[rubber],.045,r=3,
             mirror=False,flute=False,base=.006,crown=.001)
        for delta in (-1,1):
            stroke('Chrome chevron',[(x+i*delta,y+j*delta,.045) for i,j in ((13,-6),(3,-12),(-11,-5),(7,5))],2.72,chrome)

def rear_bumper():
    # Form the ends to the actual length of the rear overhang, with a
    # shallow crown through the middle and a rolled, load-bearing sill.
    corner,end,top,bottom={
      'classic':(.124,1.842,.510,.277),'futura':(.146,1.828,.524,.281),
      'van':(.184,1.782,.541,.286),'kapsul':(.199,1.797,.555,.262),
      'modern':(.158,1.819,.561,.283),'apv':(.209,1.831,.558,.266)}[family]
    half=[(.5*j/6,2.202-.019*(.5*j/6)**2,0) for j in range(6)]
    for j in range(11):
        a=j*pi/20
        half.append((.984-corner*(1-sin(a)),2.187-corner*(1-cos(a)),a))
    half.extend([(.984,end+.06,pi/2),(.98,end+.018,pi/2),(.967,end,pi/2),(.934,end,pi/2),(.911,end+.025,pi/2)])
    path=[(-x,z,-a) for x,z,a in half[:0:-1]]+half
    width=len(path)
    profile=[(0,.072,'202126'),(.036,.029,'24272b'),(.115,.009,'2a2c32'),(.26,.003,'35373b'),
             (.48,0,'303336'),(.55,0,'23252a'),(.576,.005,'141618'),(.613,.005,'45474b'),
             (.652,0,'35373b'),(.826,.002,'41454a'),(.923,.009,'52575b'),(.986,.024,'44464a'),
             (1,.049,'37393c'),(.979,.143,'25272c')]
    if family in ('modern','futura','van'):
        # The later moulding is painted, with a dark lower lip.
        shades=(None,None,.72,.92,.98,.34,.3,1.02,1.,1.06,1.08,.96,.86)
        profile=[(h,d,coat(shades[i]) if i<len(shades) and shades[i] else c) for i,(h,d,c) in enumerate(profile)]
    verts=[];faces=[];inks=[]
    for row,(h,d,c) in enumerate(profile):
        for col,(x,z,a) in enumerate(path):
            inset=min(d,corner*.7)
            verts.append((x-inset*sin(a),-z+d*cos(a),mix(bottom,top,h)))
            if row and col:
                i=len(verts)-1
                faces.append((i-width-1,i-width,i,i-1))
                inks.append(profile[row-1][2])
    slab('Folded loading sill',verts,faces,inks)
    for side in (-1,1):
        for depth,w,h,c in [(.007,.204,.058,'16191d'),(.011,.177,.036,'aa2321')]:
            x=.682*side;y=mix(bottom,top,.34)
            points=[(x+dx*w,-2.191-depth+.02*dx*side,y+dy*h) for dx,dy in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
            slab('Corner reflector',points,[(0,1,2,3)],[c])

def hatch():
    top=294 if estate else 286
    bottom=442 if estate else 423
    middle=371 if estate else 355
    lens('Lamp mounting',43,94,top,bottom,14,10,seal,.008,0,6,True,False)
    lens('Indicator',47,89,top+5,middle-33,12,6,tail if estate else amber,.02,r=4)
    lens('Parking light',47,89,middle-31,middle-2,12,5,amber if estate else clear,.022,r=2)
    lens('Ruby stop lens',47,89,middle+1,bottom-5,13,10,tail,.023,r=4)
    for v in (middle-32,middle):
        stroke('Partition',[(u,v,.023) for u in (47,54,58,65,77,91)],1.1,rubber,True)
    stroke('Floating edge',[(u,v,.009) for u,v in ((96,269),(96,338),(96,418),(96,bottom+25),(100,bottom+39),(126,bottom+40))],1.12,'232528',True)
    stroke('Tailgate seal',[(u,bottom+40,.007) for u in range(119,523,13)],1.14,'343436')
    gy=352 if estate else 344
    lens('Tailgate grip',195,442,gy,gy+24,16,5,['191d21','292b2e','393b3c'],.032,r=6,
         mirror=False,flute=False,base=0.,crown=.001)
    stroke('Hatch lip',[(u,gy+6,.032) for u in range(204,438,14)],1.34,'646463')
    stroke('Release',[(272,gy+22,.034),(319,gy+22,.035),(365,gy+22,.034)],1.4,'15171b')
    # Match the printedPlate rectangles in graphics.js. The Kijang and
    # Mikrotrans sheets have different centres and frame widths.
    if estate:plate(320.5,414,89.5,28)
    else:plate(321,404,84,28)
    wiper(374,263,277,237,2)

def pack():
    form_panels(group,family)
    for obj in group.objects:
        # Spread the editable rigs apart for inspection only.
        obj.location.x=(idx-2)*2.24
    pack_lights(packs,group,drop_collapsed=True)

def begin(name):
    global group
    group=bpy.data.collections.new(name)
    scene.collection.children.link(group)

packs={}
for idx,family in enumerate(('classic','futura','modern','apv','kapsul','van')):
    begin('Bumper-'+family)
    rear_bumper()
    pack()
    if family=='van':continue
    begin(family)
    sections=taper(globals()[family])
    carry=family in ('classic','futura')
    estate=family=='kapsul'
    if carry:
        # The side press line crosses the lamp height on these cabs.
        # Bridge it with the straight lamp carrier instead of embedding
        # a copy of the 7–11 mm ridge in the rectangular sealed beams.
        low=next(r for r in reversed(sections) if r[3]>=407)
        high=next(r for r in sections if r[3]<=352)
    rear=False
    bumper()
    optics()
    radiator()
    if carry:
        wiper(744,274,900,244,-3);wiper(944,274,1085,247,1)
    elif estate:
        wiper(773,262,902,237,-4);wiper(959,262,1081,236,-1)
    else:
        wiper(750,271,901,242,-3);wiper(935,271,1080,241,-2)
    pack()
    if not carry:
        rear=True
        begin('Hatch-'+family)
        hatch()
        pack()

for mat in bpy.data.materials:
    # Keep the editable Blender file renderable without the game shaders.
    mat.use_nodes=True
    bsdf=mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=mat.diffuse_color
    bsdf.inputs['Metallic'].default_value=.18 if mat.diffuse_color[0]>.15 else .03
    bsdf.inputs['Roughness'].default_value=.33 if mat.diffuse_color[0]>.15 else .49
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='MATERIAL'
        area.spaces.active.region_3d.view_distance=8
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/CoachLightsStock.blend'),compress=True)
(root/'src/coachlights.json').write_text(json.dumps(packs,separators=(',',':')))
