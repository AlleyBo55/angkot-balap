"""The phone and drink kiosk on the sidewalk beside K02 in Hujan.

All dimensions in metres. Local -Y points toward the customer. Detached
sidewalk props and the tread impressions use street coordinates instead.
"""
from math import cos, sin, pi, tau
from random import Random

import bpy
from mathutils import Vector


def finish(name, color, rough=.42, metal=0, glow=0, patina=False):
    m = bpy.data.materials.new('MAT-' + name)
    m.use_nodes = True
    m.diffuse_color = (*color, 1)
    n, wire = m.node_tree.nodes, m.node_tree.links.new
    bs = n['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*color, 1)
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Metallic'].default_value = metal
    if glow:
        bs.inputs['Emission Color'].default_value = (*color, 1)
        bs.inputs['Emission Strength'].default_value = glow
    if patina:
        # Separate weather scale and enamel relief. World coordinates avoid
        # copies of the same chipped patch on each support or panel.
        def sample(kind, x, y):
            node = n.new('ShaderNode' + kind)
            node.location = (x, y)
            return node

        geo = sample('NewGeometry', -1260, 180)
        wear = sample('TexNoise', -1010, 440)
        wear.inputs['Scale'].default_value = 25
        wear.inputs['Detail'].default_value = 7
        wear.inputs['Roughness'].default_value = .67
        wire(geo.outputs['Position'], wear.inputs['Vector'])
        chips = sample('ValToRGB', -720, 480)
        ramp = chips.color_ramp
        for p, t, rgb in [
            (ramp.elements[0], .28, (.094, .039, .017)),
            (ramp.elements[1], .60, color),
            (ramp.elements.new(.316), .316, (.28, .101, .039)),
            (ramp.elements.new(.335), .335, tuple(v*.66 for v in color))
        ]:
            p.position = t
            p.color = (*rgb, 1)
        wire(wear.outputs['Fac'], chips.inputs[0])
        wire(chips.outputs[0], bs.inputs['Base Color'])
        if glow:
            wire(chips.outputs[0], bs.inputs['Emission Color'])
        hairlines = sample('VectorMath', -1020, 10)
        hairlines.operation = 'MULTIPLY'
        hairlines.inputs[1].default_value = (25, 28, 580)
        wire(geo.outputs['Position'], hairlines.inputs[0])
        brushed = sample('TexNoise', -760, 20)
        brushed.inputs['Scale'].default_value = 1
        brushed.inputs['Detail'].default_value = 2
        wire(hairlines.outputs[0], brushed.inputs['Vector'])
        bump = sample('Bump', -390, -120)
        bump.inputs['Strength'].default_value = .19
        bump.inputs['Distance'].default_value = .00037
        wire(brushed.outputs[0], bump.inputs['Height'])
        wire(bump.outputs[0], bs.inputs['Normal'])
        fleck = sample('Math', -345, 170)
        fleck.operation = 'MULTIPLY_ADD'
        fleck.inputs[1].default_value = -.57
        fleck.inputs[2].default_value = rough+.285
        wire(wear.outputs['Fac'], fleck.inputs[0])
        wire(fleck.outputs[0], bs.inputs['Roughness'])
    return m


class Kit:
    def __init__(self, name, origin=(0, 0, 0), yaw=0):
        self.collection = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.collection)
        self.pivot = self.place(name, None, origin, (0, 0, yaw))
        self.pivot.empty_display_size = .18
        self.cache = {}

    def place(self, name, data, p, angles=(0, 0, 0)):
        o = bpy.data.objects.new('GEO-' + name, data)
        self.collection.objects.link(o)
        o.parent = getattr(self, 'pivot', None)
        o.location = p
        o.rotation_euler = angles
        return o

    def geo(self, label, p, mat, verts, faces, angles=(0, 0, 0), bevel=0, key=None):
        if key in self.cache:
            mesh = self.cache[key]
        else:
            mesh = bpy.data.meshes.new(label)
            mesh.from_pydata(verts, [], faces)
            mesh.materials.append(mat)
            mesh.update()
            if key is not None:
                self.cache[key] = mesh
        o = self.place(label, mesh, p, angles)
        if bevel:
            mod = o.modifiers.new('Folded edge', 'BEVEL')
            mod.width = bevel
            mod.segments = 4 if bevel > .01 else 2
            mod.harden_normals = True
        return o

    def box(self, label, p, size, mat, bevel=.002, rot=(0, 0, 0)):
        x, y, z = [q/2 for q in size]
        verts = [(a, b, c) for c in (-z, z) for a, b in ((-x, -y), (x, -y), (x, y), (-x, y))]
        faces = [(3, 2, 1, 0), (4, 5, 6, 7)] + [
            (i, (i+1)%4, (i+1)%4+4, i+4) for i in range(4)]
        return self.geo(label, p, mat, verts, faces, rot, bevel, (size, mat))

    def round(self, label, p, r, height, mat, side=False, count=18, bevel=.001):
        verts = [(r*cos(tau*i/count), r*sin(tau*i/count), z)
                 for z in (-height/2, height/2) for i in range(count)]
        faces = [tuple(reversed(range(count))), tuple(range(count, 2*count))]
        faces.extend((i, (i+1)%count, count+(i+1)%count, count+i) for i in range(count))
        rot = (pi/2, 0, 0) if side else (0, 0, 0)
        o = self.geo(label, p, mat, verts, faces, rot, bevel, (r, height, count, mat))
        for f in list(o.data.polygons)[2:]:
            f.use_smooth = count > 8
        return o

    def wire(self, label, points, r, mat):
        data = bpy.data.curves.new(label, 'CURVE')
        data.dimensions = '3D'
        data.bevel_depth = r
        data.bevel_resolution = 2
        data.use_fill_caps = True
        s = data.splines.new('POLY')
        s.points.add(len(points)-1)
        for point, p in zip(s.points, points):
            point.co = (*p, 1)
        data.materials.append(mat)
        return self.place(label, data, (0, 0, 0))

    def sign(self, text, p, size, mat, flat=False):
        font = bpy.data.curves.new(text, 'FONT')
        font.align_x = font.align_y = 'CENTER'
        font.body = text
        font.size = size
        font.offset = size*.009
        font.extrude = .00025
        font.resolution_u = 4
        font.materials.append(mat)
        return self.place(text, font, p, (0 if flat else pi/2, 0, 0))


