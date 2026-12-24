# SPDX-License-Identifier: MPL-2.0
# Druhá sada: strany, podľa ktorých sa opravy NEladili. Texty receptov zo zbierky aplikácie, iné písma a sadzby, náhodné podmienky.
import json
K=str(__import__('pathlib').Path(__file__).resolve().parents[2] / 'obsah/recepty') + '/'
sk,cs=json.load(open(K+'sk.json')),json.load(open(K+'cs.json'))
S=[]
def r(z,j,kluc,porcie,pismo,pt,sadzba,*zv): 
    x=z[kluc]; S.append(((f'{j}{sum(1 for a,_ in S if a[1]==j)+1:02d}',j,x['nazov'],porcie,x['suroviny'],x['kroky'],pismo,pt,sadzba,*zv),{}))
def najdi(z,cast): return next(k for k in z if cast in k)
r(sk,'sk',najdi(sk,'gulasova'),'6 porcií','TeX Gyre Heros',9.5,'jeden','ODRAZKY')
r(sk,'sk',najdi(sk,'palacinky'),'4 porcie','Bitter',10,'dva')
r(sk,'sk',najdi(sk,'pernik'),'','DM Sans',9.5,'jeden','TUCNE')
r(sk,'sk',najdi(sk,'svieckova'),'6 porcií','Utopia',9,'jeden')
r(sk,'sk',najdi(sk,'halusky') ,'4 porcie','TeX Gyre Adventor',9.5,'dva','ODRAZKY')
r(cs,'cs',najdi(cs,'babovka'),'','Source Sans 3',10.5,'jeden','STARA')
r(cs,'cs',najdi(cs,'sosovicova'),'4 porce','DejaVu Serif Condensed',9,'dva')
r(cs,'cs',najdi(cs,'zemiakove') if any('zemiakove' in k for k in cs) else najdi(cs,'placky'),'4 porce','Crimson Text',12,'jeden','TUCNE')
r(cs,'cs',najdi(cs,'hovadzi-gulas'),'4 porce','Latin Modern Roman',11,'jeden')
r(cs,'cs',najdi(cs,'zemle'),'','Liberation Sans',10,'dva')
