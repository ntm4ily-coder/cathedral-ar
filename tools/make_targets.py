"""Straighten station photos into AR target images (assets/targets/stationN.jpg).

Each photo is warped so the panel's red inner frame becomes a 460x635 px rectangle,
with a margin for the painted border, number and inscription: 561x831 px in all.
stations.js (PANEL) relies on this layout.

Usage: python3 make_targets.py corners.json out_dir
corners.json: {"7": {"photo": "IMG_6553.jpg", "quad": [[x,y] top-left, top-right, bottom-right, bottom-left]}}
(the outer corners of the red frame in the photo, in pixels).
"""
import json, sys
import cv2, numpy as np

W, H = 460, 635            # red frame
ML, MT, MB = 0.11, 0.10, 0.21   # margins, as fractions of the red frame
OW, OH = int(W * (1 + 2 * ML)), int(H * (1 + MT + MB))

quads = json.load(open(sys.argv[1]))
for n, q in quads.items():
    im = cv2.imread(q['photo'])
    dst = np.float32([[ML * W, MT * H], [ML * W + W, MT * H], [ML * W + W, MT * H + H], [ML * W, MT * H + H]])
    M = cv2.getPerspectiveTransform(np.float32(q['quad']), dst)
    out = cv2.warpPerspective(im, M, (OW, OH), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    cv2.imwrite(f'{sys.argv[2]}/station{n}.jpg', out, [cv2.IMWRITE_JPEG_QUALITY, 88])
    print(n, OW, OH)
