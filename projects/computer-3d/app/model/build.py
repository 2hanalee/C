"""Blender로 모델을 만들고, 음영을 굽고, 웹용 파일로 내보낸다. 사용법: python build.py [--fast] [--only=tower,floor]
--only는 음영을 다시 구울 묶음을 고른다. 나머지는 있던 그림을 그대로 쓴다."""
import math, sys, time
from pathlib import Path
import bpy, bmesh
from PIL import Image, ImageFilter
from kit import *
import parts

OUT = Path(__file__).parent.parent / 'src/assets'
TMP = Path(__file__).parent / '.tmp'; TMP.mkdir(exist_ok=True)
FAST = '--fast' in sys.argv
t0 = time.time()
ONLY = next((a[7:].split(',') for a in sys.argv if a.startswith('--only=')), None)
needs = lambda name: ONLY is None or name in ONLY
log = lambda *a: print(f'[{time.time()-t0:5.1f}s]', *a, flush=True)

reset()
KB_TILT = .26
kb = empty('keyboard', None, (-11, -10, 3.0), (KB_TILT, 0, 0))
mouse = empty('mouse', None, (21, -10, .3))
pad = empty('pad_root', None, (21, -10, 0))
monitor = empty('monitor', None, (-11, 12, 0))
tower = empty('tower', None, (41, 8, 0), (0, 0, math.radians(33)))
for name, fn in (('키보드', lambda: parts.keyboard(kb)), ('마우스', lambda: parts.mouse(mouse)), ('패드', lambda: parts.pad(pad, 26, 20)),
                 ('모니터', lambda: parts.monitor(monitor)), ('본체', lambda: parts.tower(tower))):
    fn(); log(name)

# 키보드와 모니터 전선(바닥을 따라 본체 뒤로)
with group(None, 'cable_keyboard'):
    tube([(-6, -.6, 1.9), (-6, 2, 1.2), (-4, 4.5, .28), (4, 6.5, .28), (12, 4.5, .28), (18, 9, .28), (18, 21, .28), (20, 25, .28), (27, 32, 3), (34, 29, 28), (33, 27, 33)], .24, 'cable_dark', 10, 4)
with group(None, 'cable_monitor'):
    tube([(-9, 18.6, 16), (-8, 20, 9), (-5, 22, .4), (6, 27, .35), (15, 27, .35), (17, 29, .4), (25, 34, 5), (32, 30, 18), (31, 27, 20)], .33, 'cable_dark', 10, 4)

meshes = [o for o in bpy.data.objects if o.type == 'MESH']
tris = 0
for o in meshes:
    o.data.calc_loop_triangles(); tris += len(o.data.loop_triangles)
log('삼각형', tris, '물체', len(meshes))


def under(o, *names):
    while o:
        if any(o.name.startswith(n) for n in names): return True
        o = o.parent
    return False


GROUPS = {
    'keyboard': ([o for o in meshes if under(o, 'keyboard')], 2048, 4),
    'mouse': ([o for o in meshes if under(o, 'mouse')], 1024, 4),
    'monitor': ([o for o in meshes if under(o, 'monitor')], 1024, 8),
    'tower': ([o for o in meshes if under(o, 'tower_', 'led_tower', 'led_disk')], 2048, 5),
    'inside': ([o for o in meshes if under(o, 'part_')], 2048, 5),
}
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 12 if FAST else 40
sc.world = bpy.data.worlds.new('w')
sc.render.bake.margin = 6


def bake(objs, size, dist, name, hide=()):
    img = bpy.data.images.new(name, size, size)
    for m in {s.material for o in objs for s in o.material_slots}:
        nt = m.node_tree
        n = nt.nodes.get('ao') or nt.nodes.new('ShaderNodeTexImage')
        n.name, n.image = 'ao', img
        nt.nodes.active = n
    # 하나로 합친 복사본에 굽는다. 물체마다 따로 구우면 몇 배 느리다.
    dup = []
    for o in objs:
        c = o.copy(); c.data = o.data.copy(); c.parent = None; c.matrix_world = o.matrix_world
        sc.collection.objects.link(c); dup.append(c)
        # 스티커가 자기 밑을 어둡게 만들지 않도록 뺀다
        skip = [i for i, s in enumerate(c.material_slots) if s.material.name == 'decal']
        if skip:
            bm = bmesh.new(); bm.from_mesh(c.data)
            bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in skip], context='FACES')
            bm.to_mesh(c.data); bm.free()
    select(*dup)
    if len(dup) > 1: bpy.ops.object.join()
    one = bpy.context.view_layer.objects.active
    if 'AO' in one.data.uv_layers: one.data.uv_layers.active = one.data.uv_layers['AO']
    for o in {*meshes, *objs}: o.hide_render = o in hide or o in objs
    sc.world.light_settings.distance = dist
    bpy.ops.object.bake(type='AO')
    bpy.data.objects.remove(one)
    for o in meshes: o.hide_render = False
    p = str(TMP / f'{name}.png')
    img.filepath_raw, img.file_format = p, 'PNG'; img.save()
    return Image.open(p).convert('L')


if '--no-bake' not in sys.argv:
    for name, (objs, size, dist) in GROUPS.items():
        for o in objs:
            uv = o.data.uv_layers.new(name='AO'); o.data.uv_layers.active = uv
        select(*objs)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0015)
        bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0015, rotate=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        hide = GROUPS['inside'][0] if name == 'tower' else GROUPS['tower'][0] if name == 'inside' else []
        img = bake(objs, size, dist, 'ao_' + name, hide) if needs(name) else None
        if img: img.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(.7)).save(OUT / f'ao_{name}.webp', quality=78)
        log('음영', name)
        for o in objs: o.data.uv_layers.active = o.data.uv_layers['UVMap']
    # 바닥에 닿는 그림자
    if needs('floor'):
        bpy.ops.mesh.primitive_plane_add(size=1, location=(5, 5, 0)); floor = bpy.context.object
        floor.scale = (200, 140, 1); floor.data.materials.append(mat('floor'))
        sc.cycles.samples = 128
        img = bake([floor], 1024, 30, 'ao_floor', GROUPS['mouse'][0])
        img.filter(ImageFilter.GaussianBlur(2.2)).save(OUT / 'ao_floor.webp', quality=82)
        bpy.data.objects.remove(floor)
        log('바닥 그림자')


bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(TMP / 'computer.glb'), export_apply=True, export_image_format='NONE', export_yup=True)
bpy.ops.wm.save_as_mainfile(filepath=str(TMP / 'computer.blend'))
log('완료')
