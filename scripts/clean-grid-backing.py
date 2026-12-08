"""Replace opaque near-black boxes behind the red grid markers with the
adjacent midnight background. The original film stays in this directory.
Requires ffmpeg and numpy; run with input and output paths if needed.
"""
import subprocess, sys
import numpy as np
source = sys.argv[1] if len(sys.argv)>1 else 'scripts/startinggrid-source.mp4'
target = sys.argv[2] if len(sys.argv)>2 else 'src/assets/startinggrid.mp4'
ffmpeg = sys.argv[3] if len(sys.argv)>3 else 'ffmpeg'
w,h,fps=1280,720,30
size=w*h*3
reader=subprocess.Popen([ffmpeg,'-loglevel','error','-i',source,'-f','rawvideo','-pix_fmt','rgb24','-'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
writer=subprocess.Popen([ffmpeg,'-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{w}x{h}','-r',str(fps),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','23','-pix_fmt','yuv420p','-movflags','+faststart',target],stdin=subprocess.PIPE,stderr=subprocess.DEVNULL)
frames=0
try:
    while True:
        buffer=reader.stdout.read(size)
        if not buffer: break
        if len(buffer)!=size: raise RuntimeError('Incomplete decoded frame')
        frame=np.frombuffer(buffer,dtype=np.uint8).reshape(h,w,3).copy()
        # The original marker plates are wider than the red bars. Previous
        # cleanup sampled x722 from *inside* the dark plate and only covered
        # x585..716, leaving a visible black rectangle on both sides. Take
        # background samples safely outside the complete plate instead.
        for top,bottom in ((0,235),(535,h)):
            box=frame[top:bottom,560:755]
            # The left sample crosses the NPC label during the lower graphic;
            # the right strip is safely beyond both marker plates and labels.
            backdrop=frame[top:bottom,775:805].astype(np.uint16).mean(axis=1).astype(np.uint8)
            # Only dark plate pixels are replaced. Keep red bars, their light
            # anti-aliasing, yellow lettering and any bright scene graphics.
            backing=np.max(box,axis=2)<165
            red=(box[:,:,0]>32)&(box[:,:,0]>box[:,:,1]*1.8)
            gold=(box[:,:,0]>65)&(box[:,:,1]>45)&(box[:,:,2]<box[:,:,0]*.65)
            mask=backing&~red&~gold
            np.copyto(box,np.broadcast_to(backdrop[:,None,:],box.shape),where=mask[:,:,None])
        writer.stdin.write(frame.tobytes());frames+=1
finally:
    reader.stdout.close();writer.stdin.close()
if reader.wait() or writer.wait(): raise RuntimeError('ffmpeg decode/encode failed')
print(f'Cleaned {frames} grid frames')
