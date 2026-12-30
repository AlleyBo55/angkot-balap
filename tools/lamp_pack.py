"""Pack a Blender light assembly as one draw, preserving glass boundaries."""
import base64
import struct


def finish_plate(group, start, relief):
    # The browser supplies a unique registration, expiry and rivets to
    # each vehicle. Keep the reference relief for standalone Blender use.
    for i, obj in enumerate(list(group.objects)[start:], start):
        obj.data['flat_plate'] = True
        if i >= relief:
            obj.data['blender_stamp'] = True


def pack_lights(packs, group, *, drop_collapsed=False):
    vertices = {}
    indices = []
    ranges = []
    for obj in group.objects:
        mesh = obj.data
        if mesh.get('blender_stamp'):
            continue
        glass = bool(mesh.get('lamp_glass'))
        start = len(vertices)
        tones = mesh.color_attributes.get('Reflector')
        mesh.calc_loop_triangles()
        for tri in mesh.loop_triangles:
            color = bytes.fromhex(mesh.materials[tri.material_index].name)
            points = []
            for i in tri.loops:
                index = mesh.loops[i].vertex_index
                p = mesh.vertices[index].co
                n = mesh.corner_normals[i].vector
                if tones:
                    color = bytes(round(c*255) for c in tones.data[index].color_srgb[:3])
                points.append(struct.pack('<3h3b3s', *[round(v*1000) for v in (p.x,p.z,-p.y)],
                                          *[round(v*127) for v in (n.x,n.z,-n.y)], color))
            if drop_collapsed and len({p[:6] for p in points}) != 3:
                continue
            # Never share a corner across the seal between trim and glass.
            indices.extend(vertices.setdefault((glass,p),len(vertices)) for p in points)
        if glass and len(vertices) > start:
            if ranges and ranges[-1][1] == start:
                ranges[-1][1] = len(vertices)
            else:
                ranges.append([start,len(vertices)])
    data = struct.pack('<H',len(vertices)) + b''.join(p for _,p in vertices)
    data += struct.pack('<%dH'%len(indices),*indices)
    packs[group.name] = base64.b64encode(data).decode()
    if ranges:
        packs.setdefault('lensRanges',{})[group.name] = ranges
    print(group.name,len(indices)//3,'triangles',len(data),'bytes')
