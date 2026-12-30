"""Build FleetRefined.blend and export indexed bodywork in local metres.
Build tools/interior.py first, then run from the game folder with
Blender --background --factory-startup --python tools/fleet.py
"""
import bpy, struct, json, math, base64
from array import array
from pathlib import Path
from math import cos,sin,pi
root=Path(__file__).resolve().parents[1]
import sys
sys.path.insert(0,str(root/'tools'))
from coachwork import form_panels
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
# Each station is the rear, front, and side atlas scanline and its two
# outermost paint pixels, followed by height, half width, nose and tail.
van=[
 [529,58,576,529,682,1189,1145,50,1219,.316,.91,-2.12,2.052],
 [478,50,585,480,671,1200,1096,32,1231,.48,.96,-2.2,2.128],
 [431,50,586,431,674,1198,1056,32,1234,.655,.957,-2.21,2.126],
 [345,51,585,351,680,1194,982,56,1224,.946,.946,-2.135,2.086],
 [266,57,578,268,693,1184,886,114,1217,1.215,.93,-1.84,2.075],
 [168,72,563,168,709,1165,806,211,1200,1.546,.884,-1.575,2.024],
 [76,101,536,77,735,1141,714,301,1165,1.858,.822,-1.31,1.938],
 [42,123,509,45,755,1120,677,358,1141,1.993,.768,-1.194,1.858],
 [26,169,466,25,793,1086,662,428,1118,2.044,.673,-1.046,1.76]]
kijang=[
 [542,61,575,550,665,1204,1148,32,1228,.303,.897,-2.18,2.085],
 [491,51,582,469,663,1205,1080,25,1230,.463,.96,-2.25,2.135],
 [443,50,586,449,668,1203,1059,30,1231,.660,.942,-2.149,2.112],
 [361,50,586,371,671,1199,990,34,1227,.916,.94,-2.132,2.092],
 [312,51,584,345,684,1189,957,57,1226,1.013,.931,-2.081,2.087],
 [267,61,578,264,699,1176,910,317,1215,1.199,.887,-1.242,2.071],
 [168,83,552,160,709,1154,832,376,1194,1.482,.837,-.931,2.031],
 [76,113,528,79,736,1136,755,463,1163,1.786,.783,-.625,1.974],
 [42,136,501,43,759,1113,721,493,1141,1.909,.747,-.54,1.89],
 [26,173,462,25,790,1086,702,567,1118,1.99,.668,-.356,1.764]]
# Each family has its own side elevation and transverse stations. They share
# the paint atlas coordinate system only. These stations are fitted to the
# manufacturer's dimensions below, in the bodywork's own local coordinates.
# Beltline height, windscreen rake and tail lean are measured off side-on
# photographs: the glass on all of these starts above 60 % of the overall
# height, and the screens lie 44 to 56 degrees back from vertical. The KF50
# above is the exception: it stays registered to the K02 reference photo
# through tools/coachfit.py, which is better evidence for that one vehicle.
specs=json.loads((root/'src'/'bodies.json').read_text())
door_glass=json.loads((root/'src'/'door-glass.json').read_text())
def profile(atlas,shape):
    return [a[:9]+list(station) for a,station in zip(atlas,shape)]
espass=profile(van,[
 (.304,.903,-2.128,2.045),(.478,.959,-2.207,2.125),(.683,.952,-2.199,2.105),
 (.935,.942,-2.118,2.078),(1.275,.918,-1.89,2.055),(1.545,.882,-1.5,1.995),
 (1.796,.836,-1.1,1.918),(1.945,.77,-.89,1.835),(2.025,.667,-.61,1.675)])
# ST100 has very little bonnet, a nearly vertical lower cab, slim pillars
# and a substantially shorter wheelbase than an APV. Its tailgate leans
# forward from the waist, which is what makes a Carry recognisable.
classic=profile(van,[
 (.299,.892,-2.144,2.054),(.483,.96,-2.21,2.128),(.666,.941,-2.134,2.058),
 (.994,.94,-2.137,2.06),(1.3,.927,-1.99,2.04),(1.565,.891,-1.76,1.95),
 (1.836,.861,-1.47,1.84),(1.967,.814,-1.32,1.757),(2.044,.742,-1.1,1.645)])
for row in classic:row[1]-=5;row[2]-=5
futura=profile(van,[
 (.29,.925,-2.13,2.04),(.486,.96,-2.21,2.128),(.644,.944,-2.15,2.075),
 (.966,.943,-2.115,2.062),(1.3,.93,-1.93,2.04),(1.55,.89,-1.69,1.945),
 (1.807,.853,-1.38,1.832),(1.944,.8,-1.21,1.748),(2.03,.71,-.97,1.625)])
# The Gran Max and the APV are not cab-over boxes. Both have a short,
# falling bonnet with the scuttle well behind the lamps.
modern=profile(van,[
 (.308,.91,-2.18,2.046),(.485,.96,-2.21,2.128),(.669,.953,-2.18,2.09),
 (.965,.944,-2.15,2.085),(1.285,.93,-1.79,2.075),(1.575,.906,-1.46,2.045),
 (1.83,.878,-1.15,2.005),(1.977,.812,-.98,1.955),(2.061,.737,-.72,1.845)])
apv=profile(van,[
 (.279,.905,-2.095,2.019),(.447,.96,-2.21,2.128),(.64,.944,-2.165,2.07),
 (.955,.944,-2.11,2.065),(1.285,.918,-1.57,2.045),(1.53,.88,-1.22,1.945),
 (1.79,.852,-.88,1.835),(1.955,.772,-.72,1.752),(2.032,.692,-.47,1.62)])
kapsul=profile(kijang,[
 (.305,.893,-2.124,2.056),(.478,.96,-2.21,2.128),(.634,.947,-2.174,2.082),
 (.94,.944,-2.132,2.052),(1.01,.925,-2.045,2.05),(1.235,.899,-1.1,2.028),
 (1.49,.865,-.82,1.94),(1.765,.814,-.5,1.835),(1.876,.758,-.37,1.757),
 (1.964,.68,-.13,1.62)])
families=[
 ('van','angkot',espass,(501,526,773),(541,755,791,1134,714,884),(-1.408,206,948,1151)),
 ('classic','carry',classic,(479,502,776),(519,749,790,1140,719,886),(-1.342,220,952,1150)),
 ('futura','carry',futura,(479,502,776),(519,749,790,1140,719,886),(-1.354,220,952,1150)),
 ('long','kijang',kijang,(601,622,864),(630,860,896,1170,755,912),(-1.547,211,962,1158)),
 ('kapsul','kijang',kapsul,(601,622,864),(630,860,896,1170,755,912),(-1.403,211,962,1158)),
 ('modern','mikro',modern,(499,520,765),(542,750,770,1130,720,872),(-1.453,206,948,1157)),
 ('apv','mikro',apv,(499,520,765),(542,750,770,1130,720,872),(-1.324,206,948,1157))]
# A shared, detailed Cabin.blend is fitted between the windscreen rake
# and the rear wheel boxes, before the per-family scale to real metres.
# Axes are game coordinates (x,y,z scale followed by x,y,z translation).
cabins={
 'van':    (.977,.977,.921, 0,.012, .07),
 'classic':(.992,1.00,.996, 0,.004,-.043),
 'futura': (.992,1.00,.986, 0,.004,-.020),
 'long':   (.963,.955,.785, 0,.017, .363),
 'kapsul': (.946,.940,.731, 0,.024, .407),
 'modern': (.992,.982,.975, 0,.010, .046),
 'apv':    (.961,.949,.862, 0,.020, .163),
}
def xyz(v):return (v[0],-v[2],v[1])
def mix(a,b,t):return a+(b-a)*t
def sample(rows,value,key):
    for a,b in zip(rows,rows[1:]):
        if value>=b[key]:
            t=max(0,min(1,(value-a[key])/(b[key]-a[key])))
            return [mix(x,y,t) for x,y in zip(a,b)]
    return rows[-1]
class Part:
    def __init__(self,title,channel='paint'):
        self.title,self.channel=title,channel
        self.faces=[];self.lookup={};self.points=[];self.uv=[];self.bake=[]
    def vertex(self,pt):
        key=tuple(pt)
        if key not in self.lookup:
            self.lookup[key]=len(self.points)
            self.points.append(xyz(pt[:3]))
            self.uv.append((pt[3]/1254,1-pt[4]/1254))
            self.bake.append(pt[5])
        return self.lookup[key]
    def face(self,*points):
        f=tuple(dict.fromkeys(self.vertex(p) for p in points))
        if len(f)>2:self.faces.append(f)
    def skin(self,rows,reverse=False):
        for lower,upper in zip(rows,rows[1:]):
            for j in range(len(lower)-1):
                f=(lower[j],lower[j+1],upper[j+1],upper[j])
                self.face(*(f[::-1] if reverse else f))
    def finish(self):
        mesh=bpy.data.meshes.new(self.title)
        mesh.from_pydata(self.points,[],self.faces)
        mesh.update()
        uv=mesh.uv_layers.new(name='Atlas')
        bake=mesh.attributes.new(name='Exposure',type='FLOAT',domain='POINT')
        bake.data.foreach_set('value',self.bake)
        uv.data.foreach_set('uv',[x for loop in mesh.loops for x in self.uv[loop.vertex_index]])
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        obj=bpy.data.objects.new(self.title,mesh);collection.objects.link(obj)
        obj['channel']=self.channel
        obj.location.x=spacing;obj.data.materials.append(coat if self.channel=='roof' else atlas)
