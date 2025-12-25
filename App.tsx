
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { HashRouter as Router, Routes, Route, Navigate, useNavigate, useParams } from 'react-router-dom';
import { 
  Settings, MessageSquare, Shield, LogOut, Trash2, 
  User as UserIcon, Heart, UserPlus, Send, X, ShieldAlert,
  Ghost, Snowflake, Music, Volume2, VolumeX, AlertCircle,
  Check, Crown, Lock, LayoutGrid, Radio, Terminal, Eye,
  Globe, Clock, Search, Filter, Ban, Unlock, Zap, Megaphone,
  UserCheck, Users
} from 'lucide-react';
import { 
  auth, db, googleProvider, signInWithPopup, signOut, onAuthStateChanged,
  collection, doc, setDoc, updateDoc, onSnapshot, query, orderBy, addDoc, where, getDoc, deleteDoc
} from './firebase';
import type { User, Message, BanInfo, Announcement, AppConfig } from './types';

const ADMIN_ROUTE = "/admin-secure-panel-11";

// Gerador de 100+ Temas para o Admin
const EVENT_THEMES = [
  { id: 'default', name: 'Nexus Original', music: '', color: 'bg-gray-50' },
  { id: 'christmas', name: 'Natal (Diego Bel)', music: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', color: 'christmas-bg' },
  { id: 'halloween', name: 'Halloween Terror', music: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', color: 'halloween-bg' },
  { id: 'cyber', name: 'Cyberpunk Red', music: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', color: 'bg-indigo-950' },
  { id: 'minimal', name: 'Dark Mode Pro', music: '', color: 'bg-black' },
  ...Array.from({ length: 95 }).map((_, i) => ({
    id: `evt-${i + 6}`,
    name: `Evento Corporativo ${i + 6}`,
    music: '',
    color: i % 2 === 0 ? 'bg-slate-900' : 'bg-blue-900'
  }))
];

interface ProtectedRouteProps {
  children: React.ReactNode;
  currentUser: User | null;
  isBanned: BanInfo | null | undefined;
}

const ProtectedRoute = ({ children, currentUser, isBanned }: ProtectedRouteProps) => {
  if (!currentUser) return <Navigate to="/login" />;
  if (isBanned) {
    const isExpired = typeof isBanned.expiresAt === 'number' && isBanned.expiresAt < Date.now();
    if (!isExpired) return <Navigate to="/ban" />;
  }
  if (currentUser.isDeleted) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-black p-10 text-center text-white">
        <Lock size={64} className="text-red-600 mb-8 animate-pulse" />
        <h1 className="text-4xl font-black mb-4 italic uppercase tracking-tighter">CONTA DESATIVADA</h1>
        <button onClick={() => signOut(auth)} className="bg-white text-black px-10 py-4 rounded-3xl font-black uppercase text-xs">Sair do Sistema</button>
      </div>
    );
  }
  return <>{children}</>;
};

const App: React.FC = () => {
  const [authId, setAuthId] = useState<string | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [bans, setBans] = useState<BanInfo[]>([]);
  const [appConfig, setAppConfig] = useState<any>({
    theme: 'default', musicUrl: '', isPlayingMusic: false, adminPassword: '11', announcement: ''
  });
  const [loading, setLoading] = useState(true);

  const currentUser = useMemo(() => users.find(u => u.id === authId) || null, [users, authId]);

  // Heartbeat de Presença (Online/Offline)
  useEffect(() => {
    if (!authId) return;
    const updatePresence = async (status: boolean) => {
      try {
        await updateDoc(doc(db, "users", authId), { isOnline: status, lastSeen: Date.now() });
      } catch (e) {}
    };
    updatePresence(true);
    const handleVisibility = () => updatePresence(document.visibilityState === 'visible');
    const handleOffline = () => updatePresence(false);

    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleOffline);
    return () => {
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleOffline);
      handleOffline();
    };
  }, [authId]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setAuthId(u?.uid || null);
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (s) => setUsers(s.docs.map(d => d.data() as User)));
    const unsubBans = onSnapshot(collection(db, "bans"), (s) => setBans(s.docs.map(d => d.data() as BanInfo)));
    const unsubConfig = onSnapshot(doc(db, "config", "global"), (s) => s.exists() && setAppConfig(s.data()));
    return () => { unsubUsers(); unsubBans(); unsubConfig(); };
  }, []);

  useEffect(() => {
    if (!authId) return;
    const q = query(collection(db, "messages"), where("participants", "array-contains", authId));
    return onSnapshot(q, (s) => setMessages(s.docs.map(d => d.data() as Message).sort((a,b) => a.timestamp - b.timestamp)));
  }, [authId]);

  if (loading) return <div className="h-screen bg-white flex flex-col items-center justify-center gap-4">
    <Globe className="text-blue-600 animate-spin" size={40} />
    <span className="font-black text-[10px] uppercase tracking-widest text-blue-600">Autenticando Nexus...</span>
  </div>;

  const currentBan = currentUser ? (bans.find(b => b.userId === currentUser.id) || null) : null;

  return (
    <Router>
      <div className={`min-h-screen transition-all duration-700 ${appConfig.theme === 'christmas' ? 'christmas-bg' : appConfig.theme === 'halloween' ? 'halloween-bg' : (EVENT_THEMES.find(t => t.id === appConfig.theme)?.color || 'bg-gray-50')}`}>
        {appConfig.theme === 'christmas' && <SnowEffect />}
        {appConfig.theme === 'halloween' && <HalloweenEffect />}
        {appConfig.isPlayingMusic && appConfig.musicUrl && <AudioPlayer url={appConfig.musicUrl} />}

        <Routes>
          <Route path="/login" element={currentUser ? <Navigate to="/" /> : <LoginView />} />
          <Route path="/ban" element={currentBan ? <BanScreen banInfo={currentBan} /> : <Navigate to="/" />} />
          <Route path="/" element={<ProtectedRoute currentUser={currentUser} isBanned={currentBan}><HomeView currentUser={currentUser!} users={users} messages={messages} appConfig={appConfig} /></ProtectedRoute>} />
          <Route path="/profile/:userId" element={<ProtectedRoute currentUser={currentUser} isBanned={currentBan}><ProfileView currentUser={currentUser!} users={users} /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute currentUser={currentUser} isBanned={currentBan}><MessagesView currentUser={currentUser!} users={users} messages={messages} /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute currentUser={currentUser} isBanned={currentBan}><SettingsView currentUser={currentUser!} /></ProtectedRoute>} />
          <Route path={ADMIN_ROUTE} element={<AdminView users={users} bans={bans} messages={messages} appConfig={appConfig} />} />
        </Routes>
      </div>
    </Router>
  );
};

