"""Bentuk celana di Blender dari garis siluetnya: pinggul + dua kaki -> satu kain berlubang -> assets/img/celana/<id>-l.bin
Format berkasnya sama dengan baju (lihat loadMesh di js/assets3d.js).
blender -b --factory-startup -P tools/blender_pants.py -- <folder json> [gambar periksa.png]"""
import bpy, bmesh, json, math, pathlib, sys
import numpy as np
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]
src = pathlib.Path(args[0])
root = pathlib.Path(__file__).resolve().parent.parent / 'assets/img/celana'
CX, N, VOX = 412.0, 36, 13.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sm = lambda a, n=6: np.convolve(np.pad(np.asarray(a, float), n, mode='edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid')

def tube(bm, rings):
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    for a, b in zip(vs, vs[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a); bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])

def ring(c, y, a, b, e, wave=0, seed=0):
    out = []
    for i in range(N):
        t = 2 * math.pi * i / N; cs, sn = math.cos(t), math.sin(t)
        out.append((c + math.copysign(abs(cs) ** e, cs) * a, -y, math.copysign(abs(sn) ** e, sn) * b + wave * math.sin(t * 5 + seed) * abs(sn)))
    return out

def pants(name, slot):
    rows = [(y, p) for y, p in json.loads((src / f'{name}.json').read_text()) if p]
    top, hem = rows[0][0], rows[-1][0]
    ys = np.array([r[0] for r in rows], float)
    L, R = sm([r[1][0][0] for r in rows]), sm([r[1][-1][1] for r in rows])
    two = [(y, p[0][1], p[-1][0]) for y, p in rows if y > top + 200 and len(p) > 1 and p[-1][0] - p[0][1] > 6]
    crotch = two[0][0]
    ty = np.array([t[0] for t in two], float); li, ri = sm([t[1] for t in two]), sm([t[2] for t in two])
    last = min(ys[ys > hem - 60].min(), hem - 30)              # ujung bawah fotonya melengkung: pakai baris yang masih utuh
    at = lambda y, v, x=ys: float(np.interp(min(max(y, x[0]), last), x, v))
    bm = bmesh.new()
    hip = []
    for y in np.arange(top - 40, crotch + 26, 11.0):
        l, r = at(y, L), at(y, R); a = (r - l) / 2
        t = np.clip((y - top) / (crotch - top), 0, 1)
        shrink = 1 - .5 * np.clip((y - crotch + 20) / 46, 0, 1)
        hip.append(ring((l + r) / 2, y, a * (1 if y < crotch - 6 else .97), (26 + 74 * (lambda s: s * s * (3 - 2 * s))(min(1, t * 1.5))) * shrink, .84))
    tubes = [hip]
    for side in (0, 1):
        leg = []
        for y in np.arange(crotch - 120, hem + 40, 11.0):
            o = at(y, L if side == 0 else R)
            i = at(max(y, crotch + 24), li if side == 0 else ri, ty)
            if y < crotch + 24: i += (1 if side == 0 else -1) * -8 * (crotch + 24 - y) / 144
            a = abs(i - o) / 2; k = np.clip((y - crotch) / (hem - crotch), 0, 1)
            if y < crotch: a *= .95
            leg.append(ring((o + i) / 2, y, a, a * (.92 - .06 * k) * (.86 + .14 * np.clip((y - crotch + 120) / 120, 0, 1)), .92, 3.5 * k, side * 2 + slot))
        tubes.append(leg)
    for t in tubes: tube(bm, t)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('Kain', 'REMESH'); mod.mode = 'VOXEL'; mod.voxel_size = VOX; mod.adaptivity = 0
    got = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new(); bm.from_mesh(got)
    for _ in range(5): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # pinggang dibuka datar (lengkung depannya datang dari foto), ujung kaki dibuka
    for co, no in ((Vector((0, -(top - 1), 0)), Vector((0, 1, 0))), (Vector((0, -(hem - 5), 0)), Vector((0, -1, 0)))):
        bmesh.ops.bisect_plane(bm, geom=bm.faces[:] + bm.edges[:] + bm.verts[:], dist=.5, plane_co=co, plane_no=no, clear_outer=True)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if v.is_boundary], dist=6)
    bm.to_mesh(got); bm.free()
    ob.modifiers.clear(); ob.data = got
    mod = ob.modifiers.new('Ringan', 'DECIMATE'); mod.ratio = min(1, 2300 / len(got.vertices))
    got = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bm = bmesh.new(); bm.from_mesh(got); bm.normal_update()
    for depth in (6, 16):                                       # tepi dilipat ke dalam supaya kainnya punya tebal
        edges = [e for e in bm.edges if e.is_boundary]
        nor = {tuple(round(c, 3) for c in v.co): v.normal.copy() for e in edges for v in e.verts}
        for v in [g for g in bmesh.ops.extrude_edge_only(bm, edges=edges)['geom'] if isinstance(g, bmesh.types.BMVert)]:
            v.co -= nor.get(tuple(round(c, 3) for c in v.co), v.normal) * depth
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    bm.verts.index_update()
    pos = np.array([v.co[:] for v in bm.verts]); idx = np.array([[v.index for v in f.verts] for f in bm.faces], np.uint16)
    pos[:, 0] -= CX; pos[:, 1] += top
    body = np.round(pos * 8).astype(np.int16).tobytes()
    # letak kerah 0 dan 1: jauh di luar celana, jadi tidak ada lengkung tengkuk yang dipotong
    (root / f'{name}-l.bin').write_bytes(np.array([len(pos), idx.size, top, 0 | 1 << 16], np.uint32).tobytes() + body + b'\0' * (-len(body) % 4) + idx.tobytes())
    bm.to_mesh(got); bm.free(); ob.modifiers.clear(); ob.data = got
    ob.data.transform(__import__('mathutils').Matrix.Translation((-CX, 0, 0)))
    ob.scale = (.001,) * 3; ob.location = (slot * .62, 0, 0)
    print('CELANA', name, 'titik', len(pos), 'x', pos[:, 0].min().round(), pos[:, 0].max().round(), 'y', pos[:, 1].min().round(), 'z', pos[:, 2].min().round(), pos[:, 2].max().round(), 'selangkangan', crotch)
    return ob

obs = [pants(n, i) for i, n in enumerate(('jeans', 'cargo', 'trackpants', 'sweatpants'))]
if len(args) > 1:
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
    sc.render.resolution_x, sc.render.resolution_y = 1600, 800
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.7; cam.location = (.93, -9, -.6); cam.rotation_euler = (math.pi / 2, 0, 0)
    for i, o in enumerate(obs): o.rotation_euler = (math.pi / 2 + (.0 if i % 2 == 0 else .25), 0, (0, .5, 1.0, .6)[i])
    sc.render.filepath = args[1]; bpy.ops.render.render(write_still=True)
