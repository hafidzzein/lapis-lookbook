# Versi ringan bentuk baju untuk rak (15 baju sekaligus) dan layar kecil: <look>-m<k>.bin -> <look>-l<k>.bin
# blender -b --factory-startup -P tools/light_meshes.py
import bpy, glob, os, numpy as np
for path in sorted(glob.glob(os.path.join(os.path.dirname(__file__), '..', 'assets', 'img', '*-m?.bin'))):
    raw = open(path, 'rb').read()
    n, m, top, neck = np.frombuffer(raw, np.uint32, 4)
    pos = np.frombuffer(raw, np.int16, n * 3, 16).reshape(-1, 3) / 8
    index = np.frombuffer(raw, np.uint16, m, 16 + -(-(int(n) * 6) // 4) * 4).reshape(-1, 3)
    mesh = bpy.data.meshes.new('b')
    mesh.from_pydata(pos.tolist(), [], index.tolist())
    ob = bpy.data.objects.new('b', mesh)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('d', 'DECIMATE')
    mod.ratio = 0.24
    out = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    out.calc_loop_triangles()
    v = np.array([p.co[:] for p in out.vertices])
    t = np.array([q.vertices[:] for q in out.loop_triangles], np.uint16)
    body = np.round(v * 8).astype(np.int16).tobytes()
    head = np.array([len(v), t.size, top, neck], np.uint32).tobytes()
    open(path.replace('-m', '-l'), 'wb').write(head + body + b'\0' * (-len(body) % 4) + t.tobytes())
    print('ringan', os.path.basename(path), n, '->', len(v))
    bpy.data.objects.remove(ob)
