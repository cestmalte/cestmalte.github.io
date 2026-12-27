"""Wind and currents (js/wind.js): the usual wind and the usual sea currents of every month.

  pip install numpy scipy xarray zarr fsspec aiohttp requests
  python3 build_wind.py wind|sea|pack WORK_DIR DATA_DIR/wind      (first wind and sea, then pack)

  wind  ERA5 (ECMWF, Copernicus Climate Change Service, CC BY 4.0), mean of 1990-2019, 10 m above ground, from the climatology of
        WeatherBench 2 (gs://weatherbench2). u, v and the mean speed on a 512 x 256 grid.
  sea   HYCOM GOFS 3.1 reanalysis (US Naval Research Laboratory, "no restrictions on the use of this data"),
        https://registry.opendata.aws/hycom-gofs-3pt1-reanalysis/: noon of the 6th and 21st of every month 1994-2015 (a few files are
        missing there), top layer only, so about 90 MB of every 4.8 GB file are read. Takes about 6 minutes.
  pack  w01.bin ... w12.bin, c01.bin ... c12.bin: three planes of whole numbers (east, north, and speed or water temperature), speeds as
        square roots, every number as the step from its left neighbour, deflated. For the sea every month is mixed with the months
        around it (1:2:1), which takes away single eddies.
"""
import datetime, pathlib, struct, sys, threading, time, zlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import requests
from scipy import ndimage as nd

STEP, TMP, OUT = sys.argv[1], pathlib.Path(sys.argv[2]), pathlib.Path(sys.argv[3])

if STEP == "wind":
    import xarray as xr

    W='https://storage.googleapis.com/weatherbench2/datasets/era5-hourly-climatology/1990-2019_6h_512x256_equiangular_conservative.zarr'
    d=xr.open_zarr(W,consolidated=True)[['10m_u_component_of_wind','10m_v_component_of_wind','10m_wind_speed']]
    m=xr.DataArray([(datetime.date(2020,1,1)+datetime.timedelta(int(x)-1)).month for x in d.dayofyear.values],dims='dayofyear')
    r=d.mean('hour').groupby(m.rename('month')).mean().transpose('month','latitude','longitude').load()
    np.savez(TMP/'wind.npz',u=r['10m_u_component_of_wind'].values,v=r['10m_v_component_of_wind'].values,s=r['10m_wind_speed'].values,lat=r.latitude.values,lon=r.longitude.values)

if STEP == "sea":

    B='https://hycom-gofs-3pt1-reanalysis.s3.amazonaws.com/'
    S=requests.Session(); S.mount('https://',requests.adapters.HTTPAdapter(pool_maxsize=16,max_retries=4))
    def rng(k,a,n):
        for i in range(5):
            try:
                r=S.get(B+k,headers={'Range':f'bytes={a}-{a+n-1}'},timeout=90)
                if r.status_code==206 and len(r.content)==n: return r.content
                if r.status_code==404: raise KeyError(k)
            except requests.RequestException: time.sleep(2)
        raise IOError(k)
    def header(k):
        b=rng(k,0,65536); p=[8]
        def i4(): v=struct.unpack('>i',b[p[0]:p[0]+4])[0]; p[0]+=4; return v
        def nm(): n=i4(); s=b[p[0]:p[0]+n].decode(); p[0]+=(n+3)//4*4; return s
        size={1:1,2:1,3:2,4:4,5:4,6:8}; fmt={3:'>i2',4:'>i4',5:'>f4',6:'>f8'}
        def atts():
            t,n=i4(),i4(); o={}
            for _ in range(n):
                a=nm(); ty=i4(); c=i4(); raw=b[p[0]:p[0]+c*size[ty]]; p[0]+=(c*size[ty]+3)//4*4
                o[a]=raw.decode('latin1') if ty==2 else np.frombuffer(raw,fmt.get(ty,'u1')).tolist()
            return o
        i4(); n=i4(); dims=[(nm(),i4()) for _ in range(n)]; atts(); i4(); n=i4(); V={}
        for _ in range(n):
            a=nm(); d=[i4() for _ in range(i4())]; at=atts(); ty=i4(); i4(); off=struct.unpack('>q',b[p[0]:p[0]+8])[0]; p[0]+=8
            V[a]=(off,[dims[x][1] for x in d],fmt.get(ty),at)
        return V

    keys=[]
    for y in range(1994,2016):
        for m in range(1,13):
            for d in (6,21):
                keys.append((y,m,d))
    exp={}
    for y in range(1994,2016):   # the number of the model run, changes within some years

        exp[y]=[]
        for e in range(530,540):
            t=S.get(B,params={'list-type':2,'prefix':f'{y}/hycom_GLBv0.08_{e}_','max-keys':1}).text
            if '<Key>' in t: exp[y].append(e)
    print(exp,flush=True)
    k0=f'2010/hycom_GLBv0.08_{exp[2010][0]}_2010010112_t000.nc'; V=header(k0)
    lat=np.frombuffer(rng(k0,V['lat'][0],3251*8),'>f8'); lon=np.frombuffer(rng(k0,V['lon'][0],4500*8),'>f8')
    by=np.clip(((lat+90)/.25).astype(int),0,719); bx=np.clip(((lon+180.0001)/.25).astype(int),0,1439)
    ry=np.flatnonzero(np.r_[True,np.diff(by)>0]); rx=np.flatnonzero(np.r_[True,np.diff(bx)>0]); Y=by[ry]
    SUM={a:np.zeros((12,720,1440),'f8') for a in('water_u','water_v','water_temp','sp')}; N={a:np.zeros((12,720,1440),'f4') for a in SUM}
    L=threading.Lock(); done=[0]
    def grid(a): return np.add.reduceat(np.add.reduceat(a,ry,0),rx,1)
    def one(q):
        y,m,d=q
        for e in exp[y]:
            k=f'{y}/hycom_GLBv0.08_{e}_{y}{m:02d}{d:02d}12_t000.nc'
            if S.head(B+k).status_code==200: break
        else: print('missing',q,flush=True); return
        H=header(k); f={}
        for a in('water_u','water_v')+(('water_temp',) if d==6 else ()):
            f[a]=np.frombuffer(rng(k,H[a][0],3251*4500*2),'>i2').reshape(3251,4500).astype('f4')
        out={a:(grid(np.where(x>-29000,x,0)),grid((x>-29000).astype('f4'))) for a,x in f.items()}
        u,v=f['water_u'],f['water_v']; ok=u>-29000; out['sp']=(grid(np.where(ok,np.hypot(u,v),0)),out['water_u'][1])
        with L:
            for a,(s,n) in out.items(): SUM[a][m-1,Y]+=s; N[a][m-1,Y]+=n
            done[0]+=1
            if done[0]%20==0: print(done[0],round(time.time()-T),flush=True)
    T=time.time()
    def safe(q):
        try: one(q)
        except Exception as e: print('fail',q,repr(e),flush=True)
    with ThreadPoolExecutor(10) as p: list(p.map(safe,keys))
    o={a:np.where(N[a]>0,SUM[a]/np.maximum(N[a],1)/1000+(20 if a=='water_temp' else 0),np.nan).astype('f4') for a in SUM}
    np.savez_compressed(TMP/'ocean.npz',**o); print('ok',done)

