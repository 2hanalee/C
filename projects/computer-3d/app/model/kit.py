"""모델링 도구 모음. 좌표는 x 오른쪽, y 뒤쪽, z 위쪽, 단위는 cm."""
import math
import bpy, bmesh
from mathutils import Matrix, Vector

GROUP = [None]  # 지금 만드는 부품 묶음


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name):
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
    return m


def empty(name, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location, e.rotation_euler, e.parent = loc, rot, parent
    return e


class group:
    """with group(부모, 이름): 안에서 만든 조각을 나중에 한 물체로 합친다."""
    def __init__(self, parent, name): self.parent, self.name, self.items = parent, name, []
    def __enter__(self): self.prev, GROUP[0] = GROUP[0], self; return self
    def __exit__(self, *_):
        GROUP[0] = self.prev
        self.obj = join(self.items, self.name)
        self.obj.parent = self.parent


def add(me, name='p', m=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if m: me.materials.clear(); me.materials.append(mat(m))
    if GROUP[0] is not None: GROUP[0].items.append(o)
    return o


def select(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def bake_mods(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    return o


def finish(o, bevel=0, seg=2, angle=35, weighted=True):
    """모서리를 깎고 면의 음영을 정리한다. 넓은 면은 평평하게, 모서리만 빛을 받는다."""
    for p in o.data.polygons: p.use_smooth = True
    if bevel:
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, seg, 'ANGLE', math.radians(angle)
        b.use_clamp_overlap, b.miter_outer = True, 'MITER_ARC'
    if weighted:
        w = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.keep_sharp = True; w.weight = 60
    return bake_mods(o)


def box(size, loc=(0, 0, 0), m='plastic', bevel=.08, seg=2, rot=(0, 0, 0), cuts=()):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    me = bpy.data.meshes.new('box'); bm.to_mesh(me); bm.free()
    o = add(me, m=m, loc=loc, rot=rot)
    cut(o, cuts)
    return finish(o, bevel, seg)


def cut(o, cuts):
    """cuts: 물체 목록. 구멍을 뚫고 지운다."""
    for c in cuts:
        if GROUP[0] is not None and c in GROUP[0].items: GROUP[0].items.remove(c)
        b = o.modifiers.new('cut', 'BOOLEAN'); b.object, b.operation, b.solver = c, 'DIFFERENCE', 'EXACT'
    if cuts:
        bpy.context.view_layer.update()
        bake_mods(o)
        first = next((m for m in o.data.materials if m), None)
        for p in o.data.polygons: p.material_index = 0
        o.data.materials.clear()
        if first: o.data.materials.append(first)
        for c in cuts: bpy.data.objects.remove(c)


def raw(size, loc, rot=(0, 0, 0), r=0):
    """구멍용 도형. r을 주면 모서리가 둥글다(가장 얇은 축 기준)."""
    prev, GROUP[0] = GROUP[0], None
    if r:
        axis = size.index(min(size)) if min(size) != size[0] or True else 0
        o = slab([s for i, s in enumerate(size) if i != axis], size[axis], r, axis, loc, None)
        o.rotation_euler = rot
    else:
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, vec=size, verts=bm.verts)
        me = bpy.data.meshes.new('cut'); bm.to_mesh(me); bm.free()
        o = add(me, loc=loc, rot=rot)
    GROUP[0] = prev
    return o


def merge_raw(objs):
    return join(objs, 'cut')


def ring(w, h, r, n=6):
    """둥근 네모의 점들(반시계 방향)"""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts


AX = {0: lambda a, b, c: (c, a, b), 1: lambda a, b, c: (a, c, b), 2: lambda a, b, c: (a, b, c)}


def loft(rings, m, loc=(0, 0, 0), rot=(0, 0, 0), caps=True, smooth=True):
    """점 고리들을 차례로 이어 겉면을 만든다. rings: [[(x,y,z)...]...]"""
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    n = len(vs[0])
    for a, b in zip(vs, vs[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i+1) % n], b[(i+1) % n], b[i]))
    if caps:
        bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('loft'); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return add(me, m=m, loc=loc, rot=rot)


def slab(wh, t, r, axis, loc, m, bevel=0, n=6, rot=(0, 0, 0)):
    """둥근 네모 판. axis는 두께 방향"""
    f = AX[axis]
    pts = ring(wh[0], wh[1], r, n)
    o = loft([[f(x, y, -t/2) for x, y in pts], [f(x, y, t/2) for x, y in pts]], m, loc, rot, smooth=False)
    return finish(o, bevel, 2, 40) if m else o


def cyl(r, h, loc=(0, 0, 0), m='plastic', axis=2, seg=32, bevel=.05, r2=None, bseg=2):
    r2 = r if r2 is None else r2
    f = AX[axis]
    prof = [(r - bevel, -h/2)] + [(r - bevel + bevel*math.sin(a), -h/2 + bevel - bevel*math.cos(a)) for a in [math.pi/2*i/bseg for i in range(1, bseg+1)]]
    prof += [(r2 - bevel + bevel*math.cos(a), h/2 - bevel + bevel*math.sin(a)) for a in [math.pi/2*i/bseg for i in range(bseg+1)]]
    o = loft([[f(q*math.cos(2*math.pi*i/seg), q*math.sin(2*math.pi*i/seg), z) for i in range(seg)] for q, z in prof], m, loc)
    w = o.modifiers.new('wn', 'WEIGHTED_NORMAL'); w.weight = 60
    return bake_mods(o)


def lathe(profile, loc, m, axis=2, seg=40, caps=True):
    f = AX[axis]
    return loft([[f(max(q, 1e-3)*math.cos(2*math.pi*i/seg), max(q, 1e-3)*math.sin(2*math.pi*i/seg), z) for i in range(seg)] for q, z in profile], m, loc, caps=caps)


def extrude_x(profile, x0, x1, m, bevel=.1, seg=2, loc=(0, 0, 0), cuts=(), angle=25):
    """(y, z) 옆모습을 x 방향으로 밀어낸다."""
    o = loft([[(x0, y, z) for y, z in profile], [(x1, y, z) for y, z in profile]], m, loc, smooth=False)
    cut(o, cuts)
    return finish(o, bevel, seg, angle)


def tube(points, r, m, res=6, sides=3):
    cu = bpy.data.curves.new('tube', 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth, cu.bevel_resolution, cu.resolution_u, cu.use_fill_caps = r, sides, res, True
    s = cu.splines.new('NURBS'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.order_u, s.use_endpoint_u = 4, True
    o = bpy.data.objects.new('tube', cu); bpy.context.scene.collection.objects.link(o)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    for p in me.polygons: p.use_smooth = True
    return add(me, m=m)


def decal(name, rects, w, loc, normal='-y', size=1024, rot=(0, 0, 0)):
    """스티커 한 장. normal은 바라보는 방향"""
    x, y, pw, ph = rects[name]
    h = w * ph / pw
    c = [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)]
    place = {'-y': lambda a, b: (a, 0, b), '-x': lambda a, b: (0, -a, b), '+z': lambda a, b: (a, b, 0)}[normal]
    me = bpy.data.meshes.new('decal')
    me.from_pydata([place(*p) for p in c], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for i, (u, v) in enumerate(((0, 1), (1, 1), (1, 0), (0, 0))):
        uv.data[i].uv = ((x + u * pw) / size, 1 - (y + v * ph) / size)
    return add(me, m='decal', loc=loc, rot=rot)


def box_uv(o, scale=.1):
    """면이 향한 방향으로 무늬를 입힌다. 1/scale cm마다 반복"""
    me = o.data
    if 'UVMap' in me.uv_layers: return
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n = p.normal
        k = max(range(3), key=lambda i: abs(n[i]))
        a, b = ((1, 2), (0, 2), (0, 1))[k]
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (co[a] * scale, co[b] * scale)


def join(objs, name):
    for o in objs:
        box_uv(o)
        me = o.data.copy() if o.data.users > 1 else o.data
        o.data = me
        bpy.context.view_layer.update()
        me.transform(o.matrix_local); o.matrix_local = Matrix()
    select(*objs)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    return o


def copies(o, offsets):
    """같은 모양을 여러 곳에 놓는다. o는 원래 자리에 남는다."""
    out = [o]
    for d in offsets:
        c = add(o.data.copy(), loc=Vector(o.location) + Vector(d), rot=o.rotation_euler)
        out.append(c)
    return out


def fan(r, loc, axis=0, blades=9, frame=None, m='fan'):
    """날개가 비틀린 환풍기"""
    f = AX[axis]
    lathe([(0, -.5), (r*.3, -.5), (r*.34, -.42), (r*.34, .4), (0, .4)], loc, m, axis, 28)
    for b in range(blades):
        a0 = 2 * math.pi * b / blades
        rows = []
        for i in range(6):
            t = i / 5; q = r * (.32 + .64 * t); sweep = .42 * t
            top, bot = [], []
            for j in range(5):
                s = j / 4; a = a0 + sweep + s * (.5 - .06 * t); z = -.45 + .8 * s + .1 * math.sin(s * math.pi)
                top.append(f(q*math.cos(a), q*math.sin(a), z + .05)); bot.append(f(q*math.cos(a), q*math.sin(a), z - .05))
            rows.append(top + bot[::-1])
        loft(rows, m, loc)
    if frame:
        s, t = frame
        axis_loc = raw_cyl(r + .15, t + 1, loc, axis)
        o = slab((s, s), t, .8, axis, loc, None, n=5); o.data.materials.append(mat('plastic_soft'))
        GROUP[0].items.append(o) if o not in GROUP[0].items else None
        cut(o, [axis_loc]); finish(o, .08, 2)


def raw_cyl(r, h, loc, axis=2, seg=40):
    prev, GROUP[0] = GROUP[0], None
    f = AX[axis]
    o = loft([[f(r*math.cos(2*math.pi*i/seg), r*math.sin(2*math.pi*i/seg), z) for i in range(seg)] for z in (-h/2, h/2)], None, loc, smooth=False)
    GROUP[0] = prev
    return o


def screw(loc, axis=1, r=.32, m='metal'):
    cyl(r, .22, loc, m, axis, 18, .06)
    off = {0: (-.1, 0, 0), 1: (0, -.1, 0), 2: (0, 0, .1)}[axis]
    size = [r*1.2, r*1.2, r*1.2]; size[axis] = .06
    for k in range(2):
        s = list(size); s[[i for i in range(3) if i != axis][k]] = .09
        box(s, Vector(loc) + Vector(off), 'black', 0)