def block(name,pos,size,hexcolor,r=0,channel='trim'):
    # Construct in local space without rebuilding the entire Blender
    # dependency graph for every buckle, bolt and bevel.
    m=bpy.data.meshes.new(name)
    x,z,y=(v*.5 for v in size)
    m.from_pydata([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),
                   (-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[],
                   [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    m.update()
    o=bpy.data.objects.new(name,m);o['channel']=channel
    collection.objects.link(o)
    o.location=xyz(pos);o.location.x+=spacing
    o.data.materials.append(material(hexcolor))
    if r:
        mod=o.modifiers.new('Rolled edge','BEVEL');mod.width=r;mod.segments=3 if r<.015 else 5
def material(color):
    m=bpy.data.materials.get(color)
    if not m:
        m=bpy.data.materials.new(color)
        m.diffuse_color=[(v/255.)**2.2 for v in bytes.fromhex(color)]+[1.]
    return m
def paint(name):
    m=bpy.data.materials.new(name);m.use_nodes=True
    tex=m.node_tree.nodes.new('ShaderNodeTexImage')
    tex.location=(-470,140)
    tex.image=bpy.data.images.load(str(root/'public/art'/f'{name}.webp'));tex.image.pack()
    m.node_tree.links.new(tex.outputs[0],m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
    return m
# Rounded wraparound panels turn gradually into the side. The windscreens
# bow at the centre, with separate radii for the bonnet and tailgate.
widths=tuple(sin(i*pi/56) for i in range(-28,29))
radii={'van':(.145,.132,.058),'classic':(.073,.076,.046),'futura':(.114,.102,.06),
       'long':(.122,.093,.066),'kapsul':(.131,.145,.071),'apv':(.142,.124,.062),'modern':(.118,.112,.045)}
def cap(r,k,rear):
    y,w,f,z=r[9:]
    if rear:
        breadth=reach=radii[family][1]*(.92 if y<.67 else 1)
        bow=.037*(.55+.45*min(1,y))
    else:
        # Half-ellipses start the turn under the reflector instead of
        # pinching it into the last few centimetres at the corner. Keeping
        # reach independent of breadth leaves the front arches untouched.
        #       shoulder breadth, wing return, horizontal bow, vertical bow
        breadth,reach,bow,belly={
            'classic':(.158,.105,.042,.012),
            'futura': (.219,.138,.062,.018),
            'long':   (.243,.103,.052,.013),
            'kapsul': (.355,.168,.091,.021),
            'van':    (.391,.173,.118,.022),
            'apv':    (.324,.163,.083,.021),
            'modern': (.383,.213,.124,.023),
        }[family]
        a=max(0,min(1,(y-.89)/(.29 if family in ('kapsul','long') else .38)))
        a=a*a*(3-2*a)
        breadth=mix(breadth,radii[family][0],a)
        reach=mix(reach,radii[family][0],a)
        # Each windscreen is cold bent in plan and pitched forward to the
        # matching scuttle. Keep the horizontal radius steady across the
        # glass so a reflected streetlight follows one uninterrupted arc.
        screen={'classic':.053,'futura':.066,'van':.128,'long':.087,
                'kapsul':.121,'apv':.101,'modern':.115}[family]
        bow=mix(bow,screen,a)
        # The crown eases into a straight datum for the plate and a
        # softer rolled hood hem above the lens. Keep the outer seam fixed.
        weight=(1-k*k)
        shoulder=math.exp(-((y-.939)/.101)**2)
        f-=belly*weight*math.exp(-((y-.793)/.192)**2)
        y+=shoulder*weight*(.012 if family in ('long','classic') else .021)
    t=max(0.,min(1.,(abs(k)*w-w+breadth)/breadth))
    depth=reach*(1-math.sqrt(1-t*t))+bow*k*k
    if not rear:
        # Press the lamp carrier and grille into the sheet metal between
        # a rolled bonnet hem and a turned-under valance. Every optic and
        # its return samples this same channel, including the corner lens.
        v=r[3]
        top,base=(340,438) if family in ('classic','futura') else (369,448) if family in ('long','kapsul') else (355,428)
        lower=max(0,min(1,(base+10-v)/18))
        upper=max(0,min(1,(v-top+10)/18))
        lip=lower*upper
        recess=.012 if family=='van' else .031 if family in ('apv','kapsul') else .024
        depth+=recess*lip*lip*(3-2*lip)*(1-.84*t*t)
        if family!='van':depth-=.008*math.exp(-((v-top+9)/6)**2)*(1-t)
    if rear and family in ('apv','modern','kapsul'):
        depth+=.022*math.exp(-((y-.786)/.139)**6-(abs(k)/.416)**8)
        depth-=.011*math.exp(-((y-.935)/.032)**2-(abs(k)/.483)**8)
        depth-=.007*math.exp(-((y-.623)/.034)**2)
    if family=='van':
        if not rear:
            # A stamped lip below the lamps, a softly raised bonnet and a
            # shallow plinth so the registration plate reads squarely.
            depth-=.019*math.exp(-((y-.606)/.056)**2)
            depth-=.017*math.exp(-((y-1.049)/.093)**2)*(1-k*k)
            depth-=.012*math.exp(-((y-1.054)/.11)**2-((abs(k)-.526)/.086)**2)
        else:
            # Shallow pressed number-plate recess and tailgate crease.
            depth+=.017*math.exp(-((y-.802)/.131)**4-(abs(k)/.36)**6)
            depth-=.008*math.exp(-((y-.623)/.043)**2)
    if family in ('classic','futura'):
        if rear:
            # Pressed plate recess, sill and the top of the hatch handle.
            depth+=.023*math.exp(-((y-.782)/.138)**6-(abs(k)/.405)**10)
            depth-=.011*math.exp(-((y-.928)/.024)**2-(abs(k)/.42)**8)
        else:
            # The cab front is raked above the square lamp rail. Narrow
            # rolled returns keep the shoulders at the A-pillars.
            depth-=.019*math.exp(-((y-1.001)/.032)**2)
            depth-=.015*math.exp(-((y-1.117)/.135)**2-((abs(k)-.864)/.062)**2)
    if family in ('long','kapsul'):
        # Distinctive raised hood shoulders, a broad central bonnet and a
        # shallow pressed recess around the rear plate, all tied to the atlas.
        if rear:
            depth+=.013*math.exp(-((y-.776)/.142)**4-(abs(k)/.388)**6)
        elif .907<y<1.177:
            deck=sin(pi*(y-.907)/.27)**2
            y+=deck*(.023*(1-k*k)+.013*math.exp(-((abs(k)-.68)/.136)**2))
            y-=deck*.003*math.exp(-((abs(k)-.805)/.041)**2)
    # The top edge of a pressed header curves over the glass. Carry this
    # crossfall all the way into the roof patch, with no gap at the rails.
    top={'van':2.025,'classic':2.044,'futura':2.03,'long':1.99,
         'kapsul':1.964,'apv':2.032,'modern':2.061}[family]
    blend=max(0,min(1,(y-top+.34)/.34))
    y+=radii[family][2]*.48*(1-k*k)*blend*blend*(3-2*blend)
    return (w*k,y,z-depth if rear else f+depth)
def taper(rows):
    # Monotone cubic Hermite interpolation softens the shoulder and roof
    # returns. Extrema at the bumper lip and pressed swage remain sharp.
    def tangent(i,k):
        if i==0:return rows[1][k]-rows[0][k]
        if i==len(rows)-1:return rows[-1][k]-rows[-2][k]
        a=rows[i][k]-rows[i-1][k];b=rows[i+1][k]-rows[i][k]
        return 0 if a*b<=0 else 2*a*b/(a+b)
    bands=[]
    for i,(p,q) in enumerate(zip(rows,rows[1:])):
        steps=7 if i in (0,2,3,len(rows)-3,len(rows)-2) else 8 if i>=len(rows)-5 else 4
        for j in range(steps):
            t=j/steps
            row=[mix(p[k],q[k],t) for k in range(len(p))]
            for k in (10,11,12):
                row[k]=mix(p[k],q[k],t*t*(3-2*t))+t*(1-t)*((1-t)*tangent(i,k)-t*tangent(i+1,k))
            bands.append(row)
    # Fixed panel datum across all the door skins and a single,
    # continuous roll above the waist rail.
    long=family in ('long','kapsul')
    belt=rows[-5][9]-.018
    # Tumblehome, crown of the side glazing, windscreen sag and rear
    # screen sag in body coordinates. A coach-built Carry has a nearly
    # upright greenhouse. APV and Espass have softer, swept screen corners.
    side_bow,front_bow,rear_bow={
        'classic':(.007,.012,.008), 'futura':(.008,.017,.009),
        'long':(.010,.018,.009), 'kapsul':(.012,.026,.013),
        'van':(.014,.024,.012), 'apv':(.012,.023,.007),
        'modern':(.008,.019,.005)
    }[family]
    scuttle,header,roof=rows[-5],rows[-3],rows[-1]
    # Each side section rolls under at the sill, swells over the hips
    # and turns inward through the shoulder. End the pressed shoulder
    # tangentially to the daylight opening instead of a planar door.
    sill,hip,belt_w={
        'classic':(.909,.946,.932),'futura':(.897,.95,.931),
        'long':(.9,.942,.925),'kapsul':(.887,.947,.918),
        'van':(.89,.948,.918),'modern':(.883,.944,.925),
        'apv':(.882,.948,.919)
    }[family]
    def cubic(a,b,t,da=0.,db=0.):
        return mix(a,b,t*t*(3-2*t))+t*(1-t)*((1-t)*da-t*db)
    waist=.92 if long else .895 if family=='modern' else .855
    lean=(header[10]-belt_w+4*side_bow)/(header[9]-belt)
    def door(y):
        if y<.56:
            t=(y-rows[0][9])/(.56-rows[0][9])
            return cubic(sill,hip-.014,t,.072,.015)
        if y<waist:return cubic(hip-.014,hip,(y-.56)/(waist-.56),.018)
        return cubic(hip,belt_w,(y-waist)/(belt-waist),0.,lean*(belt-waist))
    upper_w=header[10]
    slope=(upper_w-belt_w-4*side_bow)/(header[9]-belt)
    roll=roof[9]-header[9]
    # Continue the glass tangent into the roof in *both* elevations.
    # The old treatment rolled the side inwards while the front still
    # followed a vertical pillar, leaving a notch above the windscreen.
    def roof_corner(k,bow,h,a):
        run=roof[k]-header[k]
        tangent=(header[k]-scuttle[k]+4*bow)/(header[9]-scuttle[9])
        return header[k]+roll*tangent*h+(run-roll*tangent)*(1-cos(a))
    for r in bands:
        y=r[9]
        if y<=belt:r[10]=door(y)
        if belt<y<header[9]:
            t=(y-belt)/(header[9]-belt)
            r[10]=mix(belt_w,upper_w,t)+4*side_bow*t*(1-t)
        if y>=header[9]:
            # A rolled roof shoulder meets the window at the same tangent.
            # Re-space the last stations to resolve the almost horizontal
            # return without adding another row to the exported shell.
            t=(y-header[9])/roll
            a=t*math.pi/2
            h=math.sin(a)
            r[10]=roof[10]+(upper_w-roof[10])*math.cos(a)+slope*roll*h*(1-h)
            r[9]=header[9]+h*roll
            r[11]=roof_corner(11,front_bow,h,a)
            r[12]=roof_corner(12,-rear_bow,h,a)
        if scuttle[9]<y<header[9]:
            # Convex vertical sections, without the inflection that a
            # sinusoid introduced at the top and bottom of the screen.
            t=(y-scuttle[9])/(header[9]-scuttle[9])
            r[11]=mix(scuttle[11],header[11],t)-front_bow*4*t*(1-t)
            r[12]=mix(scuttle[12],header[12],t)+rear_bow*4*t*(1-t)
        if not long and rows[2][9]<=y<=scuttle[9]:
            # Keep the sheet tangent across the lamp brow. The Espass
            # has a rounded snout, the Carry a flat pressed lamp panel.
            lamp,brow=rows[2:4]
            rake={'van':.72,'classic':.055,'futura':.24,'apv':.61,'modern':.17}[family]
            p,q=(lamp,brow) if y<brow[9] else (brow,scuttle)
            span=q[9]-p[9]
            base=(header[11]-scuttle[11]-4*front_bow)/(header[9]-scuttle[9])
            low,high=(0.,rake) if y<brow[9] else (rake,base)
            r[11]=cubic(p[11],q[11],(y-p[9])/span,low*span,high*span)
    # Carry side embosses and the return on the Super waistline are
    # pressed into the actual sheet. Extra cross sections follow the
    # atlas so the bead flows through door shuts, including at the arch.
    ridges={
        'long':[(.55,.006),(.943,.008)],'kapsul':[(.532,.007),(.975,.005)],
        'classic':[(.492,.009),(.837,.011),(1.084,.007)],
        'futura':[(.514,.007),(.887,.007),(1.068,.005)],
        'van':[(.51,.006),(.927,.005)],'apv':[(.505,.004),(.949,.006)],
        'modern':[(.492,.005),(.932,.003)]
    }[family]
    shaped=[]
    for a,b in zip(bands,bands[1:]):
        shaped.append(a)
        for cy,depth in ridges:
            for dy in (-.039,-.015,.009,.021,.036):
                y=cy+dy
                if a[9]+.004<y<b[9]-.004:
                    shaped.append([mix(u,v,(y-a[9])/(b[9]-a[9])) for u,v in zip(a,b)])
    bands=shaped+[bands[-1]]
    for r in bands:
        for centre,depth in ridges:
            d=r[9]-centre
            r[10]+=depth*(math.exp(-((d-.008)/.023)**2)-.45*math.exp(-((d+.015)/.013)**2))
    return bands+[rows[-1].copy()]
def moulding(path,project,label,half=3.2):
    """Sweep a rounded EPDM section over a closed window run in the atlas."""
    # Keep leading corners round. Sample the long stretches at the same
    # frequency as the cab sections, especially along a steep A-pillar.
    pts=[]
    for a,b in zip(path,path[1:]+path[:1]):
        n=max(1,math.ceil(math.dist(a,b)/18))
        pts.extend((mix(a[0],b[0],j/n),mix(a[1],b[1],j/n)) for j in range(n))
    run=[]
    for j,(u,v) in enumerate(pts):
        a,b=pts[j-1],pts[(j+1)%len(pts)]
        du,dv=b[0]-a[0],b[1]-a[1]
        k=half/math.hypot(du,dv)
        run.append([project(u-dv*k*o,v+du*k*o,d) for o,d in
            [(-1.,-.003),(-.85,.004),(-.46,.009),(.39,.011),(.76,.008),(1.,-.003)]])
    solid('GEO-'+label,run+run[:1],'202126')

def windscreen(sections,rear):
    key=0 if rear else 3
    def station(u,v,h):
        # Use exactly the same longitudinal and transverse interpolation
        # as the shell. The relaxed lip sinks 3 mm into the painted metal.
        for a,b in zip(sections,sections[1:]):
            if v>=b[key]:break
        t=(a[key]-v)/(a[key]-b[key])
        lo,hi=(mix(a[key+n],b[key+n],t) for n in [1,2])
        w=(2*(u-lo)/(hi-lo)-1)*(1 if rear else -1)
        w=max(-.987,min(.987,w))
        for c,d in zip(widths,widths[1:]):
            if w<=d:break
        def span(r):
            return [mix(e,f,(w-c)/(d-c)) for e,f in zip(cap(r,c,rear),cap(r,d,rear))]
        x,y,z=(mix(e,f,t) for e,f in zip(span(a),span(b)))
        return x,y,z+h*(1 if rear else -1)
    if rear:
        cx,top,bottom,a,b=(319,65,255,207,231) if family in ('long','kapsul') else (318,69,250,194,222)
    else:
        cx,top,bottom,a,b=(938,67,254,188,234) if family in ('long','kapsul') else (938,69,262,195,238)
    half=[(a-19,top),(a-10,top+2),(a-4,top+7),(a,top+15),
          ((a+b)*.5+3,(top+bottom)*.5),(b,bottom-16),(b-2,bottom-6),(b-6,bottom-2),(b-15,bottom)]
    path=[(cx+x,y) for x,y in half]+[(cx-x,y) for x,y in reversed(half)]
    moulding(path,station,'Tailgate gasket' if rear else 'Windscreen gasket',3.55)

def carry_hatch(sections):
    # Keep the weathering, route artwork and red/amber lenses on the
    # original paint sheet, but roll the pressings into the corner in 3D.
    def hatch(u,v,d):
        r=sample(sections,v,0)
        k=min(.997,max(-.997,2*(u-r[1])/(r[2]-r[1])-1))
        x,y,z=cap(r,k,True)
        turn=max(0,(abs(k)-.906)/.094)
        return (x+math.copysign(d*turn**2,x),y,z+d*(1-.6*turn))
    for side in (-1,1):
        def marker(u,v,d):
            return hatch(u if side<0 else 627-u,v,d)
        moulding([(54,305),(80,305),(87,309),(89,423),(85,431),(52,431)],marker,'Carry tail lamp boot',2.55)
        lamps=Part('GEO-Wrapped tail lenses')
        for top,bottom in [(307,340),(342,361),(363,429)]:
            glass=[]
            for j in range(8):
                v=mix(top,bottom,j/7)
                row=[]
                for i in range(11):
                    u=mix(53,87,i/10)
                    dome=sin(pi*i/10)*sin(pi*j/7)
                    d=.011+.018*dome+.002*(i%2)
                    row.append((*marker(u,v,d),mix(45,86,i/10) if side<0 else mix(582,540,i/10),v,.86+.23*dome+.11*(i%2)))
                glass.append(row)
            lamps.skin(glass,side<0)
        lamps.finish()
        for v in (341,362,431):
            solid('GEO-Lens partition',[[marker(u,v-1,.013),marker(u,v+1,.013)] for u in (53,56,62,70,78,87)],'282324')
        solid('GEO-Rear door reveal',[[marker(u,v,.006),marker(u+1.8,v,.006)]
             for u,v in [(90,288),(91,333),(91,408),(92,445),(92,468),(96,475)]],'322427')
    # Curved overhang above the yellow registration with folded end caps.
    handle=Part('GEO-Pressed hatch grip')
    handle.skin([[(*hatch(u,v,h),u,v,l) for u in (200,208,225,258,315,381,411,424,428)]
                 for v,h,l in [(341,-.003,1),(345,.017,1.11),(350,.029,.94),(354,.028,.8),(358,-.001,.4)]],True)
    handle.finish()
    solid('GEO-Hatch latch',[[hatch(u,354,.029),hatch(u,359,.001)] for u in (251,312,373)],'17191b')
    moulding([(228,362),(235,359),(388,359),(396,363),(396,416),(392,421),(233,421),(228,416)],
             hatch,'Registration seal',1.55)
    for u in (244,380):
        block('GEO-Plate stud',hatch(u,366,.013),(.013,.013,.01),'827960',.003)

def folding_entry(rows,left,right,light):
    """A recessed two-leaf entrance over a deep step on the Gran Max."""
    mid=(left+right)*.5
    # Both tall panes use the central window island. Restore the full
    # mural width across the lower leaves just below the rubber seals.
    def position(r,s,depth=0):
        x=r[10]-.139+.032*(1-abs(2*s-1))
        return (-x-depth,r[9],mix(left,right,s))
    for leaf in (0,1):
        panel=Part('GEO-Folding passenger door')
        grid=[]
        for r in rows:
            v=r[6]
            if r[9]<.55:continue
            line=[]
            for j in range(17):
                t=j/16
                s=.5*(leaf+mix(.016,.984,t))
                u=mix(523,762,t) if v<886 else mix(525,762,s)
                line.append((*position(r,s),u,v,light*.87))
            grid.append(line)
        panel.skin(grid)
        panel.finish()
        for t in (0.,1.):
            s=.5*(leaf+t)
            solid('GEO-Leaf seal',[[position(r,s-.009,.006),position(r,s+.009,.006)]
                for r in rows if r[9]>=.55],'171a1e')
        # Metal lip and recessed lower weather strip.
        for d,y,col in [(.036,.559,'1b2025'),(.018,.582,'a1a7a9')]:
            block('GEO-Door lower channel',(-.817,y,mix(left,right,.25+.5*leaf)),
                  (.065,d,(right-left)*.5-.012),col,.006)
    for z in (left+.014,right-.014):
        for y in (.687,1.095):
            block('GEO-Folding hinge',(-.823,y,z),(.045,.093,.025),'929697',.006)
    block('GEO-Entry riser',(-.789,.454,mid),(.04,.205,right-left),'444951',.008)
    block('GEO-Entry pan',(-.853,.384,mid),(.198,.055,right-left),'788184',.01)
    for x in (-.918,-.877,-.836):
        block('GEO-Tread rib',(x,.415,mid),(.018,.009,right-left-.035),'c1c2bb')

def parked_slider(rows,start,length,light):
    """APV curbside door parked outside the rear wing on its runners."""
    # A complete outer pressing covers the forward part of the wheel.
    # The trailing edge folds around the roller and clears the sidewall.
    panel=Part('GEO-Open sliding passenger door')
    grid=[]
    for r in rows:
        v=r[6]
        line=[]
        for j in range(21):
            t=j/20
            reveal=.002 if j in (0,20) else .012
            x=r[10]+.078+reveal+.012*sin(t*pi)
            # Front edge of the glass sweeps away from the door pull.
            rake=.29*max(0.,min(1.,(v-718)/160))
            z=start-.022+length*(t+4*t*(1-t)**3*rake)
            # Use the central door island. The fixed quarter with the
            # route number and wheel cutout stays behind the moving leaf.
            u=mix(522,762,t if v<886 else t**.79)
            line.append((-x,r[9],z,u,v,light))
        grid.append(line)
    panel.skin(grid)
    panel.finish()
    for edge in (grid[0],grid[-1],[r[0] for r in grid],[r[-1] for r in grid]):
        solid('GEO-Slider return',[[(x,y,z),(x+.018,y,z),(x+.063,y,z)]
              for x,y,z,*_ in edge],'242f3a')
    for j,d in [(0,1),(-1,-1)]:
        solid('GEO-Slider seal',[[(x-.003,y,z),(x-.011,y,z+d*.009),(x-.009,y,z+d*.014)]
              for x,y,z,*_ in (r[j] for r in grid)],'202227')
    for label,x,w,h,d,c in [('Handle recess',-1.048,.029,.153,.134,'11171b'),
                            ('Handle pull',-1.066,.024,.124,.036,'36393a')]:
        block('GEO-Slider '+label,(x,1.01,start+.099),(w,h,d),c,.01)
    for z in (start+.086,start+length-.084):
        block('GEO-Slider bracket',(-.916,.409,z),(.171,.036,.073),'36393a',.007)

def shell(rows,joints,glass,axles,texture):
    sections=taper(rows)
    utility=family in ('long','kapsul')
    # Each scanline has only two endpoints. Cache them once instead of
    # evaluating the lamp recess, bonnet and hatch for every wing vertex.
    endpoints={id(r):(cap(r,1,False)[2],cap(r,1,True)[2]) for r in sections}
    # The sliding-door posts are straight in the body jig. An atlas
    # scanline is never allowed to move them, even at a wheel arch.
    bpost,cpost={
        'van':(-.234,.477),'classic':(-.539,.292),'futura':(-.567,.285),
        'long':(.049,.617),'kapsul':(.041,.747),
        'modern':(-.349,.533),'apv':(-.294,.493)
    }[family]
    assert axles[0]+(radius+.055)/sz<bpost<cpost<axles[1]-(radius+.05)/sz
    uB,uC=joints[1:]
    # Centre of the photographed front door seam at each atlas height.
    # The three cab-over sheets have different hinge positions and rakes.
    # A constant U on a curved seam makes it wander across the wheel lip.
    hinge={'angkot':[(866,195),(890,191.5),(930,189.5),(1010,188.5)],
           'carry': [(870,163.5),(900,145),(932,126.5),(940,124.5),(980,120.5),(1020,117.5)],
           'mikro': [(866,185),(890,178.5),(920,176.5),(1010,176.5)],
           'kijang':[(910,324),(1010,324)]}[texture]
    def hinge_u(v):
        for (a,u),(b,w) in zip(hinge,hinge[1:]):
            if v<=b:return mix(u,w,max(0,(v-a)/(b-a)))
        return hinge[-1][1]
    jamb_z={'long':-1.07,'kapsul':-1.07,'classic':-1.78,'futura':-1.67,
            'van':-1.53,'modern':-1.47,'apv':-1.2}[family]
    def shut(stock,start,seam):
        if stock>=seam:return start
        free=mix(start,bpost,(seam-stock)/(uB-stock))
        # Preserve the calibrated KF50 bonnet. Roll the shorter doors
        # into the A pillar only when there is no longer room for a return.
        span,run=(32,.088) if utility else (5,.058)
        t=max(0.,min(1.,(seam-stock)/span,(jamb_z-start)/run))
        return mix(free,jamb_z,t*t*(3-2*t))
    def return_size(stock,start,seam,z):
        # The grille can leave as little as 10 px for the whole apron.
        # Keep the last few pixels at door scale on both sides of the
        # hinge, then let the plain sheet take up the foreshortening.
        return min(4.,(seam-stock)*.5),min(.016,(z-start)*.5)
    def line_z(r,u):
        ends=endpoints.get(id(r))
        start,end=ends if ends else (cap(r,1,False)[2],cap(r,1,True)[2])
        # The Kapsul roof can start behind the vertical B-post. Continue
        # that post into the roof with a fair lead instead of folding it.
        b=max(bpost,start+.114)
        if u<uB:
            seam=hinge_u(r[6])
            if r[7]<seam:
                z=shut(r[7],start,seam)
                if u<seam:
                    if not utility:
                        du,dz=return_size(r[7],start,seam,z)
                        if u>=seam-du:return z+(u-seam)*dz/du
                        return mix(start,z-dz,(u-r[7])/(seam-du-r[7]))
                    return mix(start,z,(u-r[7])/(seam-r[7]))
                return mix(z,b,(u-seam)/(uB-seam))
            return mix(start,b,(u-r[7])/(uB-r[7]))
        if u<=uC:return mix(b,cpost,(u-uB)/(uC-uB))
        return mix(cpost,end,(u-uC)/(r[8]-uC))
    # Coordinates in each of the four paint sheets at the turn of the
    # A-pillar. Remove the foreshortened second lamp on the side view.
    edges=([69,69,69,69,77,329,382,443,479,525] if utility else
           [119,119,119,119,176,245,310,361,405] if family=='van' else
           [107,107,107,107,135,209,256,315,365] if family in ('classic','futura') else
           [116,116,116,116,159,234,297,355,416])
    for r in sections:
        for i,(a,b) in enumerate(zip(rows,rows[1:])):
            if r[9]<=b[9]+1e-6:break
        r[7]=mix(edges[i],edges[i+1],(r[9]-a[9])/(b[9]-a[9]))
        r[8]=min(r[8],1213 if utility else 1193)
        # Keep D-post width through the quarter glass. The painted
        # window corners should follow the body, not kink at each UV row.
        if r[9]<rows[-3][9]:
            r[8]=1204 if utility else 1179 if family=='van' else 1187
        else:
            t=(r[9]-rows[-3][9])/(rows[-1][9]-rows[-3][9])
            r[8]=mix(1204 if utility else 1179 if family=='van' else 1187,rows[-1][8],t*t)

    for rear in [False,True]:
        panel=Part('Tailgate' if rear else 'Front fascia')
        grid=[]
        for row in sections:
            v,l,h=row[:3] if rear else row[3:6]
            grid.append([(*cap(row,k,rear),mix(l,h,.5+.5*k if rear else .5-.5*k),v,.87 if rear else 1.02) for k in widths])
        panel.skin(grid,not rear);panel.finish()
        windscreen(sections,rear)
    if family in ('classic','futura'):carry_hatch(sections)
    top=rows[-1];roof=Part('Crowned pressed roof','roof')
    grid=[]
    for j in range(25):
        t=j/24;pts=[]
        for i,k in enumerate(widths):
            x,y,a=cap(top,k,False);b=cap(top,k,True)[2]
            y+=radii[family][2]*.52*(1-k*k)*4*t*(1-t)
            # A stamped channel has rounded shoulders and closed, eased
            # ends. Retain the centre datum for the route light and rack.
            d=max(0,min(1,(t-.066)*9,(.934-t)*9))
            stamp=.010 if family in ('classic','futura','long') else .007
            rib=min(abs(abs(i-28)-n) for n in (6,13,19))
            y+=stamp*d*d*(3-2*d)*(.95 if rib==0 else .36 if rib==1 else 0)
            pts.append((x,y,mix(a,b,t),1254*(-1.5+k/2),1254*(1-t),1))
        grid.append(pts)
    roof.skin(grid,True);roof.finish()
    doorTop=next(i for i,r in enumerate(sections) if r[6]<=(755 if utility else 714))
    base=next(i for i,r in enumerate(sections) if r[9]>=.352)
    openrows=sections[base:doorTop+1]
    for side in [-1,1]:
        flank=Part('Passenger panels' if side==-1 else 'Driver panels')
        light=1.02 if side==-1 else .81
        isopen=side<0
        frontDoor,backDoor=joints[1:]
        # Roll each side pane about its own jambs as well as the vertical
        # tumblehome. The glass, seals and sliding tracks sample this same
        # surface. The B post and the passenger entrance stay fixed.
        crown={'classic':.01,'futura':.015,'van':.022,'long':.014,
               'kapsul':.024,'apv':.025,'modern':.019}[family]
        def pane(r,u):
            v=r[6]
            t=(v-glass[4])/(glass[5]-glass[4])
            if not 0<t<1:return 0.
            if u<frontDoor:
                a=max(r[7],mix(450,354,t) if utility else
                      mix(278,204,t) if family in ('classic','futura') else mix(322,224,t))
                b=588 if utility else 458 if family in ('classic','futura') else 477
            elif u<backDoor:
                if isopen:return 0.
                a,b=glass[:2]
            else:
                a,b=glass[2:4]
            if not a<u<b:return 0.
            s=(u-a)/(b-a)
            return crown*16*s*(1-s)*t*(1-t)
        def vertex(row,u):
            z=line_z(row,u)
            return (side*(row[10]+pane(row,u)+press(row[9],z)),row[9],z,u,row[6],light)
        # Broad return of the front and rear fenders. A superellipse passes
        # through the wheel lip and tapers into the surrounding quarter
        # panel without leaving a flat vertical wall above the arch.
        power={'long':.704,'kapsul':.9,'classic':.846,'futura':.69,'modern':.81,'apv':.72,'van':.84}[family]
        fade,depth={'long':(.104,.023),'classic':(.104,.018),'kapsul':(.17,.035),
                    'futura':(.127,.022),'van':(.166,.029),'modern':(.154,.032),'apv':(.175,.033)}[family]
        # Vertical clearance above the tyre, independent of wheel radius.
        lift={'classic':.057,'futura':.068,'van':.044,'modern':.066,
              'apv':.062,'long':.034,'kapsul':.049}[family]
        # The old door dome ran into every wing as a single convex bulge.
        # Keep the original maximum section, but pull the lower door in,
        # follow the waist pressing and turn the metal over the wheel lip.
        # Each body uses its own factory swage station from taper().
        waist,relief,flute={
            'classic':(.837,.011,.006), 'futura':(.887,.009,.006),
            'long':(.943,.010,.008), 'kapsul':(.975,.007,.004),
            'van':(.927,.008,.004), 'apv':(.949,.007,.004),
            'modern':(.932,.006,.003)
        }[family]
        def ease(t):
            t=max(0.,min(1.,t))
            return t*t*(3-2*t)
        def press(y,z):
            if y>=1.17:return 0.
            # Fade out before the bumper wraps around the corner. The
            # return must meet the fascia without a change of tangent.
            taper=ease((1.765-abs(z))/.196)
            if not taper:return 0.
            belt=min(1,max(0,(y-.347)/.823))
            crown=(.010 if utility else .016)*sin(pi*belt)**2
            # A restrained rising shoulder and a shallow pressed channel
            # below it. Leave the glass and the boarding sill at datum.
            height=y-waist-.012*math.tanh(z*1.4)
            shoulder=relief*math.exp(-((height-.025)/.095)**2)
            hollow=flute*math.exp(-((height+.068)/.057)**2)
            scallop=relief*math.exp(-((y-.593)/.135)**2)
            away=min(abs(z-axles[0]),abs(z-axles[1]))*sz
            distance=(away**(2/power)+(max(0,y*sy-radius)*radius/(radius+lift))**(2/power))**(power/2)-radius
            # Broader fall-off at the shoulder, tighter where the return
            # folds under. The inner lip never intrudes into the opening.
            roll=1-ease((distance-.035)/(fade+.013))
            press_line=math.exp(-((distance-.066)/.025)**2)
            metal=depth*(.79*roll+.15*press_line)
            door=(shoulder-hollow-scallop)*(1-roll)*ease((1.17-y)/.08)
            return taper*(crown+door+metal)
        def wing(n):
            # Side skins run around the true tyre envelope. Concentric
            # strips form the rolled fender, folded edge and wheel tub.
            # Parametrising from the opening out keeps the arch circular
            # after applying the different longitudinal and height scales.
            hub=axles[n]
            cy=radius/sy
            contour=[-pi/2+j*pi/48 for j in range(49)]
            top=next(i for i,r in enumerate(sections) if r[6]<=(957 if utility else 982))
            edge=sections[top]
            height=edge[9]
            def arc(a,margin):
                # A Super has a distinctly squared wheel opening. The F80
                # sits between this and the circular Espass fender.
                y=cy+(radius+margin+lift)*max(0,cos(a))**power/sy
                if abs(a)>1.56:y=sections[0][9]
                return y,hub+(radius+margin)*math.copysign(abs(sin(a))**power,a)/sz
            def metal(y,z,w,lightness=1):
                # Compress only the wheel-arch paint into the rolled lip.
                # The straight seams of the door and its handle keep their
                # original coordinates from waist to sill.
                for lo,hi in zip(sections,sections[1:]):
                    if y<=hi[9]+1e-6:break
                t=(y-lo[9])/(hi[9]-lo[9])
                v=mix(lo[6],hi[6],t)
                end=mix(endpoints[id(lo)][n],endpoints[id(hi)][n],t)
                if n==0:
                    stock=mix(lo[7],hi[7],t)
                    u=mix(stock,uB,(z-end)/(bpost-end))
                    seam=hinge_u(v)
                    if stock<seam:
                        edge_z=shut(stock,end,seam)
                        if z>=edge_z:u=mix(seam,uB,(z-edge_z)/(bpost-edge_z))
                        elif utility:u=mix(stock,seam,(z-end)/(edge_z-end))
                        else:
                            du,dz=return_size(stock,end,seam,edge_z)
                            u=(seam+(z-edge_z)*du/dz if z>=edge_z-dz else
                               mix(stock,seam-du,(z-end)/(edge_z-dz-end)))
                else:
                    u=mix(uC,mix(lo[8],hi[8],t),(z-cpost)/(end-cpost))
                # Fit the atlas wheel opening over the true axle envelope.
                # Compress the left and right patches progressively as we
                # descend, so swages run horizontally through the fenders.
                # An abrupt UV cut at the edge formerly folded the bright
                # crease vertically down both sides of the rear arch.
                mural=family in ('apv','modern') and n==1
                start=1022 if mural else 985 if utility else 1008 if family in ('classic','futura') else 990
                cover=max(0,min(1,(v-start)/(1044-start)))
                cover=cover*cover*(3-2*cover)
                # On a short cab the hinge runs down to the wheel lip.
                # Keep its upper end fixed and fit only the return below.
                if not n and not utility:
                    cover=ease((v-1026)/36)
                near,far=hub-(radius+outer)/sz,hub+(radius+outer)/sz
                left,right=(115,334) if utility and not n else (116,347) if not n else (831,1076)
                a,b=(end,bpost) if not n else (cpost,end)
                u0,u1=(stock,uB) if not n else (uC,mix(lo[8],hi[8],t))
                if z<near:fit=mix(u0,max(left,u0+4),(z-a)/max(.01,near-a))
                elif z>far:fit=mix(right,u1,(z-far)/max(.01,b-far))
                else:fit=mix(max(left,u0+4),right,(z-near)/(far-near))
                # Keep the Mikrotrans skyline artwork registered to the
                # side of the van all the way down to the blue rocker.
                # Only move the narrow patch below the bottom of the decal.
                if mural:
                    cover=max(0,min(1,(v-start)/96))
                    cover=cover*cover*(3-2*cover)
                u=mix(u,fit,cover)
                # Stay above the tyre on sheets where the stock wheel
                # opening runs under the very short cab overhang.
                if v>1011:
                    dist=min(1,abs(u-axles[2+n])/128)
                    # The blue Espass has a rust patch at (185,1021).
                    # Stop above it instead of dragging it down the lip.
                    limit=(1011 if family=='van' and not n else 1013 if utility else 1020)+119*dist**3.45
                    if v>limit:v=limit+.038*(v-limit)
                return (side*(w+press(y,z)),y,z,u,v,light*lightness)
            def width(y):
                for a,b in zip(sections,sections[1:]):
                    if y<=b[9]:return mix(a[10],b[10],(y-a[9])/(b[9]-a[9]))
                return sections[-1][10]
            def bounds(r):
                if n==0:return endpoints[id(r)][0],vertex(r,frontDoor)[2]
                return vertex(r,backDoor)[2],endpoints[id(r)][1]
            outer=.042 if utility else .052
            # Run two columns through the join where the apron meets the
            # door. The ST100 hinge sits ahead of the arch. The others
            # meet the rolled edge, so split its rings at the same angles.
            lead=[]
            if n==0 and not utility:
                for z in (jamb_z-.016,jamb_z):
                    s=(z-hub)*sz/(radius+outer)
                    if s<=-1:
                        lead.append(z)
                    else:
                        a=math.asin(math.copysign(abs(s)**(1/power),s))
                        contour=[k for k in contour if abs(arc(k,outer)[1]-z)>.006]
                        contour.append(a)
                contour.sort()
            opening=[arc(a,outer) for a in contour]
            def strip(r):
                l,h=bounds(r);y=r[9]
                t=(y-sections[0][9])/(height-sections[0][9])
                a,b=opening[0][1],opening[-1][1]
                pts=[(y,mix(l,a,i/3)) for i in range(3)] if not lead else [(y,l)]+[(y,z) for z in lead]
                pts.extend((mix(v,height,t),z) for v,z in opening)
                pts.extend((y,mix(b,h,i/4)) for i in range(1,5))
                return pts
            lower=[[metal(v,z,width(v)) for v,z in strip(r)] for r in sections[:top+1]]
            flank.skin(lower,side>0)
            if n==0 and family=='van':
                # Fold the textured bumper around the front corners, stopping
                # just short of the rolled wing's lower leading edge.
                cover=[]
                for row in sections:
                    y=row[9]
                    if y>.684:break
                    front=cap(row,1,False)[2]
                    end=hub-(radius+outer)*max(0.,1-(max(y-cy,0)*sy/(radius+outer+lift))**(2/power))**(power/2)/sz-.008
                    line=[]
                    for t in (0,.1,.43,.84,1):
                        u=1191-20*t if side<0 else 686+20*t
                        w=row[10]+(.003 if t==0 else .011+.004*sin(pi*t))
                        line.append((side*w,y,mix(front-.003,end,t),u,437+(row[3]-431)*.84,1.0))
                    cover.append(line)
                flank.skin(cover,side>0)
                solid('Bumper return gap',[[(x,y,z),(x,y+.006,z),(x-side*.022,y+.006,z)] for x,y,z,*_ in cover[-1]],'2c3538')
            lips=[]
            # Rolled sheet with a narrow bead, a rounded outer crown and
            # a tight return into the tub. Use the original seven loops.
            span=outer-.019
            roll=[(outer-span*t,offset,exposure) for t,offset,exposure in (
                (0,0,1),(.23,.004,1.02),(.49,.009,1.06),(.70,.012,.97),
                (.88,.009,.84),(.98,-.003,.70),(1,-.027,.56))]
            for margin,delta,c in roll:
                row=[]
                for a in contour:
                    y,z=arc(a,margin)
                    row.append(metal(y,z,width(y)+delta,c))
                lips.append(row)
            flank.skin(lips,side<0)
            tub=[]
            for pt in lips[-1]:
                x,y,z=pt[:3]
                tub.append([(x,y,z),(side*.743,y,z),(side*.721,y-.038,z)])
            solid('Pressed inner wheel tub',tub,'1f2123')
            # Close the inboard face of the wheel well. In profile the
            # garage floor used to show through above the front tyres.
            liner=[]
            for _,y,z,*_ in lips[-1]:
                # Return the lining above the tyre rather than exposing
                # the outboard edge of the bench through the arch.
                clearance=max(.004,y-2*cy)
                liner.append([(side*.885,y,z),(side*.882,y-clearance,z),
                              (side*.747,y-clearance,z),(side*.746,sections[0][9]-.021,z)])
            solid('GEO-Wheel well liner',liner,'111216')
            # Match every point on the beltline, easing to an even spacing
            # above the glass so the screen print stays readable.
            l,h=(edge[7],frontDoor) if n==0 else (backDoor,edge[8])
            ts=[(p[3]-l)/(h-l) for p in lower[-1]]
            if not n and not utility:
                hinge_col=min(range(len(ts)),key=lambda j:abs(lower[-1][j][2]-jamb_z))
            upper=[]
            for row in sections[top:]:
                a,b=(row[7],frontDoor) if n==0 else (backDoor,row[8])
                ramp=min(1,(row[9]-height)/.34)
                us=[mix(a,b,mix(t,j/(len(ts)-1),ramp)) for j,t in enumerate(ts)]
                if not n and not utility and row is not edge:
                    # Keep the same two columns from the arch into the
                    # pillar. Choosing the closest column per row lets
                    # diagonal edges cut the painted joint into a zigzag.
                    seam=hinge_u(row[6])
                    if seam>a:
                        i=hinge_col
                        du,_=return_size(a,endpoints[id(row)][0],seam,line_z(row,seam))
                        fixed=[mix(a,seam-du,j/(i-1)) for j in range(i)]
                        fixed.extend(mix(seam,b,j/(len(us)-i-1)) for j in range(len(us)-i))
                        follow=ease((seam-a)/8)
                        us=[mix(u,v,follow) for u,v in zip(us,fixed)]
                if n and texture in ('kijang','mikro') and glass[4]-8<=row[6]<=glass[5]+8:
                    # The D-post in the source photograph leans farther
                    # than the converted body. Tuck the printed window
                    # edge under the new gasket instead of leaving a
                    # triangular reflection on the solid pillar.
                    v=row[6]
                    # Leave room for the rolled corners. Outside the
                    # aperture the exposed D-post is all painted metal.
                    d=max(0,min(19,glass[5]-v))
                    end=glass[3]-19+math.sqrt(d*(38-d))
                    outer_u=min(b,1189+max(0,v-750)*.42) if utility else b
                    edge_u=(min(1201,1173+.27*(v-774)) if utility else 1154)
                    edge_u=max(end+2,min(outer_u-2,edge_u))
                    i=min(range(1,len(us)-3),key=lambda j:abs(us[j]-end))
                    us[i]=end
                    pts=[vertex(row,u) for u in us[:i+1]]
                    for j in range(i+1,len(us)):
                        t=(j-i-1)/(len(us)-i-2)
                        p=vertex(row,mix(end+1.5,b,t))
                        pts.append((*p[:3],mix(edge_u,outer_u,t),*p[4:]))
                    upper.append(pts)
                else:
                    upper.append([vertex(row,u) for u in us])
            flank.skin(upper,side>0)
        for n in (0,1):wing(n)
        ranges=[] if isopen else [(frontDoor,backDoor,16)]
        for start,end,n in ranges:
            grid=[]
            for row in sections:
                a,b=start or row[7],end or row[8]
                grid.append([vertex(row,mix(a,b,j/n)) for j in range(n+1)])
            flank.skin(grid,side>0)
        if isopen:
            for section in (sections[:base+1],sections[doorTop:]):
                flank.skin([[vertex(row,mix(frontDoor,backDoor,j/6)) for j in range(7)] for row in section],False)
            step=sections[base][9]
            def jamb(r,u):
                x,y,z,_,_,_=vertex(r,u)
                return [(x-.004,y,z),(x+.024,y,z),(x+.128,y,z)]
            for u in [frontDoor,backDoor]:
                solid('Rubber door seal',[jamb(r,u) for r in openrows],'232529')
                # Turn the seal back along the steel pillar. A deep solid
                # panel here would cut through the near seat and roof grips.
                offset=-.043 if u==frontDoor else .043
                returnLip=[]
                for r in openrows:
                    x,y,z=jamb(r,u)[-1]
                    returnLip.append([(x,y,z),(x+.008,y,z+offset),(x-.065,y,z+offset)])
                solid('Pillar return',returnLip,'545355')
            left,right=[vertex(sections[base],u)[2] for u in (frontDoor,backDoor)]
            center=(left+right)/2;length=right-left
            # Only the curved steel sill belongs to the vehicle shell.
            # The inset step and scuff plate belong to the cabin.
            block('Door step',(-.929,step-.011,center),(.093,.042,length),'33373b',.009)
            block('Scuffed step rim',(-.962,step+.009,center),(.031,.022,length),'959188')
            topY=sections[doorTop][9]
            block('Door lintel',(-.694,topY+.024,center),(.177,.055,length+.06),'352f2c')
            if family=='modern':
                folding_entry(openrows,left,right,light)
            if family=='apv':
                parked_slider(openrows,right,length,light)
            # The non-player vans keep a cheap silhouette beneath opaque
            # window glass. It never appears inside a detailed cabin.
            def seat(name,position,size,c):
                x,y,z=position;w,h,d=size
                a,b,r,liftX,liftY,liftZ=cabins[family]
                block(name,(x*a+liftX,y*b+liftY,z*r+liftZ),(w*a,h*b,d*r),c,channel='simple')
            seat('Mat',(0,.365,.384),(1.725,.023,2.836),'373637')
            seat('Seat pedestal',(.622,.559,.704),(.43,.342,2.123),'27282e')
            seat('Vinyl seat',(.605,.751,.704),(.472,.128,2.123),'79513c')
            seat('Upholstered back',(.766,.988,.704),(.119,.395,2.123),'52332a')
            seat('Piping',(.374,.758,.704),(.017,.019,2.12),'bd9a75')
            seat('Front seat',(-.45,1.013,-.651),(.536,.537,.125),'30333a')
            seat('Headrest',(-.45,1.399,-.595),(.351,.209,.146),'373b40')
            seat('Rear upright',(-.665,1.103,.477),(.049,1.435,.047),'b9b9af')
            seat('Entry step',(-.818,.378,-.012),(.231,.032,.866),'87857f')
        flank.finish()
        def project(u,v,depth=0):
            r=sample(sections,v,6)
            z=line_z(r,u)
            return (side*(r[10]+pane(r,u)+press(r[9],z)+depth),r[9],z)
        def upright(u,v,depth):
            # Sliding lights move on two parallel rails. Their divider
            # stays upright even where the tailgate leans towards the cab.
            if u<=uC:return project(u,v,depth)
            mid=sample(sections,(glass[4]+glass[5])*.5,6)
            r=sample(sections,v,6)
            z=line_z(mid,u)
            return project(mix(uC,r[8],(z-cpost)/(cap(r,1,True)[2]-cpost)),v,depth)
        def slider(label,u,half,depth,stops,ink):
            # A thin channel grips the pane. A single face at full depth
            # reads as a floating wire in end views. Return both edges
            # into the glass and follow its curve between rail stations.
            cross=((-half,-.003),(-half,depth-.002),(-half+.65,depth),
                   (half-.65,depth),(half,depth-.002),(half,-.003))
            levels=[]
            for a,b in zip(stops,stops[1:]):
                n=math.ceil((b-a)/18)
                levels.extend(mix(a,b,j/n) for j in range(n))
            levels.append(stops[-1])
            solid(label,[[upright(u+off,v,d) for off,d in cross] for v in levels],ink)
        # Form the quarter light around the actual opening. The mirror
        # boot below it bolts to the door skin, clear of the moving sash.
        sash=door_glass[family]
        def opening(u,v,depth):
            r=sample(sections,v,6)
            return project(max(r[7]+4,u),v,depth)
        moulding(sash,opening,'Front door glazing channel',3.16)
        if utility:
            # Slightly proud edge catches the sun while the recessed shut
            # line remains visible along the front door and lower waist.
            edge=[]
            for row in sections:
                y=row[9]
                if y>1.155:break
                # The KF50 shut turns into the painted wheel arch below
                # the shoulder. Only the upright part has an exposed lip.
                if family=='long' and y<.935:continue
                edge.append([(side*(row[10]+press(y,-1.07+z)+d),y,-1.07+z)
                  for z,d in [(-.006,-.003),(-.004,.005),(.002,.006),(.005,-.003)]])
            solid('GEO-Front shut line',edge,'493838')
            for left,right in [(-1.062,bpost-.008),(1.48,1.943)]+([] if isopen else [(bpost+.008,cpost-.008)]):
                band=[]
                for y,d in ((.548,-.002),(.55,.005),(.554,.009),(.561,.009),(.566,.004),(.568,-.002)):
                    for a,b in zip(sections,sections[1:]):
                        if y<=b[9]:break
                    w=mix(a[10],b[10],(y-a[9])/(b[9]-a[9]))
                    band.append([(side*(w+press(y,z)+d),y,z) for z in
                                 (left,left+.018,mix(left,right,.25),mix(left,right,.5),
                                  mix(left,right,.75),right-.018,right)])
                solid('GEO-Sill rub strip',band,'432d29')
            center=-.684 if family=='long' else -.725
            mount=[]
            for y,start,end,height in [(1.183,-.139,.078,.014),(1.198,-.149,.083,.019),
                    (1.237,-.143,.085,.032),(1.286,-.106,.074,.027),
                    (1.317,-.071,.051,.019),(1.348,-.039,.018,.009)]:
                if family=='kapsul':y+=.03
                for a,b in zip(sections,sections[1:]):
                    if y<=b[9]:break
                w=mix(a[10],b[10],(y-a[9])/(b[9]-a[9]))
                mount.append([(side*(w+height*k-.002),y,center+mix(start,end,t))
                   for t,k in [(0,0),(.05,.71),(.17,1),(.89,1),(.96,.71),(1,0)]])
            solid('GEO-Mirror mounting boot',mount,'1d1f24')
        gaps=Part('Stamped door joints')
        # Stop at the actual header and step. The open doorway already
        # has a rolled rubber seal on both sides of the entrance.
        for u in (joints[:1] if isopen else joints):
            bands=[]
            for row in openrows:
                bands.append([(*project(u+dx,row[6],.005),u+dx,row[6],.24) for dx in (-1.2,1.2)])
            gaps.skin(bands,side>0)
            # Seat the dark join on the panel all the way down the post.
            # From head-on the painted ribbon alone is nearly edge-on.
            solid('GEO-Shut return',[[project(u,r[6],d) for d in (-.002,.005)]
                  for r in openrows],'2a2826')
        gaps.finish()
        if family in ('classic','futura','apv','modern'):
            carry=family in ('classic','futura')
            if carry:
                # Raised rain rail, recessed moving sash and both B-post
                # returns. No hardware crosses the open passenger entrance.
                solid('GEO-Pressed rain gutter',[[project(u,v,d) for v,d in
                    [(698,-.002),(700,.016),(704,.022),(707,.018),(709,.001)]]
                    for u in (339,379,479,502,776,902,1056,1135)],'484749')
                solid('GEO-Drip lip',[[project(u,701,.022),project(u,703,.023)]
                    for u in (343,479,502,776,902,1056,1131)],'aaa89b')
                for a,b in [(804,1137)]+([] if isopen else [(532,736)]):
                    solid('GEO-Slider channel',[[project(u,881,.014),project(u,886,.011)]
                          for u in (a,a+31,(a+b)/2,b-26,b)],'232424')
                if isopen:
                    a=frontDoor;b=backDoor
                    near,far=project(a,1071)[2],project(b,1071)[2]
                    # Passenger footboard with an extruded aluminium edge.
                    block('GEO-Boarding tread',(-.916,.322,(near+far)*.5),(.235,.059,far-near+.047),'303032',.011)
                    block('GEO-Bright step lip',(-1.031,.326,(near+far)*.5),(.011,.026,far-near+.029),'a9a89d',.004)
                    for x in (-.976,-1.002,-1.022):
                        block('GEO-Shoe grip',(x,.353,(near+far)*.5),(.009,.009,far-near-.016),'7d7a71')
                    for z in (near+.065,far-.065):
                        block('GEO-Step stay',(-.852,.277,z),(.31,.044,.046),'262629')
                else:
                    x,y,z=project(741,945,.008)
                    block('GEO-Sliding release',(x,y,z),(.031,.163,.079),'222327',.015)
                    block('GEO-Recessed latch',(x+.017,y,z-.006),(.016,.124,.023),'575758',.007)
            cx=436 if carry else 460
            x,y,z=project(cx,935 if carry else 916,.012)
            block('Lift recess',(x,y,z),(.026,.076,.178),'201f21',.012)
            block('Lift handle',(x+side*.016,y+.008,z),(.034,.043,.151),'424143',.013)
            block('Lock barrel',(x+side*.007,y-.082,z+.032),(.022,.037,.037),'989690',.011)
            block('Key slot',(x+side*.018,y-.082,z+.032),(.004,.018,.003),'19191b')
            if family in ('classic','futura'):
                # Fixed rear quarter behind the passenger slider. Reuse
                # a paint-only strip from the upper door rail.
                divider=Part('GEO-Quarter light pillar')
                samples=(717,719,724,736,751,769,793,819,847,871,880,885,890)
                # The long passenger windows on the Futura divide in
                # half. The shorter ST100 has a narrow rear quarter light.
                split=992 if family=='classic' else 965
                divider.skin([[(*upright(split+u,v,d),476+off,706,light*lum)
                    for u,d,off,lum in [(-11,.003,0,.48),(-10,.015,1,.86),(-7,.018,2,1),
                        (7,.018,6,1),(10,.015,7,.86),(11,.003,8,.48)]] for v in samples],side>0)
                divider.finish()
                for u in (split-15,split+11):
                    solid('GEO-Quarter seal',[[upright(u,v,.011),upright(u+4,v,.016)] for v in samples],'211f21')
                if family=='futura':
                    for u in (879,1055):
                        slider('GEO-Window slider',u,2,.012,samples[2:-2],'232425')
                    # Pressed engine vents behind the cab, above the sill.
                    for v in (1015,1025,1035):
                        solid('GEO-Cooling slot',[[project(u,v+off,d) for off,d in
                            [(-3,.004),(-2,.011),(2,.009),(3,.002)]]
                            for u in (424,431,448,452)],'292728')
            for u in (([] if isopen else [644]) if family in ('classic','futura') else ([977] if isopen else [644,977])):
                slider('Sliding glass track',u,2,.009,(728,755,804,840,872),'454847')
            if carry:
                solid('Glass seal',[[project(u,871,.009),project(u,876,.010)] for u in (220,307,393,cx+17)],'202126')
        if family=='van':
            x,y,z=project(466,921,.009)
            block('GEO-Espass recessed handle',(x,y,z),(.022,.069,.143),'343638',.01)
            block('GEO-Chrome lift',(x+side*.015,y+.005,z),(.026,.036,.121),'a6a9a2',.01)
            block('GEO-Barrel',(x+side*.01,y-.071,z+.013),(.022,.029,.029),'898b8b',.008)
            solid('GEO-Front window sash',[[project(u,867,.010),project(u,875,.012)] for u in (253,320,396,467)],'232525')
            for u in ([980] if isopen else [646,980]):
                slider('GEO-Slider',u,3,.010,(724,795,829,874),'3b3b39')
        if family=='long':
            # Rolled window surround, rain deflector and two-tone side flash.
            solid('GEO-Door waist rail',[[project(u,v,d) for v,d in [(910,.001),(913,.017),(917,.023),(935,.018),(939,.005)]]
                  for u in (334,372,437,522,595)],'252425')
            solid('GEO-Satin trim',[[project(u,913,.019),project(u,915,.022)] for u in (334,372,437,522,595)],'737476')
            solid('GEO-Rain guard',[[project(u,v,d) for v,d in [(744,.003),(747,.017),(759,.033),(768,.028)]]
                  for u in (474,523,596)],'343338')
            for i,col in enumerate(('306c89','b8b7b1')):
                solid('GEO-Sweep',[[project(u+66*i,v-.5*h,.012),project(u+66*i,v+.5*h,.012)]
                      for u,v,h in [(967,975,1),(989,963,12),(1008,961,23),(1044,967,14),(1064,970,1)]],col)
        if utility:
            # Grab handles and lock barrels sit proud of the painted door.
            # There is no floating rear handle across an open boarding step.
            for u in ([563] if isopen else [563,829]):
                x,y,z=project(u,956,.012)
                block('Door recess',(x,y,z),(.026,.081,.179),'231f20',.012)
                block('Lift handle',(x+side*.018,y+.012,z),(.031,.035,.151),'3d3c39',.009)
                block('Handle highlight',(x+side*.035,y+.028,z),(.008,.006,.137),'b8ada0')
                if u==563:
                    block('Key barrel',(x+side*.007,y-.089,z+.034),(.022,.031,.031),'999690',.007)
                    block('Key slot',(x+side*.018,y-.089,z+.034),(.004,.017,.003),'1c1817')
            # Rain rail and pressed return beneath the windows. The door
            # surround follows all five zones of the front quarter light.
            def line(name,points,half,depth,c):
                solid(name,[[project(u,v-half,depth),project(u,v+half,depth)] for u,v in points],c)
            line('Weather strip',[(354,913),(490,913),(589,913)],2.7,.012,'232528')
            line('Rain rail',[(474,745),(649,745),(891,745),(1148,745)],1.9,.008,'38373a')
            for u in ([1034] if isopen else [747,1034]):
                slider('Sliding sash',u,3,.014,(762,792,832,883,905),'48484b')
            # The step ends ahead of the rear arch, even on short wheelbase
            # variants. A folded black rubber kick strip protects the sill.
            a,b=axles[0]+.447,axles[1]-.454
            block('Sill',(side*.897,.319,(a+b)/2),(.077,.057,b-a),'303235',.013)
            if side<0:
                if family=='long':
                    near=a
                    foot=Part('GEO-Enamel boarding step')
                    profile=((.868,.321),(.909,.337),(1.002,.334),(1.027,.322),(1.023,.292),(.985,.279),(.885,.279))
                    foot.skin([[(-x,y,z,1097+j*14,1004+26*t,.89) for j,(x,y) in enumerate(profile)]
                               for t,z in ((0,near),(.45,(near+b)*.5),(1,b))])
                    foot.finish()
                    # Plug the folded channel at both ends. Close the
                    # underside so even low bumper cameras see solid metal.
                    for z in (near-.002,b+.002):
                        solid('GEO-Boarding step end plug',
                            [[(-x,y,z),(-x,.282,z)] for x,y in
                             ((.882,.32),(.909,.334),(1.002,.332),(1.025,.319))],'382d2b')
                    for z in (near+.058,b-.058):
                        block('GEO-Recessed tread bolt',(-.96,.337,z),(.015,.008,.015),'9b9c98',.003)
                    for x in (-.945,-.972):
                        block('GEO-Scuff strip',(x,.339,(near+b)*.5),(.008,.007,b-near-.04),'52433c')
                else:
                    near=vertex(sections[0],frontDoor)[2]-.056
                    block('Boarding step',(-.952,.314,(near+b)*.5),(.132,.051,b-near),'454344',.012)
                    block('Step edge',(-1.018,.322,(near+b)*.5),(.011,.019,b-near-.012),'b4b3a7')
                for z in (near+.069,b-.065):
                    block('Step support',(-.815,.278,z),(.331,.049,.052),'292929')
            else:
                line('Rear beltline',[(649,916),(845,916)],2,.008,'303032')
        x0,x1,x2,x3,t,b=glass
        for start,end in [(x0,x1),(x2,x3)]:
            if isopen and start==x0:continue
            grid=[]
            # Like the front sash, EPDM is opaque hardware. A darkened
            # copy of the paint UVs used to pick up the livery, route
            # letters and glass transparency along the same surround.
            for rim,height in [(-2,.001),(1,.008),(4,.010),(7,.002)]:
                # A straight strip between corners cuts through the bowed
                # glazing. Sample the seal against the same door stations.
                pts=[]
                for j,(x,y) in enumerate([(end-19,b-19),(start+19,b-19),(start+19,t+19),(end-19,t+19)]):
                    for i in range(7):
                        a=pi*(j+i/6)/2
                        u=x+(19-rim)*cos(a);v=y+(19-rim)*sin(a)
                        pts.append(project(u,v,height))
                    # Both rails follow the panel too. A straight chord
                    # across the whole window disappears into its crown.
                    du=(end-start-38)*(-1,0,1,0)[j]
                    dv=(b-t-38)*(0,-1,0,1)[j]
                    count=math.ceil((abs(du)+abs(dv))/18)
                    for step in range(1,count):
                        uu,vv=u+du*step/count,v+dv*step/count
                        pts.append(project(uu,vv,height))
                grid.append(pts+pts[:1])
            solid('GEO-Rounded side window moulding',grid if side>0 else grid[::-1],'202126')
def solid(name,grid,c):
    m=bpy.data.meshes.new(name);n=len(grid[0])
    faces=[(j,j+1,j+1+n,j+n) for j in range((len(grid)-1)*n) if j%n!=n-1]
    m.from_pydata([xyz(pt) for row in grid for pt in row],[],faces)
    m.update()
    o=bpy.data.objects.new(name,m);o.location.x=spacing;o['channel']='trim'
    collection.objects.link(o);o.data.materials.append(material(c))
def trim(rows):
    h=rows[-1][9];a=rows[-2]
    utility=family in ('long','kapsul')
    block('Floorpan',(0,.315,0),(1.417,.059,4.05),'17181a')
    block('Underside',(0,.273,.04),(1.51,.126,3.66),'141419')
    block('Rear axle beam',(0,.252,axles[1]),(1.61,.12,.33),'171719')
    if family=='classic':
        block('Casement',(0,h+.042,-.68),(.65,.041,.31),'2a2b34',.017)
        block('Route box',(0,h+.143,-.68),(.578,.168,.27),'e4dfc5',.029)
        block('Cap',(0,h+.228,-.68),(.554,.014,.245),'e5dfcd',.006)
    if family=='long':
        for side in (-1,1):
            block('GEO-Low rail',(side*.515,h+.068,.68),(.037,.033,1.88),'393739',.011)
            for z in (-.161,1.48):
                block('GEO-Rail mount',(side*.515,h+.029,z),(.055,.067,.124),'272625',.009)
        # Narrow white route lightbox as fitted to the Bekasi K02.
        block('Taxi light base',(0,h+.066,.014),(.59,.034,.241),'302f2e',.015)
        block('Route light',(0,h+.122,.014),(.556,.131,.243),'e9e5da',.038)
    if utility or family in ('classic','futura'):
        for color,dimensions in [('767575',[(1.41,.039),(2.028,.044),(2.133,.047)]),
                                 ('afafa9',[(2.124,.046),(2.138,.047),(2.143,.037)]),
                                 ('191816',[(2.143,.037),(2.096,.034),(2.085,.002)])]:
            solid('Rolled exhaust tip',[[(.62+r*cos(j*pi/8),.228+r*sin(j*pi/8),z)
                      for j in range(17)] for z,r in dimensions],color)
    if family=='modern':
        # Raised front destination box on the high-roof conversion.
        block('GEO-Board housing',(0,h+.059,-.47),(1.232,.206,.389),'e3e6e6',.037)
        block('GEO-Board gasket',(0,h+.086,-.664),(1.112,.136,.026),'1f252b',.012)
    if family=='kapsul':
        # The two-tone Bekasi vehicle carries a small hood-mounted flag.
        block('Flag foot',(.466,1.093,-1.537),(.059,.024,.06),'343638',.008)
        block('Flag staff',(.466,1.215,-1.537),(.011,.284,.011),'878988')
        for i,col in enumerate(('d92322','eae3d9')):
            solid('Merah Putih',[[ (.466+.018*sin(j*1.311),1.349-k*.049-j*.003,-1.537+.025*j)
                for k in (i,i+1)] for j in range(7)],col)
    if family=='van':
        # A step sized between the actual arches, clear of the rear tyres.
        block('Entry tread',(-.948,.321,-.047),(.115,.047,1.106),'4b4e52',.014)
        block('Polished strip',(-1.006,.327,-.047),(.011,.017,1.045),'9b9c94')
        for z in (-.534,.449):block('Step support',(-.807,.292,z),(.341,.047,.067),'2f3133')
        for color,dimensions in [('777976',[(1.35,.043),(2.027,.052),(2.137,.047)]),
                                 ('a3a7a5',[(2.109,.05),(2.133,.051),(2.144,.047),(2.141,.038)]),
                                 ('191816',[(2.142,.038),(2.116,.036),(2.11,0)])]:
            solid('Tailpipe',[[(.618+r*cos(j*pi/9),.226+r*sin(j*pi/9),z) for j in range(19)] for z,r in dimensions],color)
        # A low, period box and a small translucent route plate.
        block('Roof tray',(0,h+.067,-.23),(.527,.047,.255),'61686a',.015)
        block('Number board',(0,h+.118,-.23),(.466,.09,.207),'f1e9d8',.033)
    for s in (-1,1):
        # A flexible apron hangs from a short bracket behind the arch.
        mount=axles[1]+(radius+.056)/sz
        block('Apron clamp',(s*.809,.319,mount+.009),(.225,.042,.043),'303234',.005)
        solid('Mudflap',[
            [(s*x,y,mount+dz+d) for x,d in [(.699+w,0),(.923-w,0),(.923-w,.012),(.699+w,.012),(.699+w,0)]]
            for y,dz,w in [(.334,0,0),(.231,.008,0),(.129,.027,.007),(.109,.034,.024)]
        ],'242527')
        # Follow the shoulder's true width after forming, keeping the
        # gutter below the crown and tapered into the rear quarter.
        gutter=sample(taper(rows),a[6],6)
        start,end=cap(gutter,1,False)[2],cap(gutter,1,True)[2]
        solid('Folded roof drain',[
            [(s*(gutter[10]+d*f),gutter[9]+dy,mix(start,end,t))
                for d,dy in [(-.004,-.012),(.008,-.012),(.022,-.005),(.024,.005),(.018,.010),(.011,.001),(-.004,.002)]]
            for t,f in [(0,.08),(.009,.74),(.028,1)]+[(i/16,1) for i in range(1,16)]+[(.964,1),(.991,.76),(1,.08)]
        ],'41464b')
        if family in ('van','kapsul','classic','futura'):
            # Short, low rails. Stop on the flat roof ahead of the roll.
            first,last={'van':(-.463,1.293),'kapsul':(.16,1.33),
                        'classic':(-.613,1.406),'futura':(-.598,1.409)}[family]
            block('Rail',(s*.542,h+.061,(first+last)*.5),(.034,.023,last-first+.068),'999a97',.011)
            for z in (first,last):
                block('Shoe',(s*.542,h+.027,z),(.061,.072,.102),'37393c',.012)
def rolling(axles):
    tyres=Part('Background wheels','wheel')
    for s in [-1,1]:
        for z,cx in zip(axles[:2],axles[2:4]):
            cy=axles[4]
            bands=[]
            for r,x,lum in [(.331,.701,.15),(.336,.952,.67),(.192,.959,1),(.0,.958,.92)]:
                band=[]
                for j in range(17):
                    a=j*pi/8
                    rolling_radius=radius*r/.336
                    band.append((s*x,(radius+rolling_radius*sin(a))/sy,z+rolling_radius*cos(a)/sz,
                                 cx+270*r*cos(a),cy-270*r*sin(a),lum))
                bands.append(band)
            tyres.skin(bands,s>0)
    tyres.finish()
def export(collection,axles):
    # Bake Blender's evaluated modifiers, quantise positions in millimetres
    # and store atlas coordinates in fractional pixels. UV seams stay split.
    deps=bpy.context.evaluated_depsgraph_get()
    result={}
    for channel in ('paint','trim','simple','wheel'):
        vertices={};faces=[]
        for obj in collection.objects:
            if ('paint' if obj['channel']=='roof' else obj['channel'])!=channel:continue
            evaluated=obj.evaluated_get(deps)
            mesh=evaluated.to_mesh();mesh.calc_loop_triangles()
            coords=[]
            matrix=evaluated.matrix_world.copy()
            for vert in mesh.vertices:
                v=matrix@vert.co
                coords.append(struct.pack('<3h',round(1000*(v.x-spacing)),round(1000*v.z),round(-1000*v.y)))
            if channel in ('trim','simple'):
                linear=matrix.to_3x3()
                diffuse=obj.data.materials[0].diffuse_color[:3]
                for tri in mesh.loop_triangles:
                    n=linear@tri.normal
                    intensity=.7+.36*n.z+.17*n.y-.12*n.x
                    ink=struct.pack('3B',*[min(255,round(255*math.sqrt(intensity*c))) for c in diffuse])
                    for index in tri.vertices:
                        faces.append(vertices.setdefault(coords[index]+ink,len(vertices)))
            else:
                exposure=[round(x.value*200) for x in mesh.attributes['Exposure'].data]
                # The loop, never the vertex, owns the texture coordinate.
                # A bulk read avoids repeatedly resolving the UV layer
                # on meshes with many tens of thousands of face corners.
                atlas=array('f',[0])*(2*len(mesh.loops))
                mesh.uv_layers.active.data.foreach_get('uv',atlas)
                samples=[]
                for loop in mesh.loops:
                    index=loop.vertex_index
                    u,v=atlas[loop.index*2:loop.index*2+2]
                    samples.append(coords[index]+struct.pack('<2hB',round(u*10032),round(v*10032),exposure[index]))
                for tri in mesh.loop_triangles:
                    for lid in tri.loops:
                        faces.append(vertices.setdefault(samples[lid],len(vertices)))
            evaluated.to_mesh_clear()
        blob=struct.pack('<H',len(vertices))+b''.join(vertices)+struct.pack('<%dH'%len(faces),*faces)
        result[channel]=base64.b64encode(blob).decode()
        print(family,channel,len(faces)//3,len(blob),flush=True)
    result['axis']=axles[2:]
    return result
# Embed one instanced, editable cabin in the source file for inspection.
# Runtime geometry remains in its own shared pack, outside the shell data.
with bpy.data.libraries.load(str(root/'art'/'Cabin.blend'),link=False) as (src,dest):
    dest.collections=['Cabin']
cabin=dest.collections[0]
data={}
for idx,(family,texture,rows,joints,glass,axis) in enumerate(families):
    collection=bpy.data.collections.new(family)
    scene.collection.children.link(collection);spacing=(idx-3)*2.56
    name,length,width,height,wheelbase,radius=specs[family]
    sx=width/(2*max(row[10] for row in rows))
    # The conversion raises the passenger roof above the stock KF50.
    sy=(height+(.052 if family=='long' else 0))/(rows[-1][9]+radii[family][2])
    sz=length/(max(row[12] for row in rows)-min(row[11] for row in rows))
    axles=(axis[0],axis[0]+wheelbase/sz,*axis[1:])
    coat=material({'angkot':'8bb4c3','carry':'b32221','kijang':'cf2823','mikro':'ebebea'}[texture])
    atlas=paint(texture)
    shell(rows,joints,glass,axles,texture);trim(rows);rolling(axles)
    form_panels(collection,family,spacing)
    data[family]=export(collection,axles)
    data[family].update(scale=[sx,sy,sz],hubs=axles[:2],height=rows[-1][9],radius=radius,cabin=cabins[family])
    # Keep the editable collection at physical scale, with dimensions in metres.
    for obj in collection.objects:
        loc=obj.location
        obj.location=((loc.x-spacing)*sx+spacing,loc.y*sz,loc.z*sy)
        obj.scale=(sx,sz,sy)
        if obj['channel']=='simple':
            obj.hide_viewport=True
            obj.hide_render=True
    a,b,c,dx,dy,dz=cabins[family]
    passenger=bpy.data.objects.new('Passenger cabin',None)
    passenger.instance_type='COLLECTION'
    passenger.instance_collection=cabin
    passenger.location=(spacing+dx*sx,-dz*sz,dy*sy)
    passenger.scale=(sx*a,sz*c,sy*b)
    passenger.empty_display_size=.12
    collection.objects.link(passenger)
    collection['reference']=name
    collection['wheelbase_m']=wheelbase
scene.unit_settings.system='METRIC'
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        area.spaces.active.shading.color_type='TEXTURE'
        area.spaces.active.region_3d.view_distance=12
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art'/'FleetRefined.blend'),compress=True)
packs={'fleet':['van','classic','futura'],'kijang':['long','kapsul'],'transit':['apv','modern']}
for name,keys in packs.items():
    out=json.dumps({k:data[k] for k in keys},separators=(',',':'))
    print(name,len(out),'formatted bytes')
    (root/'src'/f'{name}-meshes.json').write_text(out)
