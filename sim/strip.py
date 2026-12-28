import sys; from play import *; from PIL import Image,ImageDraw
out=sys.argv[1]; rows=[]
for tag in sys.argv[2:]:
    n=tag.replace('cmp_','').split('_')[0]; im,v,_=render_strip(n,Pol(tag),seed=11,txt=n); rows.append(im)
Image.fromarray(np.concatenate(rows,0)).save(out,quality=85)
