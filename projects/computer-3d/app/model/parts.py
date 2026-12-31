"""부품별 모델링. 상표와 모양은 레퍼런스를 베끼지 않고 새로 정했다."""
import json, math, subprocess
from pathlib import Path
import bmesh, bpy
from mathutils import Matrix, Vector
from kit import *
from art import DECALS, rows

PITCH = 1.905 * 1.3
KB_W, KB_D = 14 * PITCH, 5 * PITCH


# ── 키보드 ─────────────────────────────────────────
def keycap(w, code, u, r):
    W, D, H = w * PITCH - .14, PITCH - .14, .86
    top_w, top_d = W - .5, D - .52
    n = 5
    loops = []
    def loop(lw, ld, rad, z, dy=0, dish=0):
        pts = ring(lw, ld, rad, n)
        loops.append([(x, y + dy, z - dish * max(0, 1 - (2*x/top_w)**2) if dish else z) for x, y in pts])
    dish = .06 if w < 5 else 0  # 손가락이 닿는 원통형 홈
    loop(W - .1, D - .1, .16, 0); loop(W, D, .2, .06); loop(W - .04, D - .04, .2, .2)
    loop(top_w + .2, top_d + .22, .32, H * .8, .05)
    for a in (0, 25, 50, 72, 90):
        s, c = math.sin(math.radians(a)), math.cos(math.radians(a))
        loop(top_w + .1 * c, top_d + .1 * c, .34, H - .1 + .1 * s, .06, dish * s)
    for k in (.9, .7, .5, .3, .1): loop(top_w * k, top_d * k, .32 * k, H, .06, dish)
    o = loft(loops, 'keycap')
    me = o.data
    uv = me.uv_layers.new(name='UVMap')
    cx, cy = (u + w / 2) / 14, 1 - (r + .5) / 5
    for p in me.polygons:
        flat = p.normal.z > .75
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = (cx + co.x / KB_W, cy + (co.y - .06) / KB_D) if flat else (u / 14 + .003, cy + .47 / 5)
    if code in ('KeyF', 'KeyJ'):
        b = box((.5, .09, .07), (0, -.62, H - .02), 'keycap', .03)
        uv = b.data.uv_layers.new(name='UVMap')
        for l in uv.data: l.uv = (u / 14 + .003, cy + .47 / 5)
        o = join([o, b], code)
    o.name = 'key_' + code
    return o


def keyboard(root):
    TOP = 1.0  # 기울어진 윗면 기준에서 키가 앉는 높이
    W, D0, D1 = KB_W + 1.7, KB_D / 2 + .85, KB_D / 2 + 2.9
    with group(root, 'keyboard_frame') as g:
        body = loft([], 'plastic') if False else None
        # 옆모습이 쐐기인 몸체. 키가 들어갈 자리를 파낸다.
        pts = ring(W, D0 + D1, 1.1, 8)
        cy = (D1 - D0) / 2
        o = loft([[(x*s, (y)*s + cy, z) for x, y in pts] for z, s in ((-.9, .985), (-.75, 1), (.85, 1), (1.5, .985))], 'plastic', smooth=False)
        cut(o, [raw((KB_W + .16, KB_D + .16, 3), (0, 0, TOP + 1.45))])
        finish(o, .13, 3, 30)
        slab((KB_W + .14, KB_D + .14), .1, .05, 2, (0, 0, TOP - .02), 'black')
        box((W - 1.2, .05, .06), (0, KB_D/2 + .42, 1.5), 'black', 0)
        decal('brand', DECALS, 4.2, (-W/2 + 3.4, KB_D/2 + 1.62, 1.512), '+z')
        decal('leds', DECALS, 6.4, (W/2 - 4.6, KB_D/2 + 1.35, 1.512), '+z')
        for x in (-W/2 + 3, W/2 - 3):
            box((3, 1.1, 1.0), (x, D1 - 1.2, -1.2), 'rubber', .15)
    leds = {}
    for i, name in enumerate(('caps', 'lang', 'power')):
        with group(root, 'led_' + name):
            slab((.62, .2), .06, .1, 2, (W/2 - 4.6 + (-1 + i) * 2.13, KB_D/2 + 2.05, 1.52), 'led')
    for r, row in enumerate(rows):
        u = 0
        for k in row:
            o = keycap(k['w'], k['code'], u, r)
            o.location = (-KB_W/2 + (u + k['w']/2) * PITCH, KB_D/2 - (r + .5) * PITCH, TOP + .12)
            o.parent = root
            u += k['w']


