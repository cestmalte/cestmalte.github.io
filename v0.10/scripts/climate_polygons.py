import rasterio, numpy as np, json, sys
from rasterio.enums import Resampling
from rasterio import features
from affine import Affine
r=rasterio.open(sys.argv[1]); f=int(sys.argv[2])  # downsample factor
w,h=r.width//f,r.height//f
a=r.read(1,out_shape=(h,w),resampling=Resampling.mode)
t=r.transform*Affine.scale(f)
print(np.bincount(a.ravel()))
feats=[]
for geom,val in features.shapes(a,mask=a>0,transform=t,connectivity=4):
    feats.append({"type":"Feature","properties":{"z":int(val)},"geometry":geom})
json.dump({"type":"FeatureCollection","features":feats},open(sys.argv[3],"w"))
print(len(feats))
# The app also needs a 0.5° lookup grid for the tooltip ("Climate: Temperate"), stored as t.grid = {w, h, s}
# with one digit per cell, rows from the north. Made with:
#   a = r.read(1, out_shape=(360, 720), resampling=Resampling.mode); s = "".join(str(int(v)) for v in a.ravel())