if STEP == "pack":

    SRC = TMP
    def save(name, planes):
        q = np.stack([np.clip(np.rint(p), -127, 127).astype('i2') for p in planes])
        d = np.diff(q, axis=2, prepend=0).astype('i1')
        c = zlib.compressobj(9, zlib.DEFLATED, -15); b = c.compress(d.tobytes()) + c.flush(); (OUT / name).write_bytes(b); return len(b)
    root = lambda v, m: np.sign(v) * np.sqrt(np.minimum(np.abs(v) / m, 1)) * 127
    w = np.load(SRC / 'wind.npz'); s = 0
    def shift(a):   # south first, 0..360, points at 0.0 -> north first, cells of -180..180
        a = np.roll(a[:, ::-1], 256, axis=2); return (a + np.roll(a, -1, axis=2)) / 2   # cell centres lie half a step further east
    U, V, S = shift(w['u']), shift(w['v']), shift(w['s'])
    for m in range(12): s += save(f'w{m+1:02d}.bin', [root(U[m], 20), root(V[m], 20), S[m] / 20 * 254 - 127])
    print('wind', s, S.max(), np.hypot(U, V).max())
    if (SRC / 'ocean.npz').exists():
        o = np.load(SRC / 'ocean.npz'); s = 0
        k = np.array([.25, .5, .25])
        A = {}
        for n in ('water_u', 'water_v', 'water_temp'):
            a = o[n][:, ::-1]; ok = np.isfinite(a); z = np.where(ok, a, 0)
            near = lambda x, w: nd.gaussian_filter(x, (0, w, w), mode=('nearest', 'nearest', 'wrap'))
            num, den = near(z.astype('f8'), .8), near(ok.astype('f8'), .8)
            num = .25 * np.roll(num, 1, 0) + .5 * num + .25 * np.roll(num, -1, 0); den = .25 * np.roll(den, 1, 0) + .5 * den + .25 * np.roll(den, -1, 0)
            b = lambda x: x.reshape(12, 360, 2, 720, 2).mean((2, 4))
            num, den = b(num), b(den); g = np.where(den > .25, num / np.maximum(den, 1e-6), np.nan)
            if n == 'water_temp':   # water next to the coast keeps its colour: land takes the temperature of the nearest water
                for m in range(12):
                    i = nd.distance_transform_edt(~np.isfinite(g[m]), return_distances=False, return_indices=True); g[m] = g[m][tuple(i)]
            A[n] = np.nan_to_num(g)
        for m in range(12): s += save(f'c{m+1:02d}.bin', [root(A['water_u'][m], 2.5), root(A['water_v'][m], 2.5), (A['water_temp'][m] - 15) / 17 * 127])
        print('sea', s, np.hypot(A['water_u'], A['water_v']).max(), A['water_temp'].min(), A['water_temp'].max())