# ── 마우스 ─────────────────────────────────────────
MW, ML = 6.9, 11.6

def mouse_point(t, a, grow=0):
    """t: 앞(0)에서 뒤(1), a: 0(오른쪽 바닥)에서 π(왼쪽 바닥)"""
    k = max(0, 1 - abs(2*t - 1) ** 2.7) ** (1 / 2.5)
    waist = 1 - .085 * math.exp(-((t - .47) / .16) ** 2) + .04 * t
    w = (MW / 2 + grow) * k * waist
    hump = 2.25 + 1.75 * math.exp(-((t - .62) / .33) ** 2)
    h = (hump + grow) * max(0, 1 - abs(2*t - 1) ** 3.4) ** (1 / 2.3)
    c, s = math.cos(a), math.sin(a)
    x = w * math.copysign(abs(c) ** .72, c)
    z = .07 + (h + .18) * abs(s) ** .72
    return Vector((x, (t - .5) * (ML + grow * 2), z))


def mouse_shell(name, m, grow, planes, parent, thick=.16):
    NT, NA = 90, 64
    rows_ = [[mouse_point(1e-6 + (1 - 2e-6) * (.5 - .5 * math.cos(math.pi * i / NT)), math.pi * j / NA, grow) for j in range(NA + 1)] for i in range(NT + 1)]
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in r] for r in rows_]
    for a, b in zip(vs, vs[1:]):
        for j in range(NA): bm.faces.new((a[j], b[j], b[j+1], a[j+1]))
    for co, no in planes:
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no, clear_outer=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if sum(p.normal.z * p.area for p in me.polygons) < 0: me.flip_normals()
    o = add(me, name, m)
    if thick:
        s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness, s.offset, s.use_even_offset = thick, -1, False
        b = o.modifiers.new('b', 'BEVEL'); b.width, b.segments, b.limit_method, b.angle_limit = .035, 2, 'ANGLE', math.radians(50)
    for p in me.polygons: p.use_smooth = True
    return bake_mods(o)


def mouse(root):
    split = (.03, 0, 0)
    seam_y, side = -.35, 1.35
    front, back = ((0, seam_y - .035, 0), (0, 1, .12)), ((0, seam_y + .035, 0), (0, -1, -.12))
    above = ((0, 0, side + .03), (0, .06, -1))
    turn = []
    with group(root, 'mouse_right') as g:
        mouse_shell('l', 'mouse_shell', 0, [front, above, ((-.035, 0, 0), (1, 0, 0))], None)
    turn.append(g.obj)
    with group(root, 'mouse_left') as g:
        mouse_shell('r', 'mouse_shell', 0, [front, above, ((.035, 0, 0), (-1, 0, 0))], None)
    turn.append(g.obj)
    with group(root, 'mouse_body') as g:
        mouse_shell('b', 'mouse_shell', 0, [back, above], None)
        decal('brand', DECALS, 2.3, (0, 2.9, mouse_point(.75, math.pi/2).z + .03), '+z', rot=(.32, 0, math.pi))
    turn.append(g.obj)
    with group(root, 'mouse_base') as g:
        mouse_shell('i', 'black', -.32, [], None, 0)
        mouse_shell('d', 'plastic', 0, [((0, 0, side - .03), (0, -.06, 1))], None)
        slab((MW * .8, ML * .8), .3, 2.4, 2, (0, 0, .12), 'rubber')
        a, b = mouse_point(.12, math.pi/2), mouse_point(.33, math.pi/2)
        mid = (a + b) / 2; z = mouse_point(.225, math.pi/2).z
        slab((1.1, 2.1), .5, .55, 2, (0, mid.y, z - .26), 'black', .08, rot=(math.atan2(b.z - a.z, b.y - a.y), 0, 0))
    turn.append(g.obj)
    with group(root, 'mouse_wheel') as g:
        cyl(1.0, .62, (0, -3.2, z - .6), 'rubber', 0, 40, .12)
        for i in range(24):
            a = 2 * math.pi * i / 24
            box((.5, .09, .1), (0, -3.2 + 1.0 * math.cos(a), z - .6 + 1.0 * math.sin(a)), 'rubber', .02, 1, (a + math.pi/2, 0, 0))
    turn.append(g.obj)
    # 손목 쪽을 앞으로 만들었으니 반 바퀴 돌린다
    for o in turn: o.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))


