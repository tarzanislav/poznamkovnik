# SPDX-License-Identifier: MPL-2.0
# Štvrtá sada: pravidlo stanovené vopred. Vyrobí sa po poslednej zmene opráv, zmeria sa raz a rozhodne, či sa čítanie zapne.
from strany2 import sk, cs, najdi
S=[]
pouzite=set()
def r(z,j,k,porcie,pismo,pt,sadzba,*zv):
    x=z[k]; pouzite.add(k); S.append(((f'{j}{sum(1 for a,_ in S if a[1]==j)+1:02d}',j,x['nazov'],porcie,x['suroviny'],x['kroky'],pismo,pt,sadzba,*zv),{}))
K=[k for k in sk if k in cs]
# Každý ôsmy recept zbierky, ktorý v predošlých sadách nebol; písma a sadzby v pevnom poradí.
import strany2, strany3
bolo={a[2] for m in (strany2,strany3) for a,_ in m.S}
V=[k for k in K if sk[k]['nazov'] not in bolo and cs[k]['nazov'] not in bolo and sum(map(len,sk[k]['kroky']))<750 and len(sk[k]['suroviny'])<14][3::7][:12]
P=[('Liberation Serif',10.5,'jeden','ODRAZKY'),('Open Sans',9,'dva'),('Caladea',10.5,'jeden','TUCNE'),('TeX Gyre Pagella',9.5,'dva','ODRAZKY'),('Roboto',9.5,'jeden'),('Lora',9.5,'jeden','STARA'),
   ('Carlito',11,'jeden','ODRAZKY'),('Gelasio',9.5,'dva','TUCNE'),('Montserrat',8.5,'jeden'),('TeX Gyre Schola',9.5,'jeden','STARA'),('Liberation Sans Narrow',11,'dva','ODRAZKY'),('EB Garamond' if False else 'TeX Gyre Termes',11,'jeden')]
for i,(k,(p,pt,s,*zv)) in enumerate(zip(V,P)): r(sk if i%2==0 else cs,'sk' if i%2==0 else 'cs',k,'4 porcie' if i%2==0 else '4 porce',p,pt,s,*zv)
