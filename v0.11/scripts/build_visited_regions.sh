#!/bin/sh
# v0.11.2: regions you can mark as visited on "Your map": US states, Chinese provinces (+ Hong Kong, Macau),
# the four UK nations. Natural Earth 10m admin-1 (public domain). Needs: npm i -g mapshaper
set -e
cd "$(dirname "$0")/.."
T=$(mktemp -d)
curl -sSL -o $T/a1.geojson https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson
mapshaper $T/a1.geojson -filter "['USA','CHN','HKG','MAC'].indexOf(adm0_a3)>=0 && name!='Paracel Islands'" \
  -each "rid = adm0_a3=='USA' ? 'USA-'+postal : adm0_a3=='HKG' ? 'CHN-HK' : adm0_a3=='MAC' ? 'CHN-MO' : 'CHN-'+(iso_3166_2||'').replace('CN-',''), cid = adm0_a3=='USA'?'USA':'CHN', rn = adm0_a3=='HKG'?'Hong Kong':adm0_a3=='MAC'?'Macau':name=='Inner Mongol'?'Inner Mongolia':name=='Xizang'?'Tibet':name" \
  -dissolve rid copy-fields=cid,rn -o $T/us_cn.json format=geojson
mapshaper $T/a1.geojson -filter "adm0_a3=='GBR'" \
  -each "rid = 'GBR-'+({England:'ENG',Scotland:'SCT',Wales:'WLS','Northern Ireland':'NIR'})[geonunit], cid='GBR', rn=geonunit" \
  -dissolve rid copy-fields=cid,rn -o $T/gb.json format=geojson
mapshaper -i $T/us_cn.json $T/gb.json combine-files -merge-layers force -simplify 6% weighted keep-shapes \
  -o format=topojson quantization=1e5 data/regions-visited.topo.json
