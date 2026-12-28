"""v0.17 Great migrations: tracking data of 18 kinds of animals -> data/migrations/tracks.json

  python3 scripts/build_migrations.py RAW        (RAW: a folder for the downloads, about 1 GB, not in the repo)
  needs: pandas, numpy, openpyxl, duckdb

Every animal is put on a regular grid of days, cleaned of impossible jumps, lightly smoothed, and cut to the 365 days with the
longest way. Days without a position within 3.5 days are marked as a gap. Only data that may be used commercially:
- Movebank Data Repository, CC0 unless the list below says CC BY 4.0. Files there can hold more than one species, so check the taxon.
- Arctic tern: Alerstam et al. 2019, doi:10.5061/dryad.d6080nt, CC0, from the copy on Zenodo (record 4987461).
- Bar-tailed godwit doi:10.5066/P9A9BYQW and buff-breasted sandpiper doi:10.5066/P9TYMUID, USGS Alaska Science Center, public domain.
  Download their KML files by hand into RAW/usgs/godwit and RAW/usgs/sandpiper.
- Humpback whale, southern elephant seal, wandering albatross: Retrospective Analysis of Antarctic Tracking Data (Ropert-Coudert et al.
  2020, SCAR), CC BY 4.0; leatherback turtle: Luschi et al. 2006, OBIS-SEAMAP dataset 439, CC BY 4.0. Both from OBIS open data on AWS.
  OBIS lists some datasets as free although their records say "non-commercial": always read the licence in the records.
"""
import glob, gzip, json, os, re, sys, urllib.request
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import duckdb, numpy as np, pandas as pd

RAW = sys.argv[1] if len(sys.argv) > 1 else "raw"
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "migrations", "tracks.json")
MOVEBANK = {   # file name here -> its id in the repository
    "aae5d565_argos": "f0147626-8366-4b23-9a55-b2a76e75acbc",  # white stork, 10.5441/001/1.k29d81dh
    "aae5d565_gps": "84f0b4f6-360c-4f4a-930a-f3b1ee17ccb0",
    "9524d3fd_main": "d9c00b17-8072-41a1-a44c-1e7612ce9405",  # osprey, 10.5441/001/1.sv6335t3
    "3d43c5d0_argos": "8405a4b2-f3dd-4c09-b84c-8c166a3961f8",  # cuckoo, 10.5441/001/1.vk36vq82
    "3d43c5d0_gps": "a94c8357-4235-4049-8ec4-57e159ae2cb0",
    "21e96dfb_main": "a45cd4c2-afe7-45f2-ba91-06e2934d6727",  # turkey vulture (and black vulture), 10.5441/001/1.37r2b884
    "fd78ade4_main": "ac6bd247-be0e-4897-924f-35eea89dccac",  # demoiselle crane (and white-naped crane), Transbaikalia, 10.5441/001/1.592, CC BY 4.0
    "386d7ca8_main": "5aa84c23-55d7-43a9-89b7-8f08e6c38e29",  # demoiselle crane, Taman and Azov, 10.5441/001/1.594, CC BY 4.0
    "88c61e4c_main": "460c7033-3e6d-40f9-b41e-90136b6fd206",  # demoiselle crane, Altai, 10.5441/001/1.596, CC BY 4.0
    "a09b1cb2_argos": "82746625-64d3-4081-86e9-e26243e6197e",  # far eastern curlew, 10.5441/001/1.v8r49083
    "a09b1cb2_gps": "7208165e-8015-4929-9a51-9c8d93bb2177",
    "68886fec_main": "922b9685-6dcb-44a6-8b74-0995fe38c085",  # Stejneger's petrel, 10.5441/001/1.301
    "7fb8ee56_main": "aca1254b-7574-4677-a4d0-5fc23415859f",  # humpback whale, east Australia, 10.5441/001/1.294
    "0a818ffd_main": "7045a29d-6034-43ff-8ec8-7ce46c736691",  # loggerhead, 10.5441/001/1.m3c90703
    "5b6706c8_gps": "1ff949f2-3df4-45fb-ac16-bbf1ddf32108",  # wildebeest, 10.5441/001/1.h0t27719
    "789a0aa7_gps": "0aaad100-e7b1-4cc6-b931-f3c3ccaf887d",  # caribou, 10.5441/001/1.p5bn656k
    "0e3a4577_main": "de7b956a-f5b6-4727-a2cc-a119a1217a68",  # mule deer, 10.5441/001/1.708
}
RAATD, LUSCHI = "48cb8624-a221-47ed-9a6d-b99b0bb394e0", "30bc7528-925f-4df4-b89b-d204ab024294"
FILES = {f"{k}.csv": f"https://datarepository.movebank.org/server/api/core/bitstreams/{v}/content" for k, v in MOVEBANK.items()}
FILES |= {f"{k}.parquet": f"https://obis-open-data.s3.amazonaws.com/occurrence/{k}.parquet" for k in (RAATD, LUSCHI)}
FILES["tern.xlsx"] = "https://zenodo.org/api/records/4987461/files/Arctic_Tern_locations.xlsx/content"
GAP = 3.5