// --- COMPONENTES ---

const StatusBadge = ({ online }: { online: boolean }) => (
  <div className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-tighter ${online ? 'bg-green-100 text-green-600 border border-green-200' : 'bg-gray-100 text-gray-400 border border-gray-200'}`}>
    <div className={`w-1.5 h-1.5 rounded-full ${online ? 'bg-green-500 animate-pulse' : 'bg-gray-300'}`}></div>
    {online ? 'Online' : 'Offline'}
  </div>
);

const LoginView = () => (
  <div className="h-screen flex items-center justify-center p-8 bg-white">
    <div className="w-full max-w-md bg-white p-12 rounded-[4rem] shadow-2xl border border-gray-100 flex flex-col items-center">
      <div className="w-24 h-24 bg-blue-600 rounded-[2.5rem] flex items-center justify-center mb-10 shadow-2xl shadow-blue-100">
        <Globe color="white" size={48} className="animate-spin-slow" />
      </div>
      <h1 className="text-4xl font-black italic mb-2 tracking-tighter">NexusPro</h1>
      <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-12 text-center">Conectando Profissionais em Tempo Real</p>
      <button onClick={() => signInWithPopup(auth, googleProvider)} className="w-full flex items-center justify-center gap-5 bg-white border-2 border-gray-100 p-6 rounded-[2rem] font-black uppercase text-[10px] tracking-widest hover:border-blue-600 transition-all shadow-sm">
        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-6 h-6" alt="google" />
        Entrar com Google
      </button>
    </div>
  </div>
);

const HomeView = ({ currentUser, users, messages, appConfig }: any) => {
  const navigate = useNavigate();
  const unreadCount = useMemo(() => messages.filter((m: any) => m.receiverId === currentUser.id && !m.isRead).length, [messages, currentUser.id]);

  return (
    <div className="pb-40 pt-10">
      {appConfig.announcement && (
        <div className="mx-8 mb-8 bg-blue-600 text-white p-5 rounded-[2rem] flex items-center gap-4 animate-pulse shadow-xl shadow-blue-100 border-2 border-white/20">
          <Megaphone size={20} className="shrink-0" />
          <p className="text-[11px] font-black uppercase tracking-widest leading-relaxed">{appConfig.announcement}</p>
        </div>
      )}

      <header className="px-8 flex items-center justify-between mb-12">
        <div>
          <h1 className="text-4xl font-black text-gray-900 tracking-tighter italic">NEXUS</h1>
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mt-1">Sua Rede Profissional</p>
        </div>
        <button onClick={() => navigate('/messages')} className="relative bg-white p-5 rounded-[1.8rem] shadow-2xl border border-gray-50 active:scale-90 transition-transform">
          <MessageSquare size={24} className="text-gray-700" />
          {unreadCount > 0 && <span className="absolute -top-1 -right-1 bg-red-600 text-white w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black border-4 border-white shadow-lg">{unreadCount}</span>}
        </button>
      </header>

      <div className="px-8 mb-14">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Membros On-line</h2>
          <div className="h-[1px] flex-1 bg-gray-100 ml-4"></div>
        </div>
        <div className="flex gap-5 overflow-x-auto no-scrollbar pb-4">
          {users.filter((u: User) => !u.isDeleted).map((user: User) => (
            <div key={user.id} onClick={() => navigate(`/profile/${user.id}`)} className="flex flex-col items-center gap-3 min-w-[100px] cursor-pointer group">
              <div className={`w-24 h-24 rounded-[3.2rem] p-1.5 bg-white shadow-2xl border-2 transition-all ${user.isOnline ? 'border-green-400 group-hover:rotate-6' : 'border-gray-100 opacity-60'}`}>
                <img src={user.avatar} className="w-full h-full rounded-[2.8rem] object-cover" />
              </div>
              <span className="text-[10px] font-black text-gray-800 truncate w-full text-center">@{user.username}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="px-8 space-y-8">
        <h2 className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Explorar Comunidade</h2>
        {users.filter((u: User) => u.id !== currentUser.id && !u.isDeleted).map((user: User) => (
          <div key={user.id} onClick={() => navigate(`/profile/${user.id}`)} className="bg-white p-8 rounded-[3rem] shadow-2xl border border-gray-50 flex items-center gap-6 cursor-pointer hover:translate-y-[-4px] transition-all">
            <div className="relative">
              <img src={user.avatar} className="w-20 h-20 rounded-[2.2rem] object-cover shadow-xl" />
              <div className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full border-4 border-white ${user.isOnline ? 'bg-green-500 shadow-lg shadow-green-200' : 'bg-gray-300'}`}></div>
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-black text-gray-900 leading-none italic">@{user.username}</h3>
              <p className="text-[10px] text-gray-400 font-black uppercase mt-2 tracking-widest">{user.followers?.length || 0} Seguidores</p>
            </div>
            <div className="bg-blue-600 text-white p-4 rounded-2xl shadow-xl shadow-blue-100"><UserPlus size={20} /></div>
          </div>
        ))}
      </div>

      <div className="fixed bottom-12 left-1/2 -translate-x-1/2 bg-gray-900/95 backdrop-blur-2xl px-12 py-6 rounded-[3.5rem] shadow-2xl flex items-center gap-16 z-50 border border-white/10">
        <button onClick={() => navigate('/')} className="text-blue-500 drop-shadow-glow"><LayoutGrid size={28} /></button>
        <button onClick={() => navigate('/messages')} className="text-gray-500 hover:text-white transition-colors"><MessageSquare size={28} /></button>
        <button onClick={() => navigate('/settings')} className="text-gray-500 hover:text-white transition-colors"><Settings size={28} /></button>
      </div>
    </div>
  );
};

