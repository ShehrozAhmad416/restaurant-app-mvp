import html
SKY='#0369A1'; SKYS='#E0F2FE'; GRN='#15803D'; GRNS='#DCFCE7'; INK='#0F2A3D'; MUTED='#4B6478'
W,H=1500,760
s=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Arial, Helvetica, sans-serif">',
 f'<defs><marker id="a" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M1 1 L11 6 L1 11" fill="none" stroke="{SKY}" stroke-width="1.8"/></marker></defs>',
 f'<rect width="{W}" height="{H}" fill="white"/>',
 f'<text x="{W/2}" y="38" text-anchor="middle" font-size="22" font-weight="700" fill="{SKY}">Deployment Diagram — Restaurant App (Assignment 2)</text>']
def node(x,y,w,h,title,stereo,fill,st):
    d=16
    return (f'<polygon points="{x},{y} {x+d},{y-d} {x+w+d},{y-d} {x+w},{y}" fill="{fill}" stroke="{st}" stroke-width="2"/>'
            f'<polygon points="{x+w},{y} {x+w+d},{y-d} {x+w+d},{y+h-d} {x+w},{y+h}" fill="{fill}" stroke="{st}" stroke-width="2"/>'
            f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="white" stroke="{st}" stroke-width="2"/>'
            f'<text x="{x+w/2}" y="{y+24}" text-anchor="middle" font-size="13" fill="{MUTED}">«{stereo}»</text>'
            f'<text x="{x+w/2}" y="{y+46}" text-anchor="middle" font-size="18" font-weight="700" fill="{INK}">{html.escape(title)}</text>')
def comp(x,y,w,h,name,sub,fill,st):
    t=f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="6" fill="{fill}" stroke="{st}" stroke-width="1.6"/>'
    t+=f'<g transform="translate({x+w-26},{y+8})" fill="white" stroke="{st}" stroke-width="1.2"><rect x="4" y="0" width="16" height="14"/><rect x="0" y="3" width="8" height="3"/><rect x="0" y="8" width="8" height="3"/></g>'
    t+=f'<text x="{x+12}" y="{y+24}" font-size="14.5" font-weight="700" fill="{INK}">{html.escape(name)}</text>'
    for i,line in enumerate(sub): t+=f'<text x="{x+12}" y="{y+44+i*18}" font-size="12.5" fill="{MUTED}">{html.escape(line)}</text>'
    return t
def link(x1,y1,x2,y2,lab1,lab2,lx,ly):
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{SKY}" stroke-width="2.4" marker-end="url(#a)" marker-start="url(#a)"/>'
            f'<text x="{lx}" y="{ly}" text-anchor="middle" font-size="13.5" font-weight="700" fill="{SKY}" paint-order="stroke" stroke="white" stroke-width="5">{html.escape(lab1)}</text>'
            f'<text x="{lx}" y="{ly+19}" text-anchor="middle" font-size="12.5" fill="{MUTED}" paint-order="stroke" stroke="white" stroke-width="5">{html.escape(lab2)}</text>')
# phones
s.append(node(40,110,330,250,'Customer phone','device: Android / iOS',SKYS,SKY))
s.append(comp(60,175,290,80,'Expo Go → React Native app',['screens · context · hooks','src/api/client.js (BASE_URL)'],SKYS,SKY))
s.append(comp(60,265,290,78,'AsyncStorage',['JWT token + user (stay logged in)'],GRNS,GRN))
s.append(node(40,440,330,250,'Manager phone / emulator','device',SKYS,SKY))
s.append(comp(60,505,290,80,'Expo Go → React Native app',['same app, role = manager','emulator uses 10.0.2.2:5000'],SKYS,SKY))
s.append(comp(60,595,290,78,'AsyncStorage',['JWT token + user'],GRNS,GRN))
# laptop
s.append(node(560,200,390,390,'Developer laptop','device: Windows / macOS',SKYS,SKY))
s.append(f'<rect x="580" y="262" width="350" height="230" rx="8" fill="#F4FAFF" stroke="{SKY}" stroke-dasharray="6 4"/><text x="594" y="284" font-size="13" font-weight="700" fill="{SKY}">«execution environment» Node.js (LTS)</text>')
s.append(comp(596,296,318,92,'server.js (Express)',['routes → controllers → models','middleware: cors, json, protect,','managerOnly · port 5000 (0.0.0.0)'],SKYS,SKY))
s.append(comp(596,398,318,80,'Mongoose ODM',['User · MenuItem · Table','Reservation · Order models'],SKYS,SKY))
s.append(comp(580,505,350,70,'Expo dev server (Metro)',['npx expo start → QR code for Expo Go'],GRNS,GRN))
# db
s.append(node(1110,200,350,390,'MongoDB Atlas cluster','cloud node (or local MongoDB)',GRNS,GRN))
s.append(f'<g transform="translate(1180,280)"><ellipse cx="105" cy="12" rx="105" ry="16" fill="{GRNS}" stroke="{GRN}" stroke-width="2"/><path d="M0 12 V200 A105 16 0 0 0 210 200 V12" fill="{GRNS}" stroke="{GRN}" stroke-width="2"/><path d="M0 12 A105 16 0 0 0 210 12" fill="none" stroke="{GRN}" stroke-width="2"/></g>')
s.append(f'<text x="1285" y="330" text-anchor="middle" font-size="15" font-weight="700" fill="{INK}">restaurant_app</text>')
for i,c in enumerate(['users','menuitems','tables','reservations','orders']):
    s.append(f'<text x="1285" y="{360+i*24}" text-anchor="middle" font-size="13.5" fill="{INK}">• {c}</text>')
s.append(f'<text x="1285" y="540" text-anchor="middle" font-size="12.5" fill="{MUTED}">Network Access: laptop IP allowed</text>')
# links
s.append(link(390,250,575,330,'HTTP / JSON over Wi-Fi','http://<laptop-IP>:5000/api',470,215))
s.append(link(390,570,575,450,'HTTP / JSON','same Wi-Fi network',462,468))
s.append(link(966,390,1106,390,'MongoDB (TLS)','MONGO_URI :27017',1036,352))
s.append(f'<text x="{W/2}" y="735" text-anchor="middle" font-size="13" fill="{MUTED}">Phones never talk to the database directly. Every read and write goes through the Express server, so all devices share the same data.</text>')
s.append('</svg>')
open('02_deployment.svg','w').write('\n'.join(s))
