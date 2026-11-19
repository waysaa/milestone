"""Tailored closed surfaces for each worker, using the approved illustrations as UV sources."""
from meshcraft import *

def portrait_material(key,ref,directory):
    path=directory/(key+'-fabric.jpg')
    if ref:
        image=bpy.data.images.load(str(ref),check_existing=False)
        image.scale(1152,768)
    else:image=bpy.data.images.load(str(path))
    if not ref:image.pack()
    mat=bpy.data.materials.new(key+' • painted linen, leather and complexion');mat.use_nodes=True
    bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=.92
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage');tex.image=image
    mat.node_tree.links.new(tex.outputs[0],bs.inputs['Base Color'])
    return mat

def pack_tailoring(root,mat,path):
    # Keep only textile/skin texels sampled by the completed UV islands in the asset.
    texture=next(node.image for node in mat.node_tree.nodes if node.type=='TEX_IMAGE')
    width,height=texture.size
    mask=np.zeros((height,width),dtype=bool)
    for obj in root.children_recursive:
        if obj.type!='MESH' or mat.name not in obj.data.materials:continue
        uv=obj.data.uv_layers.active
        for face in obj.data.polygons:
            coords=[uv.data[i].uv for i in face.loop_indices]
            x0=max(0,int(min(p.x for p in coords)*width)-4);x1=min(width,int(max(p.x for p in coords)*width)+5)
            y0=max(0,int(min(p.y for p in coords)*height)-4);y1=min(height,int(max(p.y for p in coords)*height)+5)
            mask[y0:y1,x0:x1]=True
    pixels=np.empty((height,width,4),dtype='f');texture.pixels.foreach_get(pixels.ravel())
    pixels[~mask]=(.39,.30,.23,1)
    texture.pixels.foreach_set(pixels.ravel());texture.filepath_raw=str(path);texture.file_format='JPEG';texture.save();texture.pack()

class Tailor:
    def __init__(self,root,mat,origin,height):
        self.root,self.mat,self.origin,self.height=root,mat,origin,height
        self.clear()
    def clear(self):self.verts=[];self.faces=[];self.uv=[]
    def point(self,x,y,depth):
        ox,oy=self.origin
        return ((x-ox)*self.height,depth,(oy-y)*self.height)
    def finish(self,name,pivot):
        mesh=bpy.data.meshes.new(name);mesh.from_pydata(self.verts,[],self.faces);mesh.update()
        uv=mesh.uv_layers.new(name='Tailored projection')
        for p in mesh.polygons:
            p.use_smooth=True
            for li,vi in zip(p.loop_indices,p.vertices):
                u,v=self.uv[vi];uv.data[li].uv=(u/768,1-v/512)
        mesh.materials.append(self.mat);obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj);p=self.point(*pivot);mesh.transform(Matrix.Translation(-Vector(p)))
        obj.location=p;obj.parent=self.root;self.clear()
    def seam(self,rows,n=48,back=None,pleat=0,face=None):
        # Each closed section has its own calibrated depth. Rear panels can use the
        # second drawing even where it has a completely different scale and pose.
        start=len(self.verts)
        for j,(x,y,width,depth,offset,ux,uy) in enumerate(rows):
            for i in range(n+1):
                a=TAU*i/n;side=math.sin(a);front=math.cos(a)
                f=1+pleat*math.cos(9*a)
                px=x+width*side*ux*f;py=y+width*side*uy*f
                d=offset-depth*front*f
                if face and front>0:
                    noseX,noseY=face
                    d-=.034*math.exp(-((px-noseX)/7)**2-((py-noseY)/10)**2)*front
                self.verts.append(self.point(px,py,d))
                # Sample a little inside hems to keep paper out of grazing views.
                tx=x+(px-x)*.925;ty=y+(py-y)*.925
                if back and front<-.05:
                    bx,by,bw=back[j];tx=bx+bw*side;ty=by
                self.uv.append((tx,ty))
        for j in range(len(rows)-1):
            for i in range(n):
                k=start+j*(n+1)+i
                self.faces.append((k,k+1,k+n+2,k+n+1))
        self.faces.extend([tuple(start+i for i in reversed(range(n))),tuple(start+(len(rows)-1)*(n+1)+i for i in range(n))])
    def panel(self,rows,**kw):
        self.seam([((l+r)/2,y,(r-l)/2,d,o,1,0) for y,l,r,d,o in rows],**kw)
    def sleeve(self,rows,**kw):
        sections=[]
        for i,(x,y,width,depth,offset) in enumerate(rows):
            a=rows[max(0,i-1)];b=rows[min(len(rows)-1,i+1)];dx=b[0]-a[0];dy=b[1]-a[1];m=math.hypot(dx,dy) or 1
            sections.append((x,y,width,depth,offset,dy/m,-dx/m))
        self.seam(sections,**kw)