const ProfileView = ({ currentUser, users }: any) => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const user = users.find((u: User) => u.id === userId);
  const [msg, setMsg] = useState('');

  if (!user) return <div className="h-screen flex items-center justify-center font-black text-gray-300">USUÁRIO NÃO ENCONTRADO</div>;

  const handleFollow = async () => {
    const isFollowing = currentUser.following?.includes(user.id);
    const newFollowing = isFollowing ? currentUser.following.filter((id:any) => id !== user.id) : [...(currentUser.following || []), user.id];
    const newFollowers = isFollowing ? user.followers.filter((id:any) => id !== currentUser.id) : [...(user.followers || []), currentUser.id];
    await updateDoc(doc(db, "users", currentUser.id), { following: newFollowing });
    await updateDoc(doc(db, "users", user.id), { followers: newFollowers });
  };

  const sendMsg = async () => {
    if (!msg.trim()) return;
    await addDoc(collection(db, "messages"), {
      senderId: currentUser.id,
      receiverId: user.id,
      participants: [currentUser.id, user.id],
      text: msg,
      timestamp: Date.now(),
      isRead: false,
      deletedFor: []
    });
    setMsg('');
    alert("Mensagem direta enviada!");
  };

  return (
    <div className="min-h-screen bg-white pb-40">
      <div className="p-8 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-md z-40 border-b border-gray-50">
        <button onClick={() => navigate(-1)} className="p-4 bg-gray-100 rounded-[1.8rem] active:scale-90 transition-transform"><X size={20} /></button>
        <StatusBadge online={user.isOnline} />
        <Shield size={24} className="text-blue-600" />
      </div>

      <div className="p-10 flex flex-col items-center">
        <div className="w-52 h-52 rounded-[5rem] p-2 bg-gradient-to-tr from-blue-600 to-indigo-500 shadow-2xl rotate-3 mb-10 transition-transform hover:rotate-0">
          <img src={user.avatar} className="w-full h-full rounded-[4.5rem] object-cover border-8 border-white -rotate-3" />
        </div>
        <h2 className="text-4xl font-black mb-1 italic">@{user.username}</h2>
        <p className="text-gray-500 text-center font-medium italic mb-10 px-8">"{user.bio || 'Sem biografia definida.'}"</p>

        <div className="flex gap-5 w-full max-w-md mb-14">
          <button onClick={handleFollow} className={`flex-1 py-6 rounded-[2.2rem] font-black uppercase text-[10px] tracking-[0.2em] transition-all shadow-xl ${currentUser.following?.includes(user.id) ? 'bg-gray-100 text-gray-400' : 'bg-blue-600 text-white shadow-blue-200 active:scale-95'}`}>
            {currentUser.following?.includes(user.id) ? 'DESCONECTAR' : 'CONECTAR AGORA'}
          </button>
          <button onClick={() => updateDoc(doc(db, "users", user.id), { likes: (user.likes || 0) + 1 })} className="px-10 bg-red-50 text-red-500 rounded-[2.2rem] active:scale-95 transition-all shadow-sm"><Heart size={28} /></button>
        </div>

        <div className="w-full max-w-md bg-gray-50 p-8 rounded-[3.5rem] border border-gray-100 shadow-inner">
          <textarea value={msg} onChange={e => setMsg(e.target.value)} className="w-full p-8 rounded-[2.5rem] bg-white border-none outline-none font-bold text-sm min-h-[160px] mb-6 shadow-sm focus:ring-2 ring-blue-100 transition-all" placeholder="Iniciar conversa privada..." />
          <button onClick={sendMsg} className="w-full bg-gray-900 text-white py-6 rounded-[2.5rem] font-black uppercase text-[10px] tracking-widest flex items-center justify-center gap-3 shadow-2xl active:scale-95"><Send size={20} /> ENVIAR VIA NEXUS</button>
        </div>
      </div>
    </div>
  );
};