# ── 모니터 ─────────────────────────────────────────
SW, SH = 48, 27

def monitor(root):
    panel = empty('monitor_panel', root, (0, 0, 9.2), (math.radians(-9), 0, 0))
    cz = SH / 2
    with group(panel, 'monitor_shell'):
        f = lambda w, h, r, y, dz=0: [(x, y, z + cz + dz) for x, z in ring(w, h, r, 7)]
        W, H = SW + 2.7, SH + 3.5
        o = loft([f(W-.5, H-.5, .5, -.95, -.35), f(W-.14, H-.14, .62, -.86, -.35), f(W, H, .7, -.66, -.35), f(W, H, .7, .7, -.35), f(W-.4, H-.4, .7, 1.1, -.35)], 'plastic_gloss', smooth=False)
        cut(o, [raw((SW + .1, 1, SH + .1), (0, -1.18, cz))])
        finish(o, .05, 2, 30)
        loft([f(W-1, H-1, 1, 1.0, -.35), f(W-3, H-3, 1.5, 2.0, -.35), f(33, 19, 2.5, 3.6, -1), f(30, 16, 2.5, 4.3, -1)], 'plastic')
        for i in range(14): box((22, .12, .22), (0, 3.02 - i*0, cz + 5.0 + i * .0), 'black', 0) if i == 0 else None
        for i in range(5):
            slab((1.15, .34), .16, .15, 1, (13.2 + i * 1.75, -.98, -1.03), 'plastic_soft', .04)
        decal('brand', DECALS, 3.4, (0, -.97, -1.02), '-y')
        decal('model', DECALS, 4.6, (-20.5, -.97, SH + .72), '-y')
        box((9, 1.4, 9), (0, 4.8, cz - 2), 'plastic_soft', .4, 3)
    with group(panel, 'led_monitor'):
        slab((.5, .14), .08, .06, 1, (22.6, -.97, -1.03), 'led')
    with group(root, 'monitor_stand'):
        # 뒤에서 앞으로 휘어 내려오는 목과 둥근 받침
        from mathutils.geometry import interpolate_bezier
        ctrl = [Vector((0, *p)) for p in ((6.9, 21), (8.6, 12), (7.0, 6.5), (3.0, 1.0))]
        path = [(p.y, p.z) for p in interpolate_bezier(*ctrl, 26)]
        rs = []
        for i, (y, z) in enumerate(path):
            t = i / (len(path) - 1); w = 6.2 + 3.4 * t * t; th = 1.7 - .3 * t
            y0, z0 = path[max(0, i-1)]; y1, z1 = path[min(len(path)-1, i+1)]
            d = Vector((0, y1 - y0, z1 - z0)).normalized(); nrm = Vector((0, -d.z, d.y))
            rs.append([tuple(Vector((x, y, z)) + nrm * q) for x, q in ring(w, th, .5, 5)])
        finish(loft(rs, 'plastic', smooth=False), 0)
        base = [(x, y * (1 if y > 0 else .92)) for x, y in ring(27, 17, 7.5, 16)]
        loft([[(x*s, y*s + 1.5, z) for x, y in base] for z, s in ((0, .97), (.12, .99), (.5, 1), (.78, .985), (.92, .955), (1.0, .9), (1.0, .5), (1.0, .2))], 'plastic_gloss')
    with group(panel, 'screen'):
        me = bpy.data.meshes.new('screen')
        me.from_pydata([(-SW/2, 0, 0), (SW/2, 0, 0), (SW/2, 0, SH), (-SW/2, 0, SH)], [], [(0, 1, 2, 3)])
        uv = me.uv_layers.new(name='UVMap')
        for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = c
        add(me, m='screen', loc=(0, -.78, 0))


