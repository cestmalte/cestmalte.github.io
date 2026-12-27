#!/bin/sh
# v0.11.2: regions you can mark as visited on "Your map": US states, Chinese provinces (+ Hong Kong, Macau),
# the four UK nations; v0.14.13 adds Poland (voivodeships, on Your map only: no figures for the other maps); v0.11.3 adds Germany (Länder), France (regions incl. overseas) and India (states, UTs). Natural Earth 10m admin-1 (public domain). Needs: npm i -g mapshaper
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
mapshaper $T/a1.geojson -filter "adm0_a3=='DEU' || adm0_a3=='IND'" \
  -each "rid = iso_3166_2.replace('DE-','DEU-').replace('IN-','IND-'), cid = adm0_a3, rn = ({Bayern:'Bavaria',Niedersachsen:'Lower Saxony','Nordrhein-Westfalen':'North Rhine-Westphalia','Rheinland-Pfalz':'Rhineland-Palatinate',Sachsen:'Saxony','Sachsen-Anhalt':'Saxony-Anhalt','Thüringen':'Thuringia',Hessen:'Hesse','Mecklenburg-Vorpommern':'Mecklenburg-Western Pomerania','Andaman and Nicobar':'Andaman and Nicobar Islands'})[name] || name" \
  -o $T/de_in.json format=geojson
mapshaper $T/a1.geojson -filter "adm0_a3=='FRA'" \
  -each "rid = 'FRA-' + (region_cod || iso_3166_2).replace('FR-','').trim(), cid = 'FRA', rn = ({'Guyane française':'French Guiana',Bretagne:'Brittany',Normandie:'Normandy',Corse:'Corsica','Réunion':'Réunion',\"Provence-Alpes-Côte-d'Azur\":\"Provence-Alpes-Côte d'Azur\"})[region] || region" \
  -dissolve rid copy-fields=cid,rn -o $T/fr.json format=geojson
mapshaper $T/a1.geojson -filter "adm0_a3=='POL'" \
  -each "rid = iso_3166_2.replace('PL-','POL-'), cid = 'POL', rn = name_en.replace(/ Voivodeship$/,'')" \
  -dissolve rid copy-fields=cid,rn -o $T/pl.json format=geojson
mapshaper -i $T/us_cn.json $T/gb.json $T/de_in.json $T/fr.json $T/pl.json combine-files -merge-layers force -simplify 6% weighted keep-shapes \
  -o format=topojson quantization=1e5 data/regions-visited.topo.json
