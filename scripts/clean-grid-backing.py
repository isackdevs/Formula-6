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
        for top,bottom in ((0,260),(500,h)):
            box=frame[top:bottom,560:780]
            # Sample immediately LEFT of the plate. The previous right-hand
            # sample crossed the 2TH label near frame 960 and copied its white
            # pixels into a wide horizontal gray bar beneath the 1TH/2TH row.
            left=frame[top:bottom,548:558].astype(np.uint16).mean(axis=1)
            right=frame[top:bottom,780:786].astype(np.uint16).mean(axis=1)
            far=frame[top:bottom,1080:1095].astype(np.uint16).mean(axis=1)
            backdrop=np.where((left.max(axis=1)>45)[:,None],
                              np.where((right.max(axis=1)>45)[:,None],far,right),
                              left).astype(np.uint8)
            # Cover the short horizontal shadows at y~235 and y~530 too,
            # and the vertical fringe through x~767. Keep red bars, their light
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