# ── 본체 ───────────────────────────────────────────
TW, TD, TH = 18.4, 36, 37  # 폭, 깊이, 높이

def tower(root):
    F, B, L, R = -TD/2, TD/2, -TW/2, TW/2
    y0 = F + 3.4  # 앞판 뒤쪽
    depth = B - y0
    ym = (B + y0) / 2
    with group(root, 'tower_side'):  # 메인보드가 보이는 쪽 옆판
        slots = []
        for c in (0, 1):
            for i in range(9): slots.append(raw((1, 5.2, .42), (L, ym - 3 + c * 6.2, 24.5 + i * .95)))
        cut_ = merge_raw(slots)
        o = box((.14, depth - .16, TH - 1.95), (L + .07, ym, TH/2 + .55), 'metal_paint', .05, 2, cuts=[cut_])
        slab((depth - 8, 11.5), .06, .3, 0, (L + .5, ym, 28.3), 'black')  # 통풍구 먼지 거름망
        # 옆판 가운데의 얕은 눌림 자국
        for z in (4.3, 21.6): box((.06, depth - 6, .1), (L - .01, ym, z), 'metal_paint', .02)
        for y in (-1, 1): box((.06, .1, 17.4), (L - .01, ym + y * (depth/2 - 3), 12.95), 'metal_paint', .02)
        box((.1, .5, 4), (L, B - .9, TH/2), 'black', .02)
    with group(root, 'tower_shell'):
        box((TW, depth, .16), (0, ym, TH - .5), 'metal_paint', .06, 3)
        box((.14, depth, TH - 1.95), (R - .07, ym, TH/2 + .55), 'metal_paint', .05)
        box((TW - .3, depth, .16), (0, ym, 1.4), 'metal_paint', .03)
        # 뒤판과 단자
        psu_hole = raw((14.2, 1, 8), (0, B, 6.4)); io = raw((4.4, 1, 15.6), (R - 3.2, B, 26))
        box((TW - .3, .14, TH - 2), (0, B - .1, TH/2 + .4), 'metal', .03, cuts=[psu_hole, io])
        for i in range(4): box((11.5, .1, 1.5), (-1.6, B + .02, 12.6 + i * 2), 'metal', .03)
        for z in (TH - 2.2, TH/2, 3): screw((L + .8, B + .08, z), 1, .42)
        for x in (L + 2.4, R - 2.4):
            for y in (F + 4, B - 3.5): cyl(1.25, 1.3, (x, y, .65), 'rubber', 2, 28, .15, 1.45)
        # 안쪽 드라이브 칸
        box((.12, 13, 15), (R - 2, F + 10.5, 27.5), 'metal', .03)
        box((14.8, 13, .12), (0, F + 10.5, 19.6), 'metal', .03)
    with group(root, 'tower_front'):
        front(F, L, R, y0)
    with group(root, 'led_tower'):
        lathe([(1.12, 0), (1.3, -.1), (1.42, 0), (1.3, .1), (1.12, 0)], (0, F - 1.2, 13.1), 'led', 1, 48, False)
    with group(root, 'led_disk'):
        slab((.16, .5), .1, .07, 1, (-1.0, F - 1.17, 9.85), 'led_amber')
    internals(root, F, B, L, R)