def build():
    rand = Random(61)
    k = Kit('Warung • Kalimalang', (-7.15, 22.635, .258), .72)
    b, c, line, sign = k.box, k.round, k.wire, k.sign
    zinc = finish('Galvanis', (.42, .48, .52), .31, 1, patina=True)
    iron = finish('Besi', (.095, .125, .134), .36, 1, patina=True)
    rubber = finish('Karet', (.013, .017, .022), .52)
    seal = finish('Bakelite', (.022, .029, .034), .23)
    mint = finish('Telepon hijau', (.057, .47, .29), .31, patina=True)
    teal = finish('Cat hijau tua', (.019, .132, .142), .39, patina=True)
    cherry = finish('Merah bata', (.62, .044, .012), .28, patina=True)
    cream = finish('Kertas', (.69, .623, .399), .54, patina=True)
    print_ink = finish('Tinta', (.012, .039, .058), .62)
    gold = finish('Selebaran', (.85, .372, .041), .47, patina=True)
    soda = finish('Minuman', (.087, .365, .599), .18, .25)
    light = finish('Neon', (.65, .92, .98), .23, glow=11)
    translucent = finish('Papan', (.83, .77, .54), .43, glow=1.45, patina=True)
    backlit = finish('Kotak', (.83, .055, .02), .3, glow=1.1, patina=True)
    concrete = finish('Teras', (.16, .177, .161), .46, patina=True)
    tread = finish('Tapak', (.027, .031, .033), .105)
    # The original kerbstone rises 249 mm above road datum. The raised
    # forecourt meets it, with a slotted drain in the gutter below.
    road = Kit('Bibir trotoar')
    road.box('Teras', (-7.843, 21.898, .105), (2.91, 3.18, .306), concrete, .024, (0, 0, -.065))
    road.box('Pondasi', (-7.843, 21.898, -.024), (2.993, 3.28, .161), concrete, .013, (0, 0, -.065))
    for i in range(3):
        road.box('Expansion joint', (-8.615+i*.782, 21.898, .258),
                 (.012, 3.08, .002), iron, .0004, (0, 0, -.065))
    for x in (-.902, .902):
        b('Kaki', (x, .189, 1.114), (.055, .055, 2.228), teal, .006)
        b('Pelat kaki', (x, .189, .015), (.137, .136, .03), iron)
        for dx in (-.049, .049):
            c('Baut', (x+dx, .146, .036), .012, .016, zinc, count=6)
        b('Lengan', (x, -.159, 2.174), (.04, .982, .057), iron)
        line('Siku', [(x, .174, 1.789), (x, -.237, 2.161)], .017, iron)
        b('Flashing', (x*.992, -.138, 2.26), (.058, 1.09, .039), zinc)
    # Folded corrugated roofing with rolled fascia and runoff pipe.
    verts = [(-1.035+i*2.07/152, y, 2.241+.026*cos(i*pi/2)+y*.043)
             for i in range(153) for y in (-.689, .413)]
    roof = k.geo('Seng', (0, 0, 0), zinc, verts,
                 [(i, i+2, i+3, i+1) for i in range(0, 304, 2)])
    roof.modifiers.new('Zinc sheet', 'SOLIDIFY').thickness = .002
    line('Talang', [(-1.017, -.699, 2.193), (1.015, -.699, 2.193)], .035, zinc)
    line('Pipa', [(-.986, -.694, 2.19), (-.986, -.694, 2.12), (-.986, -.482, 1.98),
                  (-.986, -.482, .13), (-.986, -.549, .049)], .025, iron)
    b('Bingkai', (0, -.643, 2.022), (1.99, .105, .326), teal, .024)
    b('Papan', (0, -.706, 2.021), (1.944, .025, .279), translucent, .013)
    sign('PULSA   •   ES TEH', (0, -.72, 2.027), .202, print_ink)
    for x in (-.935, .935):
        for z in (1.921, 2.119):
            c('Baut', (x, -.723, z), .011, .011, iron, True, 6)
    line('TL 36W', [(-.788, -.519, 1.996), (.788, -.519, 1.996)], .017, light)
    fixture = bpy.data.lights.new('TL warung', 'AREA')
    fixture.shape = 'RECTANGLE'
    fixture.size = 1.45
    fixture.size_y = .127
    fixture.color = (.61, .895, 1)
    fixture.energy = 41
    k.place('TL warung', fixture, (0, -.542, 1.966), (-.12, 0, 0))
    # Folded backing panels, switch box, strapped conduit and hanging loom.
    b('Dinding', (0, .17, .953), (1.79, .065, 1.892), teal, .016)
    b('Panel MCB', (-.241, .061, 1.502), (.205, .15, .296), zinc, .019)
    b('Tutup sekring', (-.241, -.022, 1.531), (.145, .027, .077), iron)
    for j in range(3):
        b('MCB', (-.288+j*.043, -.04, 1.521), (.026, .024, .045), rubber)
    for j in range(2):
        line('Pipa kabel', [(-.242+j*.051, .05, 1.615), (-.242+j*.051, .05, 2.157),
                           (.899, .05, 2.157+j*.029)], .011, zinc)
        line('Kabel', [(u*.722-.214, -.044-j*.018, 2.035-.213*sin(pi*u)-j*.043)
                       for u in (i/28 for i in range(29))], .008, rubber)
    # Telum coin phone, with scored fasteners, return flap and coiled cord.
    px = -.563
    b('Topi telepon', (px, -.091, 1.709), (.469, .449, .055), mint, .022)
    lamp = bpy.data.lights.new('Lampu telepon', 'AREA')
    lamp.shape, lamp.size, lamp.size_y = 'RECTANGLE', .271, .044
    lamp.color, lamp.energy = (1, .483, .12), 3.15
    k.place('Lampu telepon', lamp, (px, -.278, 1.665), (.24, 0, 0))
    b('Rumah telepon', (px, -.006, 1.206), (.414, .333, .809), mint, .062)
    b('Panel telepon', (px, -.176, 1.207), (.354, .027, .653), zinc, .013)
    b('Telepon', (px, -.182, 1.567), (.394, .026, .092), translucent, .009)
    sign('TELEPON', (px, -.197, 1.569), .065, teal)
    for dx in (-.149, .149):
        for z in (.917, 1.478):
            c('Sekrup', (px+dx, -.192, z), .008, .007, iron, True)
            b('Slot', (px+dx, -.196, z), (.01, .001, .002), rubber, .0001,
              (0, rand.random()*pi, 0))
    b('Layar', (px+.062, -.199, 1.42), (.169, .025, .071), seal)
    sign('Rp 500', (px+.062, -.214, 1.42), .04, translucent)
    b('Koin', (px+.085, -.194, 1.333), (.073, .014, .012), rubber)
    for j, letter in enumerate('123456789*0#'):
        x, z = px+.062+.046*(j%3-1), 1.267-.045*(j//3)
        b('Pencet', (x, -.204, z), (.036, .026, .035), seal, .0045)
        sign(letter, (x, -.218, z), .023, cream)
    b('Kembali', (px+.045, -.208, .982), (.149, .044, .088), iron, .008)
    b('Pintu', (px+.045, -.229, .98), (.132, .009, .061), seal, .004)
    line('Gagang', [(px-.101, -.254-.026*sin(pi*i/16), 1.094+.324*i/16)
                    for i in range(17)], .031, seal)
    for z in (1.093, 1.416):
        c('Speaker', (px-.102, -.241, z), .059, .099, seal, True, 28, .012)
        c('Cincin', (px-.102, -.211, z), .061, .013, rubber, True)
    line('Kabel spiral', [(px-.102+.183*t+.008*sin(70*pi*t), -.255+.008*cos(70*pi*t),
                            1.054-.102*t-.539*sin(pi*t)) for t in (i/423 for i in range(424))],
         .0043, seal)
    # Glazed drink dispenser. Recessed racks, pop-tops and separate
    # coloured cans prevent highlights from looking printed on the sign.
    cx = .428
    b('Pendingin', (cx, -.123, .893), (.805, .476, 1.728), cherry, .039)
    b('Karet kaca', (cx, -.366, 1.169), (.734, .024, .837), rubber, .012)
    b('Interior', (cx, -.382, 1.169), (.687, .017, .795), zinc)
    b('Papan es', (cx, -.375, 1.661), (.735, .036, .128), backlit, .011)
    sign('ES DINGIN', (cx, -.395, 1.662), .106, translucent)
    cans = [soda, gold, mint, backlit, translucent, cherry, teal]
    for row in range(4):
        z = .855+.195*row
        b('Rak', (cx, -.451, z-.068), (.714, .126, .022), cream)
        b('Rel', (cx, -.508, z-.023), (.688, .007, .008), zinc)
        for j in range(8):
            if (row, j) in {(1, 2), (0, 6), (0, 7), (2, 0)}:
                continue
            x = cx+(j-3.5)*.079
            tint = cans[(j//2+row*3)%len(cans)]
            c('Kaleng', (x, -.451, z), .032, .119, tint)
            c('Tutup', (x, -.451, z+.061), .031, .005, zinc)
            c('Merek', (x, -.451, z-.016), .0325, .021, cream if j%3 else cherry)
            c('Tombol', (x, -.514, z-.07), .012, .008, light if row == 2 else mint, True)
    for dx in (-.367, .367):
        b('Mullion', (cx+dx, -.448, 1.167), (.049, .18, .844), cherry, .009)
        line('LED', [(cx+dx*.892, -.516, .793), (cx+dx*.892, -.516, 1.541)], .006, light)
    glass = finish('Kaca etalase', (.31, .49, .48), .133)
    glass.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .092
    b('Etalase', (cx, -.529, 1.167), (.703, .004, .814), glass, .0008)
    # Small patches of oily whorls on the selection glass, off-center.
    oil = finish('Sidik jari', (.47, .51, .45), .56)
    oil.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = .19
    for r in (.002, .00255, .0031, .00365, .0042, .00475, .0053):
        line('Sidik jari', [(cx+.188+cos(t)*r, -.5313, 1.063+sin(t)*r*1.45+.0004*sin(t*3))
                            for t in (i*.21 for i in range(22))], .000125, oil)
    b('Pembayaran', (.687, -.382, .589), (.117, .061, .211), zinc, .008)
    b('Masuk uang', (.687, -.418, .627), (.075, .023, .016), rubber)
    c('Kembali', (.688, -.424, .552), .021, .028, mint, True)
    b('Ambil', (.343, -.384, .518), (.429, .057, .195), iron, .013)
    b('Flap', (.343, -.415, .53), (.404, .025, .155), seal, .011, (-.137, 0, 0))
    sign('AMBIL', (.343, -.441, .529), .044, cream)
    for i in range(8):
        b('Kisi udara', (cx, -.371, .127+.023*i), (.635, .026, .013), iron, .002, (-.45, 0, 0))
    for x in (.102, .728):
        c('Kaki kulkas', (x, -.203, .025), .045, .05, seal)
    # Paper handbill with hanging tear-off strips, skewed remnants of an
    # older posting and a corner lifting from the painted panel.
    b('Papan iklan', (-.554, -.017, .374), (.59, .288, .668), teal, .013)
    b('Iklan lama', (-.546, -.164, .395), (.371, .002, .442), gold, .0003, (0, .095, 0))
    b('Selebaran', (-.55, -.17, .398), (.365, .003, .349), cream, .0005)
    for message, z, size in [('KOS', .491, .11), ('PUTRI', .401, .07), ('DEKAT PASAR', .318, .041)]:
        sign(message, (-.55, -.173, z), size, print_ink)
    for i in range(10):
        if i not in (2, 3, 6):
            b('Sobekan', (-.711+i*.035, -.179, .185), (.032, .002, .094),
              cream, .0003, (-rand.uniform(.1, .43), 0, 0))
    # Gutter grate. Cast frame with cross-ribs and distinct bolt heads.
    grate = Kit('Saluran', (-5.49, 21.66, -.011), -.065)
    grate.box('Cekungan', (0, 0, 0), (.338, .846, .016), rubber)
    for dx in (-.164, .164):
        grate.box('Bibir besi', (dx, 0, .013), (.031, .858, .026), iron)
        for y in (-.389, .389):
            grate.round('Baut', (dx, y, .027), .012, .009, zinc, count=6)
    for j in range(15):
        grate.box('Kisi', (0, -.409+j*.0585, .01), (.321, .021, .024), iron, .003)
    # Follow the crowned tarmac, including the dark, compressed heel.
    asphalt = bpy.data.objects['asphalt.001']
    def ground(x, y):
        hit, p, normal, _ = asphalt.ray_cast(
            asphalt.matrix_world.inverted() @ Vector((x, y, .45)), Vector((0, 0, -1)))
        if not hit:
            raise ValueError('No road beneath the kiosk approach')
        return (asphalt.matrix_world @ p).z

    for step in range(7):
        side = (-1)**step
        x = -5.22+.392*step+side*.061
        y = 21.27-.285*step+side*.081
        sole = Kit('Jejak', (x, y, ground(x, y)+.003), -2.196+side*.084)
        for band in range(9):
            if rand.random() < .13:
                continue
            z = .0003
            width = (.048, .067, .061, .037, .046, .075, .088, .079, .055)[band]
            sole.box('Tapak sepatu', (0, -.102+band*.026, z),
                     (width, .018, .0006), tread, .0001, (0, 0, side*.109))
    for i, (x, y) in enumerate([(-4.63, 19.68), (-5.081, 21.403), (-3.59, 20.371), (-5.104, 20.021)]):
        ticket = Kit('Karcis', (x, y, ground(x, y)+.003), rand.uniform(-pi, pi))
        ticket.box('Karcis parkir', (0, 0, 0), (.113, .067, .001), cream if i%2 else gold, .0003)
        ticket.sign('PARKIR', (0, .012, .0006), .019, print_ink, flat=True)
        ticket.sign(f'BK  0028{i}', (0, -.013, .0006), .012, print_ink, flat=True)