def download(f):
    p = os.path.join(RAW, f)
    if not os.path.exists(p):
        urllib.request.urlretrieve(FILES[f], p + ".part"); os.rename(p + ".part", p)


# ---- cleaning ----------------------------------------------------------------------------------------------------------------
def hv(a,b,c,e):
    a,b,c,e=(np.radians(np.asarray(v,float)) for v in (a,b,c,e)); return 12742*np.arcsin(np.sqrt(np.clip(np.sin((c-a)/2)**2+np.cos(a)*np.cos(c)*np.sin((e-b)/2)**2,0,1)))
def clean(x,vmax,step,smooth,gap=20,flag=False):
    """x: t(utc),lat,lon of one animal -> list of (day0, step, lat[], lon[]) pieces on a regular grid"""
    x=x.dropna(subset=['t','lat','lon']).drop_duplicates('t').sort_values('t')
    t=(x.t-pd.Timestamp('1970-01-01',tz='UTC')).dt.total_seconds().to_numpy()/86400
    la=x.lat.to_numpy(float); lo=x.lon.to_numpy(float)
    ok=(np.abs(la)<=90)&(np.abs(lo)<=360)&~((la==0)&(lo==0)); t,la,lo=t[ok],la[ok],lo[ok]
    if len(t)<8: return []
    # daily medians on the sphere first: robust against single bad fixes
    b=np.floor(t/step).astype(int); lo=np.degrees(np.unwrap(np.radians(lo)))
    d=pd.DataFrame(dict(b=b,t=t,la=la,lo=lo)).groupby('b').median()
    t,la,lo=d.t.to_numpy(),d.la.to_numpy(),np.degrees(np.unwrap(np.radians(d.lo.to_numpy())))
    # speed filter against the last good fix
    for _ in range(3):
        if len(t)<6: return []
        v1=hv(la[1:],lo[1:],la[:-1],lo[:-1])/np.maximum(np.diff(t),.2)
        bad=np.zeros(len(t),bool); bad[1:-1]=(v1[:-1]>vmax)&(v1[1:]>vmax); bad[0]=v1[0]>vmax; bad[-1]=v1[-1]>vmax
        if not bad.any(): break
        t,la,lo=t[~bad],la[~bad],lo[~bad]
    out=[]; cut=np.where(np.diff(t)>gap)[0]+1
    for i in np.split(np.arange(len(t)),cut):
        if len(i)<6: continue
        T=np.arange(np.ceil(t[i[0]]/step)*step,t[i[-1]],step)
        if len(T)<6: continue
        A=np.interp(T,t[i],la[i]); O=np.interp(T,t[i],lo[i])
        if smooth>0:
            n=int(smooth*3)+1; k=np.exp(-.5*(np.arange(-n,n+1)/smooth)**2); w=np.convolve(np.ones(len(T)),k,'same')
            # pin the ends so the track keeps its length
            A=np.convolve(A,k,'same')/w; O=np.convolve(O,k,'same')/w
        # steps without a real position nearby: bridged, drawn fainter
        near=np.abs(T[:,None]-t[i][None,:]).min(1); out.append((T[0],step,A,O,near>GAP))
    return out