def front(F, L, R, y0):
    # 앞판 몸체: 세로 모서리가 크게 둥글다
    pts = ring(TW + .3, 4.6, 1.25, 8)
    ring_at = lambda z, s: [(x * s, (y * s) + F + 1.75, z) for x, y in pts]
    o = loft([ring_at(.75, .97), ring_at(1.1, .995), ring_at(1.4, 1), ring_at(TH - 1, 1), ring_at(TH - .5, .99), ring_at(TH - .15, .955)], 'plastic', smooth=False)
    bay_w, bay_z0, bay_h = 15.4, 18.0, 17.2
    cut(o, [raw((TW + 2, 4, 40), (0, F + 5.4, 18)), raw((bay_w, 2, bay_h), (0, F - .02, bay_z0 + bay_h/2)),
            raw((13.4, 1.1, 1.75), (0, F - .5, 3.4))])
    finish(o, .1, 3, 30)
    # 5.25인치 칸 네 개. 맨 위는 광학 드라이브
    h = bay_h / 4
    for i in range(4):
        z = bay_z0 + h * (i + .5)
        yy = F + .42
        if i < 3:
            c = box((bay_w - .14, 1, h - .13), (0, yy, z), 'plastic', .14, 3)
            box((bay_w - 1.3, .12, .1), (0, yy - .5, z - h/2 + .62), 'black', .02)
            box((bay_w - 1.3, .1, .1), (0, yy - .52, z - h/2 + .74), 'plastic_soft', .03)
        else:
            box((bay_w - .14, .9, h - .13), (0, yy, z), 'plastic_gloss', .1, 3)
            box((bay_w - .5, .5, 1.75), (0, yy - .38, z + .72), 'plastic_gloss', .1, 3)  # 트레이
            box((bay_w - .5, .2, .07), (0, yy - .42, z - .24), 'black', 0)
            slab((1.5, .5), .3, .14, 1, (5.9, yy - .5, z - 1.1), 'plastic_soft', .05)
            cyl(.09, .1, (3.9, yy - .45, z - 1.1), 'black', 1, 12, .02)
            decal('disc', DECALS, 4.6, (-4.7, yy - .645, z + .72), '-y')
            decal('brand', DECALS, 2.0, (5.9, yy - .645, z + .72), '-y')
    # 아래쪽: 앞으로 부풀어 나온 전원 패널
    zs = [4.75 + 12.6 * i / 20 for i in range(21)]
    rs = []
    for z in zs:
        t = (z - zs[0]) / (zs[-1] - zs[0])
        bulge = .15 + .85 * math.sin(math.pi * min(1, max(0, t)) ** .85) ** .7
        w = 15.4
        row = []
        for i in range(25):
            s = i / 24 * 2 - 1
            row.append((w/2 * s, F - .52 - bulge * (1 - abs(s) ** 3.2) * .62, z))
        rs.append(row + [(w/2, F + .4, z), (-w/2, F + .4, z)])
    o = loft(rs, 'plastic_gloss', smooth=False); finish(o, .06, 2, 40)
    # 전원 버튼
    lathe([(0, -.12), (.7, -.1), (.98, -.02), (1.06, .1), (1.06, .7)], (0, F - 1.2, 13.1), 'metal_dark', 1, 48)
    lathe([(1.42, .5), (1.42, -.04), (1.5, -.12), (1.62, -.1), (1.7, .02), (1.7, .5)], (0, F - 1.2, 13.1), 'chrome', 1, 48)
    decal('power', DECALS, .8, (0, F - 1.325, 13.1), '-y')
    cyl(.32, .4, (0, F - 1.0, 9.85), 'metal_dark', 1, 24, .08)
    decal('badge', DECALS, 2.3, (4.9, F - 1.055, 11.6), '-y')
    # 앞면 단자
    for x in (-4.6, -1.9):
        slab((1.45, .7), .3, .08, 1, (x, F + .02, 3.45), 'metal', .03)
        box((1.2, .32, .46), (x, F - .02, 3.45), 'black', .02)
        box((1.05, .3, .16), (x, F - .06, 3.56), 'usb_blue', .02)
    for x, m in ((1.2, 'jack_pink'), (3.4, 'jack_green')):
        lathe([(.24, .2), (.24, -.12), (.32, -.16), (.42, -.12), (.42, .3)], (x, F + .0, 3.45), m, 1, 28)
        cyl(.23, .1, (x, F + .02, 3.45), 'black', 1, 20, .01)
    # 바닥 가까이의 흡기구
    for i in range(3): box((11.5 - i, .1, .14), (0, F - .56, 1.95 - i * .32), 'black', .02)


