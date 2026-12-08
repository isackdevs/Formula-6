"""Derive a blank, compositable multiplayer grid from the user's ORIGINAL film.

Keep its 0–4.35s title and the Mercedes borders, red central markers,
vertical STARTING GRID lettering and camera cuts. Remove baked George Russell,
PLAYER 13, and NPC/position captions so live identities can be drawn over it.
Requires numpy, Pillow and ffmpeg; the generated assets are committed.
Usage: python scripts/make-multiplayer-grid.py [ffmpeg-path]
"""
import subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ffmpeg=sys.argv[1] if len(sys.argv)>1 else 'ffmpeg'
source='src/assets/startinggrid.mp4'
target='src/assets/multiplayer-grid.mp4'
w,h,fps=1280,720,30
reader=subprocess.Popen([ffmpeg,'-loglevel','error','-i',source,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
writer=subprocess.Popen([ffmpeg,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(fps),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',target],stdin=subprocess.PIPE)
frames=0
portrait=None
try:
    while True:
        data=reader.stdout.read(w*h*3)
        if not data: break
        if len(data)!=w*h*3: raise RuntimeError('Truncated video frame')
        image=np.frombuffer(data,dtype=np.uint8).reshape(h,w,3).copy()
        if frames==150: portrait=image.copy()  # The actor supplied in the original film.
        if frames/fps>=4.35:
            # The white vertical lines slide horizontally during the film.
            # Identify each by its persistent bright column, then restore it
            # after removing the baked text/portrait. Earlier edits wiped the
            # bottom of these lines and made them look abruptly cut off.
            lines=[]
            for lo,hi in ((50,200),(1140,1210)):
                whiteness=np.min(image[180:700,lo:hi],axis=2).mean(axis=0)
                x=lo+int(np.argmax(whiteness))
                if whiteness[x-lo]>140:
                    lines.append((x,image[140:720,x-2:x+3].copy()))
            # Clean uniform midnight backdrop in the supplied film. Leave its
            # outer Mercedes branding and the top red markers untouched.
            zone=image[140:720,100:1190]
            center=image[140:720,550:800]
            r=center[:,:,0].astype(np.uint16)
            g=center[:,:,1].astype(np.uint16)
            b=center[:,:,2].astype(np.uint16)
            red=(r>32)&(r>g*1.6)&(r>b*1.6)
            gold=(r>55)&(g>40)&(g>r*.42)&(b<r*.72)
            keep=center.copy()
            zone[:]=[12,15,22]
            # Rebuild only the supplied central F6 red / yellow graphics.
            np.copyto(image[140:720,550:800],keep,where=(red|gold)[:,:,None])
            for x,strip in lines: image[140:720,x-2:x+3]=strip
        writer.stdin.write(image.tobytes())
        frames+=1
finally:
    reader.stdout.close();writer.stdin.close()
if reader.wait() or writer.wait():raise RuntimeError('Grid video decode or encode failed')
# Reuse the ACTUAL driver portrait from the supplied film for the player shot.
# Its photograph had been erased along with the baked PLAYER/13TH text; it is
# part of the user's requested presentation, not a placeholder helmet.
if portrait is None: raise RuntimeError('The original driver frame is missing')
box=(110,130,530,563)
cut=Image.fromarray(portrait[box[1]:box[3],box[0]:box[2]],'RGB').convert('RGBA')
alpha=Image.new('L',cut.size,0)
draw=ImageDraw.Draw(alpha)
outline=[(255,137),(346,135),(390,149),(433,190),(435,330),
         (408,396),(416,440),(420,473),(482,488),(522,524),
         (525,563),(115,563),(118,525),(160,477),(237,431),
         (259,392),(249,338),(250,228)]
draw.polygon([(x-box[0],y-box[1]) for x,y in outline],fill=255)
cut.putalpha(alpha.filter(ImageFilter.GaussianBlur(2)))
cut.save('src/assets/grid-driver-portrait.png',optimize=True)
print(f'Composited {frames} frames from {source} into {target}; preserved the original portrait and both border lines')

# Two real drivers with NPCs off use the original title and its final 1st/2nd
# shot in one continuous file. This removes a long H.264 seek on mobile and
# ensures the decoded picture and caption cannot show different film shots.
subprocess.run([ffmpeg,'-loglevel','error','-y','-i',target,
    '-filter_complex',
    '[0:v]trim=start=0:end=4.35,setpts=PTS-STARTPTS[a];'
    '[0:v]trim=start=33.1:end=37.85,setpts=PTS-STARTPTS[b];'
    '[a][b]concat=n=2:v=1:a=0[v]',
    '-map','[v]','-an','-c:v','libx264','-preset','veryfast',
    '-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',
    'src/assets/multiplayer-grid-duel.mp4'],check=True)
subprocess.run([ffmpeg,'-loglevel','error','-y','-ss','7',
    '-i','src/assets/multiplayer-grid-duel.mp4','-frames:v','1',
    'src/assets/grid-fallback.png'],check=True)
