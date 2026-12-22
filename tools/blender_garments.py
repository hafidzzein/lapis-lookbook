"""Bentuk baju di Blender dari ukuran siluet: badan + lengan -> satu kain berlubang -> assets/img/<look>-m<k>.bin
blender -b --factory-startup -P tools/blender_garments.py -- <folder json> <file .blend keluaran>"""
import bpy, bmesh, json, math, pathlib, sys
import numpy as np
from mathutils import Vector
args = sys.argv[sys.argv.index('--') + 1:]
prof, blend = pathlib.Path(args[0]), args[1]
root = pathlib.Path(__file__).resolve().parent.parent / 'assets/img'
CX, N, VOX = 412.0, 40, 15.0
bpy.ops.wm.read_factory_settings(use_empty=True)
sm = lambda a, n=5: np.convolve(np.pad(a, n, mode='edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid')
step = lambda x, a, b: float(np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1)))

def tube(bm, rings):
    vs = [[bm.verts.new(p) for p in r] for r in rings]
    for a, b in zip(vs, vs[1:]):
        for i in range(len(a)):
            j = (i + 1) % len(a); bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(vs[0][::-1]); bm.faces.new(vs[-1])

def garment(look, k, slot):
    for o in bpy.context.selected_objects: o.select_set(False)
    P = json.loads((prof / f'{look}-{k}.json').read_text())
    top, hem, cuff = P['top'], P['hem'], P['cuff']
    ys = np.array([r[0] for r in P['rows']], float)
    L = np.array([r[1][0][0] for r in P['rows']], float); R = np.array([r[1][-1][1] for r in P['rows']], float)
    vest = cuff == 0
    end = hem if vest else min(hem, cuff)
    use = (ys < end - 12); full = np.percentile((R - L)[use], 90)
    sh = ys[np.argmax((R - L) > .68 * full)]                       # baris bahu
    arm = sh + (150 if vest else 185)
    depth = {1: 88, 2: 100, 3: 122}[k] * (1.1 if (look, k) == ('malam', 3) else 1)
    # tepi dalam lengan: dari celah badan-lengan bila ada, kalau tidak dari lebar lengan yang wajar
    inner = []
    if not vest:
        for side in (0, 1):
            pts = [(r[0], r[1][0][1] if side == 0 else r[1][-1][0]) for r in P['rows'] if arm + 40 < r[0] < min(cuff, hem) - 30 and len(r[1]) >= 3 and 60 < (r[1][0][1] - r[1][0][0] if side == 0 else r[1][-1][1] - r[1][-1][0]) < 190]
            edge = L if side == 0 else R; s = 1 if side == 0 else -1
            wide = np.interp(ys, [arm, cuff], [142, 104] if k < 3 else [158, 122])
            base = edge + s * wide
            if len(pts) > 6:
                q = np.array(pts, float); fit = np.polyval(np.polyfit(q[:, 0], q[:, 1], 1), ys)
                base = edge + s * np.clip(s * (fit - edge), 84, 165)
            inner.append(sm(base, 6))
    Ls, Rs = sm(L, 2), sm(R, 2)
    bm = bmesh.new()
    # badan
    chest, rings, bounds = None, [], []
    for y in np.arange(top - 44, hem + 100, 12.0):
        yy = min(y, hem - 90, ys.max())
        l, r = np.interp(yy, ys, Ls), np.interp(yy, ys, Rs)
        if not vest:
            t = step(y, arm - 10, arm + 90)
            il, ir = np.interp(min(yy, cuff - 30), ys, inner[0]) - 16, np.interp(min(yy, cuff - 30), ys, inner[1]) + 16
            if k == 3 and hem > cuff + 60:          # coat dan jas melebar rata sampai siluet di bawah manset
                u = float(np.clip((y - arm) / (cuff + 70 - arm), 0, 1)); q = max(yy, cuff + 70)
                sil, sir = il, ir
                il, ir = np.interp(arm + 50, ys, inner[0]) * (1 - u) + np.interp(q, ys, Ls) * u, np.interp(arm + 50, ys, inner[1]) * (1 - u) + np.interp(q, ys, Rs) * u
                if y < cuff + 40: il, ir = min(il, sil), max(ir, sir)     # badan selalu masuk ke balik lengan
            l, r = l * (1 - t) + il * t, r * (1 - t) + ir * t
        elif y > hem - 40: l, r = np.interp(hem - 40, ys, Ls), np.interp(hem - 40, ys, Rs)
        a, c = (r - l) / 2, (l + r) / 2
        if y > arm + 50:
            chest = chest or a
            a = max(a, chest * (.97 if k < 3 else .95))              # jatuh lurus, tidak mengerut di pinggang
            if not vest: c = CX * .5 + c * .5
        b = 62 + (depth - 62) * step(y, sh - 30, arm + 20)
        b *= 1 + .1 * step(y, arm, hem)
        fold = (5 if k < 3 else 9) * step(y, arm + 80, hem)
        bounds.append((y, c - a, c + a))
        ring = []
        for i in range(N):
            th = 2 * math.pi * i / N; cs, sn = math.cos(th), math.sin(th)
            e = .86                                                   # sedikit lebih persegi daripada elips
            x, z = math.copysign(abs(cs) ** e, cs) * a, math.copysign(abs(sn) ** e, sn) * b
            z += fold * math.sin(th * 7 + slot) * abs(sn)
            ring.append((c + x, -y, z))
        rings.append(ring)
    tubes = [rings]
    cuts = [(Vector((0, -(hem - 6), 0)), Vector((0, -1, 0))), (Vector((0, -(top + 9), 0)), Vector((0, 1, -.16)))]
    # lengan
    if not vest:
        for side in (0, 1):
            edge = Ls if side == 0 else Rs; s = 1 if side == 0 else -1
            rad = np.abs(inner[side] - edge) / 2
            body_rows = (ys > arm + 40) & (ys < cuff - 60); rad[body_rows] = np.minimum.accumulate(rad[body_rows]); rad[ys >= cuff - 60] = rad[body_rows][-1]; rad = sm(rad, 4)
            cen = edge + s * rad
            lo = np.array([y for y in np.arange(arm + 20, cuff - 70, 12)])
            line = np.polyfit(lo, np.interp(lo, ys, cen), 2)
            y1 = cuff - 90; slope = np.polyval(np.polyder(line), y1)
            sl = lambda y: np.polyval(line, y) if y < y1 else np.polyval(line, y1) + slope * (y - y1)
            join = lambda y: float(np.interp(y, ys, cen)) * (1 - step(y, arm + 20, arm + 120)) + sl(y) * step(y, arm + 20, arm + 120)
            rings = []
            path = [(join(y) + s * (60 if k < 3 else 22) * step(arm - 50 - y, 0, 90), y) for y in np.arange(arm - 130, arm + 20, 14)] + [(join(y), y) for y in np.arange(arm + 20, cuff + 34, 14)]
            for n, (x, y) in enumerate(path):
                p0, p1 = path[max(n - 1, 0)], path[min(n + 1, len(path) - 1)]
                d = Vector((p1[0] - p0[0], -(p1[1] - p0[1]), 0)).normalized(); side_v = Vector((-d.y, d.x, 0))
                rr = float(np.interp(np.clip(y, arm + 30, cuff - 50), ys, rad)); dz = rr * (.92 if k < 3 else .98)
                if y < arm: dz *= .86 + .14 * step(y, arm - 130, arm)
                rings.append([(Vector((x, -y, 0)) + side_v * (math.cos(2 * math.pi * i / 24) * rr) + Vector((0, 0, math.sin(2 * math.pi * i / 24) * dz)))[:] for i in range(24)])
            tubes.append(rings)
            d = Vector((sl(cuff) - sl(cuff - 60), -60, 0)).normalized()
            cuts.append((Vector((sl(cuff - 18), -(cuff - 18), 0)), d))
    # tiap potongan (badan, dua lengan) dihaluskan sendiri lalu dibuka ujungnya; lengan masuk ke bahu seperti jahitan
    bm.free(); bm = bmesh.new()
    for n, rings in enumerate(tubes):
        pb = bmesh.new(); tube(pb, rings); bmesh.ops.recalc_face_normals(pb, faces=pb.faces)
        me = bpy.data.meshes.new('potongan'); pb.to_mesh(me); pb.free()
        tmp = bpy.data.objects.new('potongan', me); bpy.context.collection.objects.link(tmp)
        mod = tmp.modifiers.new('Kain', 'REMESH'); mod.mode = 'VOXEL'; mod.voxel_size = VOX if k < 3 else VOX + 1; mod.adaptivity = 0
        got = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        pb = bmesh.new(); pb.from_mesh(got)
        for _ in range(6): bmesh.ops.smooth_vert(pb, verts=pb.verts, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        for c in (cuts[:2] if n == 0 else [cuts[n + 1]]):
            bmesh.ops.bisect_plane(pb, geom=pb.faces[:] + pb.edges[:] + pb.verts[:], dist=.5, plane_co=c[0], plane_no=c[1], clear_outer=True)
        bmesh.ops.delete(pb, geom=[v for v in pb.verts if not v.link_faces], context='VERTS')
        # tepi potongan dirapikan: titik yang berdempet disatukan, lalu garisnya diluruskan
        bmesh.ops.remove_doubles(pb, verts=[v for v in pb.verts if v.is_boundary], dist=7)
        for _ in range(4):
            new_co = {v: sum(((e.other_vert(v).co) for e in v.link_edges if e.is_boundary), Vector()) / 2 for v in pb.verts if v.is_boundary and sum(e.is_boundary for e in v.link_edges) == 2}
            for v, co in new_co.items(): v.co = v.co.lerp(co, .5)
        pb.to_mesh(got); pb.free(); bm.from_mesh(got)
        bpy.data.objects.remove(tmp)
    new = bpy.data.meshes.new(f'{look}-{k}'); ob = bpy.data.objects.new(new.name, new); bpy.context.collection.objects.link(ob)
    # pundak ditekan sampai siluet foto, jadi kainnya tetap tertutup dari samping
    sil = np.array(P['sil'], float); a0, a1 = P['tips']
    for v in bm.verts:
        x = v.co.x
        if (x < a0 or x > a1) and abs(x - CX) < 250 and -v.co.y < arm:
            up = np.interp(x, np.arange(len(sil)), sil) + 3 + v.co.y
            if up > 0: v.co.y -= min(up, 70)
    # tepi dilipat ke dalam supaya kainnya terlihat punya tebal
    bm.normal_update()
    for depth_in in (6, 16):
        edges = [e for e in bm.edges if e.is_boundary]
        nor = {v: v.normal.copy() for e in edges for v in e.verts}
        ret = bmesh.ops.extrude_edge_only(bm, edges=edges)['geom']
        pos = {tuple(round(c, 3) for c in v.co): n for v, n in nor.items()}
        for v in [g for g in ret if isinstance(g, bmesh.types.BMVert)]:
            n = pos.get(tuple(round(c, 3) for c in v.co), v.normal); v.co -= n * depth_in
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for f in bm.faces: f.smooth = True
    bm.verts.index_update()
    pos = np.array([v.co[:] for v in bm.verts]); idx = np.array([[v.index for v in f.verts] for f in bm.faces], np.uint16)
    pos[:, 0] -= CX; pos[:, 1] += top
    assert len(pos) < 65536
    (root / f'{look}-m{k}.bin').write_bytes(np.array([len(pos), idx.size, top, P['tips'][0] | P['tips'][1] << 16], np.uint32).tobytes() + np.round(pos * 8).astype(np.int16).tobytes() + (b'\0\0' if len(pos) % 2 else b'') + idx.tobytes())
    bm.to_mesh(new); bm.free(); ob.scale = (.001,) * 3; ob.rotation_euler = (math.pi / 2, 0, 0); ob.location = (slot % 5 * 1.1, 0, -(slot // 5) * 1.7); ob.select_set(False)
    print('BAJU', look, k, 'titik', len(pos), 'potongan', len(tubes), 'arm', arm, 'x', pos[:, 0].min().round(), pos[:, 0].max().round())

for s, (l, k) in enumerate((l, k) for k in (1, 2, 3) for l in ('senja', 'malam', 'kabut', 'tanah', 'lumut')): garment(l, k, s)
bpy.ops.wm.save_as_mainfile(filepath=blend, compress=True)
# gambar periksa
sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'; sc.display.shading.light = 'STUDIO'; sc.display.shading.show_cavity = True
sc.render.resolution_x, sc.render.resolution_y = 1500, 1300
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 6.2
for name, yaw in (('depan', 0), ('samping', 1.0)):
    for o in sc.objects:
        if o.type == 'MESH': o.rotation_euler = (math.pi / 2, 0, yaw)
        if o.type == 'MESH' and yaw == 0 and not o.get('c'): o['c'] = 1; o.data.transform(__import__('mathutils').Matrix.Translation((-CX, 0, 0)))
    cam.location = (2.2, -20, -2.45); cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.render.filepath = str(pathlib.Path(args[0]).parent / f'cek-{name}.png'); bpy.ops.render.render(write_still=True)