def doy(t0):
    d=pd.Timestamp('1970-01-01')+pd.Timedelta(days=float(t0)); return (d-pd.Timestamp(d.year,1,1)).total_seconds()/86400
def bestyear(p):
    """at most one year per animal: the 365 days with the longest way"""
    t0,s,A,O,G=p; n=int(365/s)
    if len(A)<=n: return p
    v=np.r_[0,np.cumsum(hv(A[1:],O[1:],A[:-1],O[:-1]))]; g=v[n:]-v[:-n]; i=int(np.argmax(g)); return (t0+i*s,s,A[i:i+n+1],O[i:i+n+1],G[i:i+n+1])


# ---- reading ------------------------------------------------------------------------------------------------------------------
def mb(*fs,sp=None):
    A=[]
    for f in fs:
        h=pd.read_csv(os.path.join(RAW,f+'.csv'),nrows=0).columns
        c={'timestamp':'t','location-long':'lon','location-lat':'lat','individual-local-identifier':'id','individual-taxon-canonical-name':'sp','visible':'v'}
        d=pd.read_csv(os.path.join(RAW,f+'.csv'),usecols=[x for x in c if x in h],low_memory=False).rename(columns=c)
        if 'v' in d: d=d[d.v.astype(str).str.lower()!='false']
        if sp: d=d[d.sp.str.contains(sp,na=False)]
        # one point an hour is plenty
        d['t']=pd.to_datetime(d.t,utc=True,errors='coerce',format='ISO8601'); d=d.dropna(subset=['t','lat','lon']); d['id']=d.id.astype(str); A.append(d.groupby(['id',d.t.dt.floor('3h')]).first().rename_axis(['id','h']).reset_index()[['id','t','lat','lon']])
    return pd.concat(A)
def kml(p):
    A=[]
    for f in glob.glob(os.path.join(RAW,'usgs',p,'*.kml')):
        s=open(f,errors='ignore').read()
        for t,x,y in re.findall(r'<TimeStamp><when>([^<]+)</when>.*?<Point>\s*<coordinates>\s*([-\d.]+),([-\d.]+)',s,re.S): A.append((os.path.basename(f)[:-4],t,float(y),float(x)))
    d=pd.DataFrame(A,columns=['id','t','lat','lon']); d['t']=pd.to_datetime(d.t,utc=True,errors='coerce',format='ISO8601'); return d
def tern():
    A=[]
    for k,d in pd.read_excel(os.path.join(RAW,'tern.xlsx'),sheet_name=None,header=None).items():
        d=d.iloc[1:,[7,9,10]]; d.columns=['t','lat','lon']; d=d[[not hasattr(x,'year') for x in d.lat]]; d=d[[not hasattr(x,'year') for x in d.lon]]
        d['t']=pd.to_datetime(d.t,utc=True,errors='coerce'); d['lat']=pd.to_numeric(d.lat,errors='coerce'); d['lon']=pd.to_numeric(d.lon,errors='coerce'); d=d.dropna()
        # a bird with two journeys counts once per journey
        a=(d.t-d.t.min()).dt.days//365; d['id']=k+' year '+(a+1).astype(str); A.append(d)
    return pd.concat(A)
def ob(name,sp,id):
    q=f"""select {id} id, source.eventDate t, interpreted.decimalLatitude lat, interpreted.decimalLongitude lon from '{RAW}/{name}.parquet'
        where source.basisOfRecord ilike 'machine%' and interpreted.species='{sp}'"""
    d=duckdb.connect().execute(q).df(); d['t']=pd.to_datetime(d.t,utc=True,errors='coerce',format='ISO8601'); return d
raatd=lambda sp:ob(RAATD,sp,"regexp_extract(coalesce(source.eventRemarks,''),'individual_id= ?([^|]*)',1)")