const MessagesView = ({ currentUser, users, messages }: any) => {
  const navigate = useNavigate();
  const [active, setActive] = useState<User | null>(null);
  const [reply, setReply] = useState('');

  const partners = useMemo(() => {
    const ids = new Set<string>();
    messages.forEach((m: any) => {
      if (m.senderId === currentUser.id) ids.add(m.receiverId);
      if (m.receiverId === currentUser.id) ids.add(m.senderId);
    });
    return users.filter((u: User) => ids.has(u.id));
  }, [messages, users, currentUser.id]);

  const activeMsgs = useMemo(() => {
    if (!active) return [];
    return messages.filter((m: any) => (m.senderId === currentUser.id && m.receiverId === active.id) || (m.senderId === active.id && m.receiverId === currentUser.id));
  }, [messages, active, currentUser.id]);

  const handleReply = async () => {
    if (!reply.trim() || !active) return;
    await addDoc(collection(db, "messages"), {
      senderId: currentUser.id,
      receiverId: active.id,
      participants: [currentUser.id, active.id],
      text: reply,
      timestamp: Date.now(),
      isRead: false,
      deletedFor: []
    });
    setReply('');
  };

  return (
    <div className="h-screen bg-white flex flex-col">
      <div className="p-8 border-b flex items-center justify-between">
        <button onClick={() => active ? setActive(null) : navigate('/')} className="p-4 bg-gray-100 rounded-[1.8rem] active:scale-90 transition-transform"><X size={20} /></button>
        <h1 className="font-black text-2xl uppercase italic tracking-tighter">{active ? active.username : 'Mensagens'}</h1>
        {active && <StatusBadge online={active.isOnline} />}
        {!active && <div className="w-10"></div>}
      </div>

      <div className="flex-1 overflow-y-auto p-8 space-y-6 no-scrollbar">
        {!active ? (
          partners.length > 0 ? partners.map((u: User) => (
            <div key={u.id} onClick={() => setActive(u)} className="bg-gray-50 p-8 rounded-[3.5rem] flex items-center gap-6 cursor-pointer border border-transparent hover:border-blue-100 transition-all hover:bg-white hover:shadow-2xl">
              <div className="relative">
                <img src={u.avatar} className="w-16 h-16 rounded-[1.8rem] object-cover shadow-lg" />
                {u.isOnline && <div className="absolute -top-1 -right-1 w-5 h-5 bg-green-500 rounded-full border-4 border-white"></div>}
              </div>
              <div className="flex-1">
                <h4 className="font-black text-xl italic">@{u.username}</h4>
                <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">Tocar para responder</p>
              </div>
              <div className="bg-blue-600/10 text-blue-600 p-3 rounded-2xl"><ChevronRight size={20} /></div>
            </div>
          )) : (
            <div className="h-full flex flex-col items-center justify-center opacity-20 py-20">
              <MessageSquare size={80} />
              <p className="font-black uppercase text-xs mt-4">Nenhuma conversa ativa</p>
            </div>
          )
        ) : (
          <div className="space-y-6 pb-20">
            {activeMsgs.map((m: any, i: number) => (
              <div key={i} className={`flex flex-col ${m.senderId === currentUser.id ? 'items-end' : 'items-start'}`}>
                <div className={`max-w-[85%] p-6 rounded-[2.8rem] text-sm font-bold shadow-sm ${m.senderId === currentUser.id ? 'bg-blue-600 text-white rounded-tr-none' : 'bg-gray-100 text-gray-800 rounded-tl-none'}`}>
                  {m.text}
                </div>
                <span className="text-[8px] font-black text-gray-300 uppercase mt-2 tracking-widest">{new Date(m.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {active && (
        <div className="p-8 border-t bg-white/80 backdrop-blur-md">
          <div className="flex gap-4 items-center bg-gray-50 p-3 rounded-[3rem] border border-gray-100">
            <input value={reply} onChange={e => setReply(e.target.value)} onKeyPress={e => e.key === 'Enter' && handleReply()} placeholder="Diga algo agora..." className="flex-1 bg-transparent p-4 outline-none font-bold text-gray-700" />
            <button onClick={handleReply} className="bg-blue-600 text-white p-5 rounded-[2.5rem] shadow-xl shadow-blue-100 active:scale-90 transition-transform"><Send size={24} /></button>
          </div>
        </div>
      )}
    </div>
  );
};

const SettingsView = ({ currentUser }: any) => {
  const navigate = useNavigate();
  return (
    <div className="p-10 pb-40">
      <div className="flex items-center justify-between mb-16">
        <h1 className="text-4xl font-black italic tracking-tighter">AJUSTES</h1>
        <button onClick={() => signOut(auth)} className="p-5 bg-red-50 text-red-500 rounded-[2rem] active:scale-90 transition-transform shadow-sm"><LogOut size={28} /></button>
      </div>
      <div className="flex flex-col items-center">
        <div className="relative mb-8">
          <img src={currentUser.avatar} className="w-44 h-44 rounded-[4.5rem] object-cover shadow-2xl border-[12px] border-white" />
          <div className="absolute bottom-2 right-2 bg-blue-600 p-3 rounded-2xl text-white border-4 border-white shadow-xl"><UserCheck size={20} /></div>
        </div>
        <h2 className="text-3xl font-black mb-1 italic">@{currentUser.username}</h2>
        <StatusBadge online={true} />
        <p className="text-gray-400 font-bold mt-4 mb-12 tracking-wide">{currentUser.email}</p>

        <div className="w-full max-w-sm space-y-4">
          <div className="bg-white p-6 rounded-[2rem] flex items-center justify-between border border-gray-100 shadow-sm">
             <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">ID da Conta</span>
             <span className="text-[10px] font-mono text-gray-300">{currentUser.id.slice(0,10)}...</span>
          </div>
        </div>
      </div>
      <div className="fixed bottom-12 left-1/2 -translate-x-1/2 bg-gray-900/95 backdrop-blur-2xl px-12 py-6 rounded-[3.5rem] shadow-2xl flex items-center gap-16 z-50 border border-white/10">
        <button onClick={() => navigate('/')} className="text-gray-500 hover:text-white transition-colors"><LayoutGrid size={28} /></button>
        <button onClick={() => navigate('/messages')} className="text-gray-500 hover:text-white transition-colors"><MessageSquare size={28} /></button>
        <button onClick={() => navigate('/settings')} className="text-blue-500 drop-shadow-glow"><Settings size={28} /></button>
      </div>
    </div>
  );
};

const AdminView = ({ users, bans, messages, appConfig }: any) => {
  const [authOn, setAuthOn] = useState(false);
  const [pass, setPass] = useState('');
  const [tab, setTab] = useState<'users' | 'events' | 'spy'>('users');
  const [selectedSpy, setSelectedSpy] = useState<User | null>(null);
  const [spyChatPartner, setSpyChatPartner] = useState<User | null>(null);
  const [spyMessages, setSpyMessages] = useState<Message[]>([]);

  if (!authOn) {
    return (
      <div className="h-screen bg-black flex items-center justify-center p-8 text-center font-mono">
        <div className="max-w-md w-full bg-white/5 p-16 rounded-[4.5rem] border border-white/10 backdrop-blur-3xl shadow-2xl">
          <Shield size={64} className="text-red-600 mx-auto mb-10 animate-pulse" />
          <h2 className="text-white text-xs font-black uppercase tracking-[0.4em] mb-12">NEXUS_ADM_SYSTEM v5.0</h2>
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} onKeyPress={e => e.key === 'Enter' && (pass === appConfig.adminPassword ? setAuthOn(true) : alert("PIN INCORRETO"))} placeholder="ENTER_ADM_PIN" className="w-full bg-white/5 p-8 rounded-[2.5rem] text-white text-center mb-10 text-3xl font-black outline-none border border-white/10 shadow-inner" />
          <button onClick={() => pass === appConfig.adminPassword ? setAuthOn(true) : alert("PIN INCORRETO")} className="w-full bg-red-600 text-white p-6 rounded-[2.5rem] font-black uppercase text-[10px] tracking-widest shadow-2xl shadow-red-600/30 active:scale-95 transition-all">Desbloquear Nexus Core</button>
        </div>
      </div>
    );
  }

  const handleUpdateConfig = async (key: string, val: any) => {
    await updateDoc(doc(db, "config", "global"), { ...appConfig, [key]: val });
  };

  const handleBan = async (id: string, days: number | 'permanent') => {
    const expiresAt = days === 'permanent' ? 'permanent' : Date.now() + (days * 24 * 60 * 60 * 1000);
    await setDoc(doc(db, "bans", id), { userId: id, reason: "Violação de Termos Nexus", bannedAt: Date.now(), expiresAt });
  };

  const handleUnban = async (id: string) => {
    await deleteDoc(doc(db, "bans", id));
  };

  const startSpying = (user: User) => {
    setSelectedSpy(user);
    setSpyChatPartner(null);
    setTab('spy');
  };

  const loadSpyChat = (partnerId: string) => {
    const partner = users.find(u => u.id === partnerId);
    if (!partner) return;
    setSpyChatPartner(partner);
    
    // Filtra as mensagens desse chat específico
    const filtered = messages.filter(m => 
      (m.senderId === selectedSpy?.id && m.receiverId === partnerId) || 
      (m.senderId === partnerId && m.receiverId === selectedSpy?.id)
    );
    setSpyMessages(filtered);
  };

  // Pega quem conversou com o usuário selecionado para espionagem
  const chatHistoryOfSelectedSpy = useMemo(() => {
    if (!selectedSpy) return [];
    const partners = new Set<string>();
    messages.forEach(m => {
      if (m.senderId === selectedSpy.id) partners.add(m.receiverId);
      if (m.receiverId === selectedSpy.id) partners.add(m.senderId);
    });
    return Array.from(partners);
  }, [selectedSpy, messages]);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-12 font-mono overflow-x-hidden">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-16 gap-8 border-b border-white/10 pb-12">
        <div>
          <h1 className="text-5xl font-black text-red-600 italic tracking-tighter">NEXUS_ROOT</h1>
          <p className="text-[9px] text-gray-500 uppercase tracking-widest mt-2 flex items-center gap-2">
            <Zap size={10} className="text-yellow-500 animate-pulse" /> SESSÃO ADMINISTRATIVA ATIVA (v5.0.0)
          </p>
        </div>
        <div className="flex flex-wrap gap-4">
          <button onClick={() => setTab('users')} className={`px-10 py-4 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'users' ? 'bg-red-600 shadow-xl shadow-red-600/30' : 'bg-white/5 hover:bg-white/10'}`}>Membros</button>
          <button onClick={() => setTab('events')} className={`px-10 py-4 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'events' ? 'bg-red-600 shadow-xl shadow-red-600/30' : 'bg-white/5 hover:bg-white/10'}`}>Eventos ({EVENT_THEMES.length})</button>
          <button onClick={() => setTab('spy')} className={`px-10 py-4 rounded-full text-[10px] font-black uppercase tracking-widest transition-all ${tab === 'spy' ? 'bg-red-600 shadow-xl shadow-red-600/30' : 'bg-white/5 hover:bg-white/10'}`}>Espionagem</button>
          <button onClick={() => setAuthOn(false)} className="bg-white/10 px-10 py-4 rounded-full text-[10px] font-black uppercase tracking-widest hover:bg-red-600/20 transition-all border border-white/5">Logout</button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
        {/* Sidebar Metrics & Announcement */}
        <div className="space-y-12">
          <div className="bg-white/5 p-10 rounded-[4rem] border border-white/5 backdrop-blur-xl shadow-2xl">
            <h2 className="text-xs font-black uppercase text-gray-400 mb-8 border-b border-white/10 pb-4">ESTATÍSTICAS</h2>
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-black">USUÁRIOS:</span>
                <span className="text-2xl text-blue-400 font-black italic">{users.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-black">ONLINE:</span>
                <span className="text-2xl text-green-400 font-black italic">{users.filter(u => u.isOnline).length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-black">BANIDOS:</span>
                <span className="text-2xl text-red-400 font-black italic">{bans.length}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-gray-500 font-black">CHAT LOGS:</span>
                <span className="text-2xl text-yellow-400 font-black italic">{messages.length}</span>
              </div>
            </div>
          </div>

          <div className="bg-white/5 p-10 rounded-[4rem] border border-white/5 backdrop-blur-xl">
             <h2 className="text-xs font-black uppercase text-blue-400 mb-8 flex items-center gap-3">
               <Megaphone size={16} /> BROADCAST
             </h2>
             <textarea 
               className="w-full bg-black/40 p-6 rounded-[2.5rem] text-[11px] h-44 mb-6 outline-none border border-white/5 shadow-inner" 
               placeholder="Texto para projetar em todos os apps..." 
               defaultValue={appConfig.announcement}
               onBlur={(e) => handleUpdateConfig('announcement', e.target.value)} 
             />
             <button className="w-full bg-blue-600 py-4 rounded-2xl font-black text-[9px] uppercase tracking-widest shadow-xl shadow-blue-600/20 active:scale-95 transition-all">Emitir Aviso Global</button>
          </div>
        </div>

        {/* Content Tabs */}
        <div className="md:col-span-3">
          {tab === 'users' && (
            <div className="space-y-6">
              <h2 className="text-xl font-black italic mb-8 flex items-center gap-4">
                <Users className="text-red-600" /> GERENCIAMENTO DE MEMBROS
              </h2>
              {users.map(u => {
                const isBan = bans.find(b => b.userId === u.id);
                return (
                  <div key={u.id} className="bg-white/5 p-8 rounded-[4rem] flex flex-col md:flex-row items-center gap-8 border border-white/5 transition-all hover:bg-white/10 group">
                    <div className="relative">
                      <img src={u.avatar} className="w-20 h-20 rounded-[2.2rem] object-cover border-4 border-white/10" />
                      <div className={`absolute -top-1 -right-1 w-6 h-6 rounded-full border-4 border-gray-950 ${u.isOnline ? 'bg-green-500' : 'bg-gray-700'}`}></div>
                    </div>
                    <div className="flex-1 text-center md:text-left">
                      <h4 className="font-black text-2xl italic tracking-tighter flex items-center justify-center md:justify-start gap-3">
                        @{u.username} {isBan && <Ban className="text-red-500" size={18} />}
                      </h4>
                      <p className="text-[10px] text-gray-500 mt-1 uppercase tracking-widest">{u.email}</p>
                      <p className="text-[8px] text-gray-600 mt-1 font-mono">{u.id}</p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-4">
                      <button onClick={() => startSpying(u)} className="bg-blue-600 px-8 py-3 rounded-2xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-blue-600/20 active:scale-95 transition-all">Monitorar Chat</button>
                      {isBan ? (
                        <button onClick={() => handleUnban(u.id)} className="bg-green-600 px-8 py-3 rounded-2xl text-[9px] font-black uppercase tracking-widest shadow-lg shadow-green-600/20 active:scale-95 transition-all">Desbanir Agora</button>
                      ) : (
                        <div className="flex gap-2">
                           <button onClick={() => handleBan(u.id, 1)} className="bg-red-600/40 px-5 py-3 rounded-2xl text-[9px] font-black hover:bg-red-600 transition-all border border-white/10">1D</button>
                           <button onClick={() => handleBan(u.id, 7)} className="bg-red-600/60 px-5 py-3 rounded-2xl text-[9px] font-black hover:bg-red-600 transition-all border border-white/10">7D</button>
                           <button onClick={() => handleBan(u.id, 'permanent')} className="bg-red-600 px-8 py-3 rounded-2xl text-[9px] font-black shadow-lg shadow-red-600/20 border border-white/10 active:scale-95 transition-all">PERMANENTE</button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'events' && (
            <div className="space-y-8">
              <h2 className="text-xl font-black italic mb-8 flex items-center gap-4">
                <Zap className="text-yellow-500" /> MOTOR DE EVENTOS (100+ SLOTS)
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {EVENT_THEMES.map(evt => (
                  <button 
                    key={evt.id} 
                    onClick={() => { 
                      handleUpdateConfig('theme', evt.id); 
                      handleUpdateConfig('musicUrl', evt.music); 
                      handleUpdateConfig('isPlayingMusic', !!evt.music); 
                    }} 
                    className={`p-10 rounded-[3.5rem] border-2 transition-all text-left group flex flex-col items-center justify-center gap-4 ${appConfig.theme === evt.id ? 'bg-red-600 border-red-400 shadow-2xl scale-105' : 'bg-white/5 border-white/5 hover:border-white/20 hover:scale-105 shadow-xl'}`}
                  >
                    <div className={`p-4 rounded-3xl ${appConfig.theme === evt.id ? 'bg-white/20' : 'bg-white/5'}`}>
                      <Music size={24} className={appConfig.theme === evt.id ? 'text-white' : 'text-gray-500'} />
                    </div>
                    <div className="text-center">
                      <h4 className="font-black uppercase text-[10px] leading-none mb-2">{evt.name}</h4>
                      <p className="text-[8px] text-gray-500 font-black uppercase opacity-60">{evt.music ? 'Audio Habilitado' : 'Sem Som'}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'spy' && (
            <div className="flex h-[750px] gap-8 animate-in fade-in duration-500">
              {!selectedSpy ? (
                <div className="flex-1 flex flex-col items-center justify-center text-gray-600 uppercase font-black bg-white/5 rounded-[4.5rem] border border-white/5 border-dashed">
                   <Eye size={64} className="mb-6 opacity-20" /> 
                   <span className="text-sm tracking-[0.3em]">Aguardando Alvo na Aba Membros</span>
                </div>
              ) : (
                <>
                  {/* Lista de Chats do Alvo */}
                  <div className="w-1/3 bg-white/5 rounded-[4.5rem] p-10 space-y-4 overflow-y-auto no-scrollbar border border-white/5 shadow-2xl">
                    <h3 className="text-xs font-black uppercase mb-10 text-red-600 flex items-center gap-3">
                      <Terminal size={16} /> CONVERSAS DE @{selectedSpy.username}
                    </h3>
                    {chatHistoryOfSelectedSpy.length > 0 ? chatHistoryOfSelectedSpy.map(partnerId => {
                      const partner = users.find(u => u.id === partnerId);
                      return (
                        <button 
                          key={partnerId} 
                          onClick={() => loadSpyChat(partnerId)} 
                          className={`w-full flex items-center gap-5 p-6 rounded-[2.5rem] transition-all border ${spyChatPartner?.id === partnerId ? 'bg-red-600 border-red-500 shadow-xl' : 'bg-white/5 hover:bg-white/10 border-transparent'}`}
                        >
                          <img src={partner?.avatar} className="w-12 h-12 rounded-2xl object-cover" />
                          <div className="text-left">
                            <span className="text-[11px] font-black uppercase">@{partner?.username}</span>
                            <div className="flex items-center gap-1.5 mt-1">
                              <div className={`w-1.5 h-1.5 rounded-full ${partner?.isOnline ? 'bg-green-500' : 'bg-gray-500'}`}></div>
                              <span className="text-[8px] text-white/40 uppercase">Vincular Log</span>
                            </div>
                          </div>
                        </button>
                      );
                    }) : (
                      <p className="text-center text-[10px] text-gray-600 font-black uppercase py-20">Nenhum rastro de chat encontrado</p>
                    )}
                  </div>

                  {/* Visualizador de Mensagens (Spy Console) */}
                  <div className="flex-1 bg-black/60 rounded-[4.5rem] p-12 overflow-y-auto space-y-6 border border-white/10 shadow-inner no-scrollbar relative">
                    {spyChatPartner ? (
                      <>
                        <div className="sticky top-0 bg-black/80 backdrop-blur-xl p-6 rounded-3xl border border-white/10 mb-10 z-10 flex justify-between items-center">
                          <h3 className="text-xs font-black uppercase text-blue-400 tracking-tighter italic">CONSOLE_LOG: @{selectedSpy.username} <> @{spyChatPartner.username}</h3>
                          <Eye className="text-red-500 animate-pulse" size={16} />
                        </div>
                        {spyMessages.map((m, i) => (
                          <div key={i} className={`flex flex-col ${m.senderId === selectedSpy.id ? 'items-end' : 'items-start'}`}>
                            <div className="flex items-center gap-2 mb-2">
                               <span className="text-[7px] font-black text-gray-500 uppercase">{m.senderId === selectedSpy.id ? `ALVO_@${selectedSpy.username}` : `PARTNER_@${spyChatPartner.username}`}</span>
                            </div>
                            <div className={`p-6 rounded-[2.8rem] text-[12px] font-medium max-w-[85%] shadow-2xl ${m.senderId === selectedSpy.id ? 'bg-blue-600/20 border border-blue-500/30' : 'bg-white/5 border border-white/10 italic'}`}>
                              {m.text}
                            </div>
                            <span className="text-[8px] text-gray-700 mt-2 font-mono">{new Date(m.timestamp).toLocaleString()}</span>
                          </div>
                        ))}
                      </>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-gray-700 text-[10px] font-black tracking-widest uppercase">
                         <Terminal size={40} className="mb-4 opacity-10" /> Selecione uma conexão para descriptografar
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const BanScreen = ({ banInfo }: { banInfo: BanInfo }) => {
  const isPermanent = banInfo.expiresAt === 'permanent';
  const timeLeft = typeof banInfo.expiresAt === 'number' ? banInfo.expiresAt - Date.now() : null;
  const daysLeft = timeLeft ? Math.ceil(timeLeft / (24 * 60 * 60 * 1000)) : 0;

  return (
    <div className="h-screen bg-black flex items-center justify-center p-10 text-center text-white">
      <div className="bg-red-600 p-24 rounded-[6rem] shadow-2xl border-[24px] border-black max-w-2xl w-full">
        <ShieldAlert size={140} className="mx-auto mb-12 animate-bounce" />
        <h1 className="text-8xl font-black italic uppercase mb-8 tracking-tighter">BANNED</h1>
        <div className="bg-black/30 p-10 rounded-[3.5rem] mb-12 border border-white/10">
           <p className="text-2xl font-bold mb-6 italic">Razão: "{banInfo.reason}"</p>
           <div className="h-[1px] w-full bg-white/10 mb-6"></div>
           <p className="text-[12px] font-black uppercase tracking-[0.4em] text-white/80">
             {isPermanent ? 'RESTRICAO VITALICIA' : `ACESSO RESTAURADO EM: ${daysLeft} DIA(S)`}
           </p>
        </div>
        <p className="text-[10px] font-black uppercase opacity-40 tracking-widest">nexus_security_protocol_denied_access</p>
      </div>
    </div>
  );
};

// --- EFEITOS ESPECIAIS ---

const ChevronRight = ({ size }: any) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m9 18 6-6-6-6"/></svg>
);

const SnowEffect = () => (
  <div className="fixed inset-0 pointer-events-none z-[100]">
    {Array.from({ length: 45 }).map((_, i) => (
      <div key={i} className="snowflake" style={{ left: `${Math.random() * 100}%`, animation: `snowfall ${6 + Math.random() * 9}s linear infinite`, opacity: 0.4 + Math.random() * 0.6, fontSize: `${14 + Math.random() * 25}px`, animationDelay: `${Math.random() * 5}s` }}>❄️</div>
    ))}
  </div>
);

const HalloweenEffect = () => (
  <div className="fixed inset-0 pointer-events-none z-[100]">
    {Array.from({ length: 25 }).map((_, i) => (
      <div key={i} className="bat" style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, animation: `float ${5 + Math.random() * 7}s ease-in-out infinite`, opacity: 0.15, fontSize: '45px', animationDelay: `${Math.random() * 5}s` }}>🦇</div>
    ))}
  </div>
);

const AudioPlayer = ({ url }: { url: string }) => {
  const audioRef = useRef<HTMLAudioElement>(null);
  useEffect(() => { 
    if (audioRef.current) { 
      audioRef.current.volume = 0.05; 
      audioRef.current.play().catch(() => {
        console.log("Audio autoplay bloqueado pelo navegador.");
      }); 
    } 
  }, [url]);
  return <audio ref={audioRef} src={url} loop />;
};

export default App;