def internals(root, F, B, L, R):
    X = R - 1.9            # 기판 면
    face = lambda y, z, d=0: (X - d, y, z)
    by0, bz0 = B - .6 - 24.4, 11.4   # 기판 24.4×24.4 (mATX)
    cy, cz = by0 + 15.2, bz0 + 16.4  # CPU 자리
    with group(root, 'part_board'):
        o = box((.16, 24.4, 24.4), (X + .08, by0 + 12.2, bz0 + 12.2), 'pcb', .03, 1)
        o.data.uv_layers.new(name='UVMap')
        for p in o.data.polygons:
            for li in p.loop_indices:
                v = o.data.vertices[o.data.loops[li].vertex_index].co
                o.data.uv_layers['UVMap'].data[li].uv = (.5 - v.y / 24.4, .5 + v.z / 24.4)
        # 소켓, 메모리 슬롯, 확장 슬롯
        box((.5, 5.6, 5.6), face(cy, cz, .25), 'metal', .08)
        for i in range(4):
            y = by0 + 6.9 - i * .98
            box((.75, .62, 14.0), face(y, cz, .37), 'slot_blue' if i % 2 else 'black', .05)
            for s in (-1, 1): box((1.1, .5, .8), face(y, cz + s * 7.25, .55), 'plastic_soft', .08)
        for z, ln in ((bz0 + 7.6, 9), (bz0 + 5.4, 2.6), (bz0 + 3.2, 9)):
            box((1.05, ln, .72), face(by0 + 22 - ln/2, z, .52), 'black', .05)
        # 전원부 방열판(핀이 여러 장)
        for i in range(11): box((2.3, .22, 6.4), face(cy + 4.4 + i * .27, cz + 1, 1.15), 'heatsink', .04, 1)
        for i in range(12): box((2.0, 7.2 / 12 * .5, 1.9), face(cy - 3.3 + i * .6, cz + 5.3, 1.0), 'heatsink', .04, 1)
        o = box((.9, 4.2, 4.2), face(by0 + 5, bz0 + 4.4, .45), 'heatsink', .1, 3)
        for i in range(5): box((.12, 3.6, .1), face(by0 + 5, bz0 + 3 + i * .7, .92), 'black', 0)
        # 콘덴서와 코일
        spots = [(cy + 3.6, cz - 2.6 + i * 1.05) for i in range(6)] + [(cy - 2.8 + i * 1.1, cz + 3.7) for i in range(6)]
        spots += [(by0 + 15.5 + i * 1.2, bz0 + 1.3) for i in range(4)] + [(by0 + 1.4, bz0 + 9 + i * 1.3) for i in range(3)]
        for y, z in spots:
            cyl(.4, 1.0, face(y, z, .5), 'cap', 0, 18, .07)
            box((.03, .36, .8), face(y, z, 1.01), 'cap_mark', 0, rot=(0, 0, 0))
        for i in range(6): box((.7, .95, .95), face(cy + 2.7 - i * 1.15, cz - 4.2, .35), 'choke', .1)
        for y, z, a, b in ((by0+9, bz0+3, 1.6, 1.6), (by0+14, bz0+2.2, 1, 1), (by0+10, bz0+10, 1.2, .8), (by0+17, bz0+1.6, .9, 1.4), (by0+2.5, bz0+13.5, .8, .8)):
            box((.18, a, b), face(y, z, .09), 'chip', .03)
        cyl(1.0, .32, face(by0 + 9.6, bz0 + 6.3, .2), 'metal', 0, 32, .06)
        box((1.2, 1.1, 5.2), face(by0 + .9, bz0 + 16.5, .6), 'plastic_soft', .06)       # 24핀
        for i in range(4): box((.9, 1.6, .7), face(by0 + 1, bz0 + 2 + i * 1.0, .45), 'slot_blue', .06)  # SATA
        for y, z in ((by0+.6, bz0+.6), (by0+.6, bz0+23.8), (by0+23.7, bz0+.6), (by0+12, bz0+23.8), (by0+12, bz0+.6)): screw(face(y, z, .08), 0, .32)
        for i, (hh, m) in enumerate(((3.2, 'metal'), (3.0, 'metal'), (2.8, 'black'), (3.4, 'metal'))):
            if i: box((3.4, 1.9, hh), face(by0 + 23.4, bz0 + 23 - i * 3.65 - 1.2, 1.7), m, .08)
        decal('chip', DECALS, 1.5, face(by0 + 9, bz0 + 3, .19), '-x')
    with group(root, 'part_usb'):
        box((3.4, 1.9, 3.0), face(by0 + 23.4, bz0 + 22, 1.7), 'metal', .08)
        for d in (.9, 2.4): box((.7, .1, 2.2), face(by0 + 24.4, bz0 + 22, d), 'usb_blue', .02)
    with group(root, 'part_cpu'):
        box((.25, 4, 4), face(cy, cz, .62), 'pcb_plain', .03)
        box((.3, 3.3, 3.3), face(cy, cz, .85), 'metal', .12, 3)
    with group(root, 'part_cooler'):
        for i in range(30): box((3.0, .07, 8.6), face(cy - 4.35 + i * .3, cz, 2.9), 'metal', 0)
        cyl(1.6, 3.2, face(cy, cz, 2.6), 'copper', 0, 32, .1)
        fan(4.1, face(cy, cz, 5.6), 0, 9, (9.2, 2.2))
        lathe([(0, 0), (1.35, 0)], face(cy, cz, 6.12), 'black', 0, 24)
        decal('fan', DECALS, 2.5, face(cy, cz, 6.14), '-x')
        for a in (-1, 1):
            for b in (-1, 1): screw(face(cy + a * 4.0, cz + b * 4.0, 6.75), 0, .25)
    for n, i in (('part_memory', 1), ('part_memory2', 3)):
        y = by0 + 6.9 - i * .98
        with group(root, n):
            box((3.1, .14, 13.33), face(y, cz, 2.2), 'pcb_plain', .02, 1)
            for s in (-1, 1):
                box((2.5, .16, 13.1), face(y + s * .19, cz, 2.55), 'ram_metal', .06)
                for q in range(6): box((.09, .1, 11.8), face(y + s * .27, cz, 1.7 + q * .32), 'ram_metal', .03, 1)
            box((.35, .44, 13.1), face(y, cz, 3.85), 'ram_metal', .1, 3)
            box((.3, .17, 12.6), face(y, cz, .82), 'gold', 0)
    with group(root, 'part_storage'):
        y, z = by0 + 13.5, bz0 + 9.9
        box((.1, 8, 2.2), face(y, z, .55), 'pcb_plain', .02)
        for dy, l in ((-2.4, 1.4), (-.4, 1.6), (1.7, 1.6)): box((.14, l, 1.5), face(y + dy, z, .66), 'chip', .03)
        decal('ssd', DECALS, 6.6, face(y, z, .75), '-x')
        screw(face(y - 3.9, z, .62), 0, .2)
    with group(root, 'part_gpu'):
        z, yb = bz0 + 7.6, by0 + 23.6
        ln = 21.5; y = yb - ln/2
        box((10.6, ln, .16), face(y, z + .1, 6.2), 'pcb_plain', .02)
        box((10.4, ln - .3, .2), face(y, z + .45, 6.4), 'metal_dark', .08)                 # 뒷판
        o = box((10.8, ln, 3.2), face(y, z - 1.85, 6.5), 'plastic', .45, 3, cuts=[raw_cyl(4.35, 2.6, face(y - 5.1, z - 3.0, 6.5)), raw_cyl(4.35, 2.6, face(y + 5.1, z - 3.0, 6.5))])
        for s in (-1, 1): fan(4.15, face(y + s * 5.1, z - 3.0, 6.5), 2, 9)
        for i in range(34): box((.5, .1, 1.5), face(y - 9.6 + i * .58, z - .75, 11.8), 'metal', 0)
        box((.18, ln - 3, .5), face(y, z - 2.7, 11.95), 'accent', .06)
        decal('gpu', DECALS, 8.5, face(y - .5, z - 1.82, 11.93), '-x')
        box((11.6, .12, 3.6), face(yb + .5, z - 1.5, 5.6), 'metal', .03)
        for dy in (-7.5, -2, 4, 8.5): screw(face(y + dy, z + .56, 10.6), 2, .2)
    with group(root, 'part_psu'):
        o = box((15, 14, 8.6), (-.4, B - 7.3, 5.9), 'metal_dark', .14, 3)
        decal('psu', DECALS, 10.5, (-7.93, B - 7.6, 5.9), '-x')
        for a in (-1, 1):
            for b in (-1, 1): screw((-7.95, B - 7.3 + a * 6.3, 5.9 + b * 3.6), 0, .25)
        box((8, 14.06, .1), (-.4, B - 7.3, 10.2), 'metal_dark', .03)
    with group(root, 'part_cables'):
        py = B - 14.4
        for i in range(12):
            z, o = 5.0 + (i % 6) * .42, (i // 6) * .42
            tube([(-1 + o, py + .2, z), (-1.5 + o, py - 3, z + .5), (0 + o, py - 6.2, z + 5), (3.5 + o, by0 - 1.8, bz0 + 9 + (i % 6) * .3), (X - 2.9 + o, by0 - 1.4, bz0 + 14.6 + (i % 6) * .7), (X - 1.4 + o * .5, by0 + .8, bz0 + 14.4 + (i % 6) * .83)], .17, 'cable_dark' if i % 3 else 'cable_red', 5, 2)
        for i in range(3):
            tube([(-3, py + .2, 6 + i * .4), (-4, py - 2.5, 7 + i * .4), (-4.6, by0 + 5, bz0 + 4 + i * .4), (X - 9.5, by0 + 4.0, bz0 + 5.4 + i * .45), (X - 9.5, by0 + 2.3 + 1, bz0 + 5.6 + i * .4)], .17, 'cable_dark', 5, 2)
    with group(root, 'part_frontfan'):
        fan(5.7, (0, F + 5.2, 11.0), 1, 7, (12, 2.4))


# ── 패드, 전선 ─────────────────────────────────────
def pad(root, w, d):
    with group(root, 'pad'):
        slab((w, d), .3, 1.4, 2, (0, 0, .15), 'cloth', .06, 8)
        for k, (a, b) in enumerate(((w - .5, d - .5),)):
            pts = ring(a, b, 1.2, 8); n = len(pts)
            tube([(*p, .31) for p in pts] + [(*pts[0], .31)], .07, 'stitch', 3, 1)