def boot(w,s,root,key,x,y,depth,ground,angle):
    # Correct plate perspective at the soles, keeping both feet on the shared ground plane.
    xx,_,zz=s.point(x,y,depth)
    yaw=math.radians(angle)
    for off,length,width,level,thick,c in [(.054,.127,.063,.05,.047,'6b4b35'),(.104,.117,.069,.042,.040,'77533a'),(.085,.147,.071,.015,.013,'493c32')]:
        oval(w,(xx+math.sin(yaw)*off,depth-math.cos(yaw)*off,ground+level),(width,length,thick),c)
    loft(w,[(xx,depth,ground+.045,.069,.076),(xx,depth,ground+.10,.066,.068),(xx,depth,max(zz+.018,ground+.135),.049,.052)],'71513c',20)
    for h in (.084,.113):
        bend(w,[(xx-.038,depth-.043,ground+h+.012),(xx+.039,depth-.053,ground+h)],.006,'aa8560')
    leg=next(o for o in root.children if o.name.startswith(key))
    shoe=w.build('leather-'+key);shoe.parent=leg;shoe.location=-leg.location

def person(w,k,root,mat):
    origin=[(213,500),(221,500),(265,503)][k]
    s=Tailor(root,mat,origin,[1.68/494,1.78/491,1.71/495][k])
    if k==0:
        for side,rows in enumerate([
            [(102,405,21,.063,.07),(98,445,18,.059,.065),(85,462,21,.065,.04),(76,483,20,.068,-.006),(75,494,16,.081,-.011)],
            [(330,399,21,.065,.06),(344,430,21,.064,.032),(354,444,25,.070,0),(369,457,31,.076,-.004),(379,468,23,.065,-.008)]]):
            s.sleeve(rows[:3]);s.finish(('legL','legR')[side],(rows[0][0],rows[0][1],.04))
            boot(w,s,root,('legL','legR')[side],rows[2][0],rows[2][1],rows[2][4],0,(-15,25)[side])
        s.panel([(458,158,263,.16,.014),(449,103,310,.21,.015),(431,84,343,.235,.015),(399,77,359,.25,.009),(350,93,344,.238,0),(285,122,319,.208,0),(221,147,292,.165,0),(187,160,276,.137,0)],pleat=.026)
        s.panel([(216,151,277,.151,-.018),(193,151,285,.152,-.016),(167,150,291,.150,-.005),(133,144,298,.16,.006),(108,152,290,.142,0),(90,166,277,.125,0),(76,184,241,.082,0)])
        s.panel([(113,208,254,.061,-.025),(87,216,267,.074,-.023),(70,220,266,.073,-.016)])
        s.panel([(97,243,262,.046,-.025),(90,225,277,.079,-.024),(76,208,283,.10,-.014),(57,201,284,.111,-.002),(37,197,277,.104,.008),(23,205,267,.093,.012),(13,223,257,.066,.022)],face=(279,70),back=[(196,81,10),(194,76,13),(193,66,14),(195,54,15),(200,42,17),(209,32,10),(224,23,6)])
        s.sleeve([(223,22,13,.073,.052),(204,31,16,.079,.065),(188,46,13,.075,.067),(187,66,11,.063,.066),(192,82,7,.055,.068)])
        s.finish('body',(214,199,0))
        s.sleeve([(173,100,18,.081,.006),(162,99,21,.086,-.01),(136,105,26,.094,-.023),(110,115,25,.08,-.05),(102,137,17,.058,-.102),(97,161,14,.051,-.13),(92,178,16,.042,-.15),(91,193,13,.034,-.148)])
        s.sleeve([(274,111,18,.085,.006),(286,118,23,.087,-.01),(303,133,26,.094,-.025),(313,162,25,.081,-.052),(313,182,18,.064,-.09),(319,212,15,.05,-.137),(321,239,18,.042,-.159),(325,254,12,.033,-.15)])
        p1=s.point(51,178,-.159);p2=s.point(365,260,-.154)
        rod(w,p1,p2,.024,OAK[2],.028,n=16)
        rod(w,p2,s.point(418,280,-.151),.028,OAK[2],.028,n=14)
        centre=s.point(443,283,-.151)
        oval(w,centre,(.305,.124,.022),OAK[2]);oval(w,(centre[0]+.025,centre[1],centre[2]+.068),(.174,.115,.099),'c38949')
        for dx in (-.065,0,.067):
            rod(w,(centre[0]+dx-.015,centre[1]-.05,centre[2]+.151),(centre[0]+dx+.026,centre[1]+.04,centre[2]+.159),.011,'e4bd80',n=6)
        s.finish('work',(215,119,-.012));prop=w.build('peel-and-loaf',s.point(215,119,-.012));prop.parent=root
    elif k==1:
        for i,rows in enumerate([
            [(199,276,27,.093,.055),(196,315,28,.098,.074),(177,354,22,.085,.08),(161,375,18,.070,.065),(143,404,13,.050,.059),(133,431,15,.048,.044),(135,449,21,.071,.02),(149,461,16,.055,.004)],
            [(241,274,29,.104,-.034),(249,314,28,.10,-.059),(255,348,26,.091,-.077),(268,375,21,.081,-.09),(278,411,15,.059,-.13),(286,445,13,.052,-.145),(298,463,19,.067,-.161),(319,478,23,.078,-.171),(341,485,13,.061,-.164)]]):
            s.sleeve(rows[:6]);s.finish(('legL','legR')[i],(rows[0][0],rows[0][1],rows[0][4]))
            boot(w,s,root,('legL','legR')[i],rows[5][0],rows[5][1],rows[5][4],(.06,0)[i],(-8,16)[i])
        s.panel([(295,152,227,.13,.02),(275,156,268,.179,.01),(246,174,278,.16,0),(211,190,275,.133,0),(181,187,297,.155,.005),(148,182,329,.170,.012),(125,198,320,.154,.012),(105,228,299,.125,0),(92,258,288,.074,-.005)])
        s.panel([(127,257,284,.066,-.004),(101,265,302,.084,-.013),(87,273,309,.082,-.012)])
        s.panel([(102,303,322,.048,-.020),(93,288,326,.073,-.024),(80,276,331,.093,-.019),(67,270,330,.105,-.010),(50,261,335,.112,0),(34,263,329,.112,.013),(22,278,316,.090,.02),(17,290,309,.060,.022)],face=(329,81),back=[(586,161,7),(585,153,13),(582,146,17),(579,139,17),(576,129,19),(575,119,17),(576,114,12),(578,110,5)])
        s.finish('body',(226,211,0))
        s.sleeve([(200,140,19,.086,.007),(190,139,21,.089,0),(178,151,23,.09,-.014),(160,169,20,.082,-.054),(146,158,14,.061,-.10),(145,125,13,.052,-.128),(150,100,13,.047,-.14),(152,86,15,.035,-.152)])
        s.sleeve([(299,135,19,.088,.007),(310,136,22,.092,-.003),(328,156,23,.090,-.016),(346,191,23,.076,-.034),(353,211,15,.059,-.056),(373,244,13,.047,-.077),(383,270,12,.041,-.10),(390,292,13,.033,-.109),(389,308,7,.024,-.107)])
        s.panel([(123,166,201,.08,.04),(116,137,222,.145,.044),(99,121,246,.173,.04),(65,123,257,.183,.043),(38,131,258,.179,.042),(20,142,236,.144,.04),(8,161,207,.08,.04)],pleat=.016)
        s.finish('work',(201,136,0))
    else:
        for i,(x,y) in enumerate([(217,485),(307,473)]):
            s.sleeve([(x+5,y-38,11,.045,.025),(x,y-14,12,.050,0)])
            s.finish(('legL','legR')[i],(x,y-38,.025));boot(w,s,root,('legL','legR')[i],x,y-16,.01,0,(-8,14)[i])
        s.panel([(473,245,313,.15,.021),(463,200,341,.202,.019),(443,176,367,.223,.02),(419,168,383,.240,.013),(379,183,383,.23,.015),(322,201,368,.212,.01),(264,220,347,.193,.005),(216,238,334,.169,0),(185,255,320,.135,0)],pleat=.037,back=[(582,437,18),(592,424,31),(597,412,39),(591,395,45),(589,369,42),(592,339,37),(592,302,33),(594,277,27),(595,248,23)])
        s.panel([(196,248,321,.135,0),(179,251,323,.132,0),(154,247,324,.14,-.008),(125,242,334,.15,-.009),(102,248,328,.13,0),(90,263,309,.095,.008)])
        s.panel([(119,281,304,.048,-.013),(95,273,303,.070,-.005),(66,278,302,.071,0)])
        s.panel([(75,269,283,.048,-.015),(65,260,296,.082,-.019),(52,257,305,.098,-.016),(38,257,310,.107,-.005),(23,261,311,.109,.004),(12,269,306,.091,.014),(6,279,299,.052,.025)],face=(260,50),back=[(594,171,7),(595,161,13),(595,151,17),(597,143,18),(597,135,17),(597,126,13),(596,121,7)])
        s.sleeve([(291,12,9,.071,.048),(309,19,12,.081,.069),(321,38,15,.084,.083),(326,62,19,.075,.09),(325,80,15,.057,.095),(320,93,8,.034,.09)])
        s.finish('body',(284,188,0))
        s.sleeve([(247,108,17,.071,.005),(228,124,19,.075,-.011),(205,147,20,.074,-.040),(180,149,20,.066,-.071),(157,129,13,.051,-.101),(135,120,10,.038,-.123),(118,117,9,.031,-.133)])
        s.sleeve([(326,112,17,.073,.004),(347,128,18,.073,.001),(372,148,16,.069,-.021),(374,164,17,.068,-.047),(357,184,13,.053,-.099),(339,198,10,.039,-.12),(326,199,9,.030,-.129)])
        s.panel([(293,136,148,.013,-.135),(271,119,174,.029,-.135),(244,96,166,.033,-.14),(217,71,169,.038,-.144),(183,82,161,.031,-.146),(148,94,145,.023,-.145),(123,104,119,.013,-.138)],pleat=.063)
        s.finish('work',(249,115,-.002))
