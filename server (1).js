// Server mabar 3D: room code + sinkronisasi + logika skor (otoritatif)
const express=require('express'),http=require('http'),{Server}=require('socket.io');
const app=express();app.use(express.static(__dirname));
const srv=http.createServer(app),io=new Server(srv);
const rooms={},DUR={crown:90,race:120,coin:60};
const newCode=()=>{let c;do c=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.random()*24|0]).join('');while(rooms[c]);return c};
const lobby=c=>{const r=rooms[c];if(r)io.to(c).emit('lobby',{code:c,host:r.host,pick:r.pick,pl:Object.values(r.pl)})};
function join(s,c,name){const r=rooms[c];s.rc=c;s.join(c);const used=Object.values(r.pl).map(p=>p.ci);let ci=0;while(used.includes(ci))ci++;
r.pl[s.id]={id:s.id,name:(name||'Pemain').slice(0,12),ci};lobby(c)}
function end(c,win){const r=rooms[c];if(!r||!r.g)return;clearInterval(r.tk);clearTimeout(r.to);
const res=Object.values(r.pl).map(p=>({id:p.id,name:p.name,sc:r.sc[p.id]||0})).sort((a,b)=>b.sc-a.sc);
io.to(c).emit('end',{win:win||(res[0]&&res[0].sc>0?res[0].name:'Seri'),res});r.g=null;r.h=null;setTimeout(()=>lobby(c),300)}
io.on('connection',s=>{
s.on('create',(n,cb)=>{const c=newCode();rooms[c]={host:s.id,pl:{},g:null,pick:null,sc:{},h:null,taken:{}};join(s,c,n);cb({ok:1})});
s.on('join',(c,n,cb)=>{c=(c||'').toUpperCase().trim();const r=rooms[c];
if(!r)return cb({ok:0,err:'Room tidak ditemukan'});if(Object.keys(r.pl).length>=8)return cb({ok:0,err:'Room penuh (maks 8)'});
if(r.g)return cb({ok:0,err:'Game sedang berjalan'});join(s,c,n);cb({ok:1})});
s.on('pick',g=>{const r=rooms[s.rc];if(r&&r.host===s.id&&DUR[g]){r.pick=g;lobby(s.rc)}});
s.on('start',()=>{const c=s.rc,r=rooms[c];if(!r||r.host!==s.id||!r.pick||r.g)return;
r.g=r.pick;r.sc={};r.h=null;r.taken={};const seed=Math.random()*1e9|0;
io.to(c).emit('go',{g:r.g,seed,dur:DUR[r.g],pl:Object.values(r.pl)});
r.to=setTimeout(()=>end(c),DUR[r.g]*1000);
r.tk=setInterval(()=>{if(r.g==='crown'&&r.h){r.sc[r.h]=(r.sc[r.h]||0)+1}io.to(c).emit('sc',r.sc)},1000)});
s.on('st',d=>s.to(s.rc).volatile.emit('st',s.id,d));
s.on('hit',d=>io.to(d.to).emit('hit',d));
s.on('claim',()=>{const r=rooms[s.rc];if(r&&r.g==='crown'&&!r.h){r.h=s.id;io.to(s.rc).emit('crown',r.h)}});
s.on('drop',()=>{const r=rooms[s.rc];if(r&&r.h===s.id){r.h=null;io.to(s.rc).emit('crown',null)}});
s.on('steal',t=>{const r=rooms[s.rc];if(r&&r.g==='crown'&&r.h===t){r.h=s.id;io.to(s.rc).emit('crown',r.h)}});
s.on('coin',i=>{const r=rooms[s.rc];if(r&&r.g==='coin'&&!r.taken[i]){r.taken[i]=1;r.sc[s.id]=(r.sc[s.id]||0)+1;io.to(s.rc).emit('coin',i,s.id)}});
s.on('fin',()=>{const r=rooms[s.rc];if(r&&r.g==='race'){r.sc[s.id]=1;end(s.rc,r.pl[s.id].name)}});
s.on('disconnect',()=>{const c=s.rc,r=rooms[c];if(!r)return;delete r.pl[s.id];io.to(c).emit('left',s.id);
const ids=Object.keys(r.pl);if(!ids.length){clearInterval(r.tk);clearTimeout(r.to);delete rooms[c];return}
if(r.host===s.id)r.host=ids[0];if(r.h===s.id){r.h=null;io.to(c).emit('crown',null)}lobby(c)})});
srv.listen(process.env.PORT||3000,()=>console.log('Mabar 3D jalan di port',process.env.PORT||3000));
