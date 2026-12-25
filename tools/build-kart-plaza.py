"""Draw the original 15 by 12 tile kart plaza and its repeating lawn."""
from PIL import Image, ImageDraw, ImageFont
import random
from pathlib import Path

root = Path(__file__).resolve().parents[1] / 'assets/world/maps'
random.seed(17)
im = Image.new('RGB',(240,192),'#8fde52')
g = ImageDraw.Draw(im)
def box(x,y,w,h,c):
    g.rectangle((x,y,x+w-1,y+h-1),fill='#'+c)
def oval(x,y,w,h,c):
    g.ellipse((x-w,y-h,x+w,y+h),fill='#'+c)
def poly(coords,c):
    g.polygon(coords,fill='#'+c)
ink='42263f'
white='fff9d5'
for i in range(940):
    box(random.randrange(240),random.randrange(192),3,2,random.choice(['6ccc4e','c4ef61','9fea59']))
im.crop((0,0,32,32)).save(root/'MushroomKingdom-border.png')
# Promenade with brick edges and checkerboard marble.
for x,y,w,h in [(92,68,56,130),(25,97,190,65)]:
    box(x,y,w,h,'b8673e')
    box(x+2,y+2,w-4,h-5,'ffb34a')
    box(x+4,y+4,w-8,h-9,white)
for y in range(104,158,9):
    for x in range(30,208,10):
        box(x,y,9,8,['ffdc8d','ffeaac'][(x//10+y//9)%2])
for y in range(84,192,9):
    box(102,y,36,8,'ee5350')
    box(104,y,32,8,'f86b4d')
    box(106,y,2,8,'ffcf52')
    box(132,y,2,8,'ffcf52')
def bush(x,y):
    oval(x,y+7,11,5,'469d43')
    for dx,dy,r,c in [(0,0,11,'1a633c'),(0,-2,10,'24984c'),(-1,-4,8,'49be41'),(-3,-6,5,'8add35')]:
        oval(x+dx,y+dy,r,r,c)
    box(x-6,y-9,4,2,'d4f34b')
    box(x+3,y-4,2,3,'b7ea41')
for y in (14,31,48,66,83,100,117,134,151,168,185):
    for x in (7,22,218,233): bush(x,y)
for x in range(39,206,17):
    bush(x,15)
    if x<94 or x>146:bush(x,183)
for x,y in [(40,63),(201,63),(55,59),(184,59),(43,163),(197,163),(86,170),(154,170)]:
    for dx in [-4,4]:
        oval(x+dx,y,3,3,'348646')
        oval(x+dx,y-3,3,3,'ff4774' if dx>0 else white)
        box(x+dx-1,y-4,3,3,'ffd52c')
# Terraced stone castle.
def wall(x,y,w,h):
    box(x,y,w,h,ink)
    box(x+1,y+1,w-2,h-2,'aa8eaa')
    for row,yy in enumerate(range(y+2,y+h-4,5)):
        for xx in range(x+2+row%2*4,x+w-6,8):
            box(xx,yy,7,4,white if xx<x+w-11 else 'e7c4ba')
def tower(x,y,h):
    wall(x-10,y,21,h)
    for r,c in [(5,ink),(4,'ef503f'),(3,'ff7652')]:
        poly([(x-9-r,y+2),(x,y-18-r),(x+9+r,y+2)],c)
    box(x-13,y+1,27,3,ink)
    box(x-12,y+1,25,1,'ffc43e')
    box(x,y-32,1,12,ink)
    poly([(x+1,y-32),(x+12,y-29),(x+1,y-26)],'f82c49')
    oval(x,y+12,4,6,ink)
    box(x-2,y+10,5,6,'3780bd')
    box(x-2,y+10,2,3,'84ecff')
oval(120,86,66,10,'509d4a')
wall(62,47,116,40)
for x in range(65,175,12):wall(x,42,8,9)
for x in (67,173):tower(x,44,44)
for x in (88,152):tower(x,38,49)
tower(120,32,45)
wall(98,55,45,36)
for r,c in [(20,ink),(18,'ce254c'),(15,'ff5941')]:
    poly([(120-r-5,56),(120,56-r),(120+r+5,56)],c)
for r,c in [(9,ink),(8,'ffb028'),(6,'fff09a')]:oval(120,51,r,r,c)
poly([(120,44),(122,49),(127,49),(123,52),(125,57),(120,54),(115,57),(117,52),(113,49),(118,49)],'ef8124')
for w,c in [(15,ink),(13,'b66648'),(11,'723851')]:
    oval(120,78,w,w,c)
    box(120-w,78,w*2+1,12,c)
box(119,70,2,20,ink)
for x in (115,123):box(x,81,3,3,'ffcc40')
for y in range(90,104,4):
    box(101,y,38,4,'96556a')
    box(101,y,38,2,white)
def check(x,y,n):
    for i in range(n):
        for j in range(2):box(x+i*3,y+j*3,3,3,ink if (i+j)%2 else white)
def cup(x,y):
    for dx in (-6,6):
        oval(x+dx,y,3,4,ink)
        oval(x+dx,y,2,3,'ffae22')
    box(x-2,y,5,10,ink)
    box(x-1,y,3,9,'ffbb32')
    box(x-6,y+8,13,4,ink)
    box(x-5,y+8,11,2,'ffdb45')
    oval(x,y,6,6,ink)
    oval(x,y,5,5,'ffb721')
    box(x-6,y-5,13,4,ink)
    box(x-5,y-4,11,3,'ffe35c')
    box(x-3,y-3,2,6,white)
cup(120,95)
# Twin mushroom canopies above the check-in desks.
def desk(x,red,light,shade):
    oval(x,111,26,5,'b26b43')
    box(x-19,84,39,26,ink)
    box(x-16,84,33,24,'763342')
    for dx in (-18,16):box(x+dx,85,3,22,'ffba51')
    for dx,dy,r,c in [(0,0,26,ink),(0,0,24,shade),(0,-3,23,red),(-3,-6,17,light)]:
        oval(x+dx,81+dy,r,r*2//3,c)
    for dx in (-17,0,17):oval(x+dx,77 if dx else 72,5,6,white)
    box(x-25,85,51,12,ink)
    check(x-24,86,16)
    box(x-24,93,49,17,red)
    box(x-24,108,49,3,ink)
    box(x-22,94,45,13,shade)
    box(x-21,95,43,11,ink)
for x,colors in [(72,('e53a36','ff7563','a12244')),(168,('2479ce','44c8ff','32318c'))]:
    desk(x,*colors)
letters={'C':'111100100100111','U':'101101101101111','P':'111101111100100','T':'111010010010010','R':'110101110101101','I':'111010010010111','A':'010101111101101','L':'100100100100111'}
for x,label in [(72,'CUP'),(168,'TRIAL')]:
    for j,ch in enumerate(label):
        for i,bit in enumerate(letters[ch]):
            if bit=='1':box(x-len(label)*4+1+j*8+i%3*2,96+i//3*2,2,2,white)
for x in (38,202):
    box(x-1,83,3,29,ink)
    oval(x,82,3,3,'ffcd23')
    check(x-6,85,5)
for x in (120,):
    box(x-17,166,35,26,ink)
    box(x-16,167,33,25,'108348')
    box(x-11,168,20,24,'48d429')
    box(x-9,168,4,24,'b6fd56')
    box(x-21,161,43,13,ink)
    box(x-20,162,41,10,'16ae43')
    box(x-15,162,24,10,'64e636')
    box(x-12,162,4,10,'c3ff62')
    poly([(x-5,164),(x+5,164),(x,170)],ink)
im.save(root/'MushroomKingdom.png')
