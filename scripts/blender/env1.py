import re,os
s=open('bake1.py').read().split("EMS=")[0]
import sys; sys.argv=['x','64','96','E','F']; exec(s)
P=[(-4.2,1.9,2.6)]; cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.type='PANO'; cam.panorama_type='EQUIRECTANGULAR'; co.rotation_euler=(math.pi/2,0,0); co.location=V(*P[0])
sc.render.resolution_x=256; sc.render.resolution_y=128; c.use_denoising=True; sc.view_settings.view_transform='Raw'; sc.render.image_settings.file_format='OPEN_EXR'
for n,on in(('night','FN'),('day','FD')):
    for o in sc.objects:
        if o.type=='LIGHT': o.hide_render=o.name[0] not in on
    bg.inputs[1].default_value=.5 if n=='night' else 2.2; bg.inputs[0].default_value=(.05,.08,.18,1) if n=='night' else (.55,.72,1,1)
    sc.render.filepath=HERE+f'out/env_{n}.exr'; bpy.ops.render.render(write_still=True); i=bpy.data.images.load(HERE+f'out/env_{n}.exr'); w,h=i.size; a=np.empty(w*h*4,'f4'); i.pixels.foreach_get(a); a=np.minimum(a.reshape(h,w,4),60); a[...,3]=1; a.astype('f2').tofile(f'out/env_{n}.bin'); print(n,w,h,a[...,:3].mean((0,1)),a.max())
