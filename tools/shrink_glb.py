import json, struct, io, sys
from PIL import Image
src, dst, maxdim = sys.argv[1], sys.argv[2], int(sys.argv[3])
b = open(src,'rb').read()
jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20+jl])
bin_off = 20 + jl + 8; binb = b[bin_off: bin_off + struct.unpack('<I', b[20+jl:24+jl])[0]]
img_views = {im['bufferView']: i for i, im in enumerate(j.get('images', []))}
out = bytearray(); newviews = []
for vi, v in enumerate(j['bufferViews']):
    data = binb[v.get('byteOffset',0): v.get('byteOffset',0)+v['byteLength']]
    if vi in img_views:
        im = Image.open(io.BytesIO(data)).convert('RGB'); im.thumbnail((maxdim, maxdim))
        o = io.BytesIO(); im.save(o, 'JPEG', quality=82); data = o.getvalue()
        j['images'][img_views[vi]]['mimeType'] = 'image/jpeg'
    while len(out) % 4: out.append(0)
    nv = dict(v); nv['byteOffset'] = len(out); nv['byteLength'] = len(data); out += data; newviews.append(nv)
while len(out) % 4: out.append(0)
j['bufferViews'] = newviews; j['buffers'][0]['byteLength'] = len(out)
js = json.dumps(j, separators=(',',':')).encode()
while len(js) % 4: js += b' '
total = 12 + 8 + len(js) + 8 + len(out)
with open(dst,'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, total)); f.write(struct.pack('<I4s', len(js), b'JSON')); f.write(js)
    f.write(struct.pack('<I4s', len(out), b'BIN\x00')); f.write(out)
print(len(b), '->', total)
