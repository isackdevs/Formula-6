"""Derive a blank, compositable multiplayer grid from the user's ORIGINAL film.

Keep its 0–4.35s title and the Mercedes borders, red central markers,
vertical STARTING GRID lettering and camera cuts. Remove baked George Russell,
PLAYER 13, and NPC/position captions so live identities can be drawn over it.
Requires numpy and ffmpeg; the generated MP4 is committed as an app asset.
Usage: python scripts/make-multiplayer-grid.py [ffmpeg-path]
"""
import subprocess, sys
import numpy as np
ffmpeg=sys.argv[1] if len(sys.argv)>1 else 'ffmpeg'
source='src/assets/startinggrid.mp4'
target='src/assets/multiplayer-grid.mp4'
w,h,fps=1280,720,30
reader=subprocess.Popen([ffmpeg,'-loglevel','error','-i',source,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE)
writer=subprocess.Popen([ffmpeg,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(fps),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',target],stdin=subprocess.PIPE)
frames=0
try:
    while True:
        data=reader.stdout.read(w*h*3)
        if not data: break
        if len(data)!=w*h*3: raise RuntimeError('Truncated video frame')
        image=np.frombuffer(data,dtype=np.uint8).reshape(h,w,3).copy()
        if frames/fps>=4.35:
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
        writer.stdin.write(image.tobytes())
        frames+=1
finally:
    reader.stdout.close();writer.stdin.close()
if reader.wait() or writer.wait():raise RuntimeError('Grid video decode or encode failed')
print(f'Composited {frames} frames from {source} into {target}')