#   id: (loader, km a day at most, days per step, smoothing, shortest reach km, how many, shortest days, longest gap)
K=dict(
 tern=(tern,1800,1,2.2,9000,12,150,45),
 stork=(lambda:mb('aae5d565_argos','aae5d565_gps'),1000,1,.6,2500,34,90,25),
 godwit=(lambda:kml('godwit'),2200,.5,.6,4000,26,40,25),
 sandpiper=(lambda:kml('sandpiper'),2200,.5,.6,3500,24,30,25),
 osprey=(lambda:mb('9524d3fd_main'),900,1,.6,3000,30,60,35),
 cuckoo=(lambda:mb('3d43c5d0_argos','3d43c5d0_gps'),1500,1,.6,3000,20,50,35),
 vulture=(lambda:mb('21e96dfb_main',sp='Cathartes'),700,1,.6,2500,24,120,20),
 crane=(lambda:mb('fd78ade4_main','386d7ca8_main','88c61e4c_main',sp='virgo'),1200,1,.5,1800,22,60,25),
 curlew=(lambda:mb('a09b1cb2_argos','a09b1cb2_gps'),2000,.5,.6,3000,16,30,25),
 petrel=(lambda:mb('68886fec_main'),1500,1,2,5000,10,200,30),
 albatross=(lambda:raatd('Diomedea exulans'),1200,1,.6,5500,14,150,30),
 humpback=(lambda:pd.concat([raatd('Megaptera novaeangliae'),mb('7fb8ee56_main')]),250,1,1.2,2300,36,40,30),
 elephant=(lambda:raatd('Mirounga leonina'),200,1,1,2300,22,150,30),
 leatherback=(lambda:ob(LUSCHI,'Dermochelys coriacea','source.organismID'),150,1,1,1500,9,60,30),
 loggerhead=(lambda:mb('0a818ffd_main'),150,1,1.2,700,12,60,30),
 gnu=(lambda:mb('5b6706c8_gps'),60,1,.8,32,20,200,15),
 caribou=(lambda:mb('789a0aa7_gps'),60,1,.8,60,26,200,15),
 deer=(lambda:mb('0e3a4577_main'),60,1,.8,90,26,200,15))


def run(k):
    ld,vm,st,sm,far,mx,mind,gap=K[k]; d=ld(); L=[]
    for i,x in d.groupby('id'):
        P=[bestyear(p) for p in clean(x[['t','lat','lon']],vm,st,sm,gap)]; P=[p for p in P if len(p[2])*st>=mind]
        if not P: continue
        reach=lambda p:hv(p[2][0],p[3][0],p[2],p[3]).max(); p=max(P,key=reach); L.append((reach(p),i,p))
    n=d.id.nunique(); L=sorted([l for l in L if l[0]>far],key=lambda l:-l[0]); km=[hv(l[2][2][1:],l[2][3][1:],l[2][2][:-1],l[2][3][:-1]).sum() for l in L[:mx]]
    m=f"{k}: {n} animals, {len(L)} ok; reach {[round(l[0]) for l in L[:3]]} median {np.median([l[0] for l in L]) if L else 0:.0f}; days {np.median([len(l[2][2])*st for l in L[:mx]]) if L else 0:.0f}; way {max(km,default=0):.0f}; {L[0][2][2][0] if L else 0:.0f},{L[0][2][3][0] if L else 0:.0f}"
    return k,m,[(i,doy(p[0]),p[1],p[2],p[3],p[4]) for f,i,p in L[:mx]]


def pack(T):
    K={}
    for k,L in T.items():
        K[k]=[]
        for i,s,st,A,O,G in L:   # numbers: hundredths of a degree, each the difference to the one before
            O=O-360*np.round(np.mean(O)/360); x=np.round(O*100).astype(int); y=np.round(A*100).astype(int)
            g=np.flatnonzero(np.diff(np.r_[0,G.astype(int),0])).tolist(); K[k].append([round(float(s),1),st,g]+np.c_[np.diff(x,prepend=0),np.diff(y,prepend=0)].ravel().tolist())
    return json.dumps({"kinds":K},separators=(',',':'))


if __name__ == "__main__":
    os.makedirs(RAW, exist_ok=True)
    with ThreadPoolExecutor(4) as ex: list(ex.map(download, FILES))
    T = {}
    with ProcessPoolExecutor(3) as ex:
        for k, message, tracks in ex.map(run, K): print(message, flush=True); T[k] = tracks
    s = pack(T)
    with open(OUT, "w") as f: f.write(s)
    print(len(s) // 1000, "kB,", len(gzip.compress(s.encode())) // 1000, "kB compressed;", {k: len(v) for k, v in T.items()})
