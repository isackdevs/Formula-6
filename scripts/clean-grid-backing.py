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
        for top,bottom in ((0,203),(538,h)):
            box=frame[top:bottom,585:716]
            # The film's backdrop varies by frame. Sample its nearest clean
            # pixels on both sides, while retaining every bright red/text pixel.
            left=frame[top:bottom,568:581].astype(np.uint16).mean(axis=1)
            right=frame[top:bottom,722:735].astype(np.uint16).mean(axis=1)
            backdrop=((left+right)/2).astype(np.uint8)
            # A title sometimes crosses the sample strips: fall back to a
            # clear margin pixel instead of copying bright lettering into black.
            clear_margin=frame[top:bottom,160]
            contaminated=(np.max(left,axis=1)>30)|(np.max(right,axis=1)>30)
            backdrop[contaminated]=clear_margin[contaminated]
            mask=np.max(box,axis=2)<28
            np.copyto(box,np.broadcast_to(backdrop[:,None,:],box.shape),where=mask[:,:,None])
        writer.stdin.write(frame.tobytes());frames+=1
finally:
    reader.stdout.close();writer.stdin.close()
if reader.wait() or writer.wait(): raise RuntimeError('ffmpeg decode/encode failed')
print(f'Cleaned {frames} grid frames')
