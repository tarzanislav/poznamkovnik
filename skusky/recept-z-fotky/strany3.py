# SPDX-License-Identifier: MPL-2.0
# Tretia sada: vyrobená a zmeraná až po poslednej zmene opráv. Iné recepty, písma a náhodné podmienky.
import strany2
from strany2 import sk, cs, najdi
S=[]
def r(z,j,k,porcie,pismo,pt,sadzba,*zv):
    x=z[k]; S.append(((f'{j}{sum(1 for a,_ in S if a[1]==j)+1:02d}',j,x['nazov'],porcie,x['suroviny'],x['kroky'],pismo,pt,sadzba,*zv),{}))
r(sk,'sk',najdi(sk,'kapustnica'),'6 porcií','FreeSerif',10.5,'jeden','ODRAZKY')
r(sk,'sk',najdi(sk,'segedin'),'4 porcie','Cardo',10,'dva','TUCNE')
r(sk,'sk',najdi(sk,'rizoto'),'4 porcie','Poppins',8.5,'jeden')
r(sk,'sk',najdi(sk,'babovka'),'','Bitstream Charter',10,'jeden','STARA')
r(sk,'sk',najdi(sk,'leco'),'4 porcie','Latin Modern Sans',10.5,'dva','ODRAZKY')
r(cs,'cs',najdi(cs,'bramborova') if any('bramborova' in k for k in cs) else najdi(cs,'kuraci-vyvar'),'4 porce','Inter',9,'jeden','ODRAZKY')
r(cs,'cs',najdi(cs,'pernik'),'','TeX Gyre Bonum',9,'dva')
r(cs,'cs',najdi(cs,'gulasova'),'6 porcí','Fira Sans Light',10,'jeden')
r(cs,'cs',najdi(cs,'halusky'),'4 porce','Comic Relief',10,'jeden','TUCNE')
r(cs,'cs',najdi(cs,'livance') if any('livance' in k for k in cs) else najdi(cs,'palacinky'),'4 porce','Liberation Serif',11,'dva')
