import React, { useState, useEffect, useRef } from 'react';
import { 
  MessageSquare, 
  Users, 
  Trophy, 
  BookOpen, 
  Settings, 
  Plus, 
  Hash, 
  Send, 
  Sparkles, 
  Search,
  LayoutDashboard,
  Flame,
  Award,
  ChevronRight,
  Mic,
  Video,
  Smile,
  Paperclip,
  Home,
  Compass,
  User as UserIcon,
  Bell,
  MoreHorizontal,
  ThumbsUp,
  MessageCircle,
  Share2,
  Image as ImageIcon,
  Check,
  X,
  UserPlus,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { io, Socket } from 'socket.io-client';
import Markdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types
interface User {
  id: number;
  name: string;
  avatar: string;
  level: number;
  exp: number;
  streak: number;
  anime_mode: number;
  selected_character: string;
}

interface Post {
  id: number;
  user_id: number;
  author_name: string;
  author_avatar: string;
  author_level: number;
  content: string;
  type: 'status' | 'question' | 'note';
  attachments?: string;
  likes_count: number;
  timestamp: string;
}

interface Notification {
  id: number;
  type: string;
  from_user_id: number;
  from_user_name: string;
  from_user_avatar: string;
  content: string;
  is_read: number;
  created_at: string;
}

interface Friend {
  id: number;
  name: string;
  avatar: string;
  level: number;
  status: 'pending' | 'accepted';
  friendship_id: number;
}

interface Server {
  id: number;
  name: string;
  icon: string;
}

interface Channel {
  id: number;
  name: string;
  type: 'text' | 'voice';
}

interface Message {
  id: number;
  user_id: number;
  user_name: string;
  user_avatar: string;
  content: string;
  timestamp: string;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [servers, setServers] = useState<Server[]>([]);
  const [activeServer, setActiveServer] = useState<Server | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [aiChatOpen, setAiChatOpen] = useState(false);
  const [aiMessages, setAiMessages] = useState<{ role: 'user' | 'ai'; content: string }[]>([]);
  const [aiLoading, setAiLoading] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  
  // New Social State
  const [activeTab, setActiveTab] = useState<'home' | 'feed' | 'messages' | 'friends' | 'discover' | 'profile'>('home');
  const [posts, setPosts] = useState<Post[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  
  const socketRef = useRef<Socket | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initial data fetch
    const fetchData = async () => {
      try {
        const userRes = await fetch('/api/user/1');
        if (userRes.ok) {
          const userData = await userRes.json();
          setUser(userData);
        }

        const serversRes = await fetch('/api/servers');
        if (serversRes.ok) {
          const serversData = await serversRes.json();
          setServers(serversData);
          if (serversData.length > 0) setActiveServer(serversData[0]);
        }

        // Fetch Social Data
        fetchFeed();
        fetchFriends();
        fetchNotifications();
      } catch (err) {
        console.error("Fetch error:", err);
      }
    };

    fetchData();

    // Socket initialization
    socketRef.current = io();
    socketRef.current.on('new-message', (msg: Message) => {
      setMessages(prev => [...prev, msg]);
    });

    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const fetchFeed = async () => {
    try {
      const res = await fetch('/api/feed');
      if (res.ok) setPosts(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchFriends = async () => {
    try {
      const res = await fetch('/api/friends/1');
      if (res.ok) setFriends(await res.json());
    } catch (e) { console.error(e); }
  };

  const fetchNotifications = async () => {
    try {
      const res = await fetch('/api/notifications/1');
      if (res.ok) setNotifications(await res.json());
    } catch (e) { console.error(e); }
  };

  useEffect(() => {
    if (activeServer) {
      fetch(`/api/channels/${activeServer.id}`)
        .then(res => res.json())
        .then(data => {
          setChannels(data);
          if (data.length > 0) setActiveChannel(data[0]);
        })
        .catch(err => console.error(err));
    }
  }, [activeServer]);

  useEffect(() => {
    if (activeChannel) {
      fetch(`/api/messages/${activeChannel.id}`)
        .then(res => res.json())
        .then(setMessages)
        .catch(err => console.error(err));
      
      socketRef.current?.emit('join-channel', activeChannel.id);
    }
  }, [activeChannel]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, aiMessages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeChannel || !user) return;

    socketRef.current?.emit('send-message', {
      channelId: activeChannel.id,
      userId: user.id,
      content: messageInput
    });
    setMessageInput('');
  };

  const handleAiChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim()) return;

    const userMsg = messageInput;
    setAiMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setMessageInput('');
    setAiLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, userId: user?.id })
      });
      const data = await res.json();
      setAiMessages(prev => [...prev, { role: 'ai', content: data.text }]);
    } catch (err) {
      console.error(err);
    } finally {
      setAiLoading(false);
    }
  };

  const handleLike = async (postId: number) => {
    try {
      const res = await fetch(`/api/posts/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 1 })
      });
      if (res.ok) fetchFeed();
    } catch (e) { console.error(e); }
  };

  const handleCreatePost = async (content: string, type: string = 'status') => {
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 1, content, type })
      });
      if (res.ok) {
        fetchFeed();
        if (user) setUser({...user, exp: user.exp + 20});
      }
    } catch (e) { console.error(e); }
  };

  const handleSearch = async (q: string) => {
    setSearchQuery(q);
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await fetch(`/api/search/users?q=${q}`);
      if (res.ok) setSearchResults(await res.json());
    } catch (e) { console.error(e); }
  };

  const sendFriendRequest = async (friendId: number) => {
    try {
      const res = await fetch('/api/friends/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: 1, friendId })
      });
      if (res.ok) alert("Đã gửi lời mời kết bạn!");
    } catch (e) { console.error(e); }
  };

  const acceptFriend = async (friendshipId: number) => {
    try {
      const res = await fetch('/api/friends/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ friendshipId, userId: 1 })
      });
      if (res.ok) {
        fetchFriends();
        fetchNotifications();
      }
    } catch (e) { console.error(e); }
  };

  const updateSettings = async (animeMode: boolean, character: string) => {
    if (!user) return;
    try {
      const res = await fetch('/api/user/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, animeMode, selectedCharacter: character })
      });
      if (res.ok) {
        setUser({ ...user, anime_mode: animeMode ? 1 : 0, selected_character: character });
      }
    } catch (err) {
      console.error(err);
    }
  };

  const CHARACTERS = {
    yukine: { name: "Yukine", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Yukine&mood[]=surprised", color: "from-pink-500 to-rose-600" },
    hiyori: { name: "Hiyori", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Hiyori&mood[]=happy", color: "from-emerald-400 to-teal-500" },
    eirlys: { name: "Eirlys", avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Eirlys&mood[]=serious", color: "from-violet-600 to-purple-900" }
  };

  const activeChar = user?.anime_mode === 1 ? CHARACTERS[user.selected_character as keyof typeof CHARACTERS] : null;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-discord-dark text-gray-100 font-sans">
      {/* Main Sidebar */}
      <div className="flex w-20 flex-col items-center border-r border-black/20 bg-discord-darker py-4 gap-4">
        <div 
          onClick={() => setActiveTab('home')}
          className={cn(
            "group relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-[24px] bg-discord-sidebar transition-all hover:rounded-[16px] hover:bg-discord-blurple",
            activeTab === 'home' && "rounded-[16px] bg-discord-blurple"
          )}
        >
          <Home size={28} className={cn("transition-colors", activeTab === 'home' ? "text-white" : "text-gray-400 group-hover:text-white")} />
          {activeTab === 'home' && <div className="absolute -left-3 h-8 w-1 rounded-r-full bg-white" />}
        </div>
        
        <div className="h-[2px] w-8 rounded-full bg-gray-700/50" />

        {[
          { id: 'feed', icon: LayoutDashboard, label: 'Bảng tin' },
          { id: 'messages', icon: MessageSquare, label: 'Tin nhắn' },
          { id: 'friends', icon: Users, label: 'Bạn bè' },
          { id: 'discover', icon: Compass, label: 'Khám phá' }
        ].map((item) => (
          <div 
            key={item.id}
            onClick={() => setActiveTab(item.id as any)}
            className={cn(
              "group relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-[24px] bg-discord-sidebar transition-all hover:rounded-[16px] hover:bg-discord-blurple",
              activeTab === item.id && "rounded-[16px] bg-discord-blurple"
            )}
            title={item.label}
          >
            <item.icon size={24} className={cn("transition-colors", activeTab === item.id ? "text-white" : "text-gray-400 group-hover:text-white")} />
            {activeTab === item.id && <div className="absolute -left-3 h-8 w-1 rounded-r-full bg-white" />}
          </div>
        ))}

        <div className="mt-auto flex flex-col gap-4">
          <div 
            onClick={() => setShowNotifications(!showNotifications)}
            className="group relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-[24px] bg-discord-sidebar transition-all hover:rounded-[16px] hover:bg-emerald-500"
          >
            <Bell size={24} className="text-gray-400 group-hover:text-white" />
            {notifications.some(n => !n.is_read) && (
              <div className="absolute right-2 top-2 h-3 w-3 rounded-full border-2 border-discord-darker bg-red-500" />
            )}
          </div>
          
          <div 
            onClick={() => setActiveTab('profile')}
            className={cn(
              "group relative flex h-12 w-12 cursor-pointer items-center justify-center rounded-[24px] bg-discord-sidebar transition-all hover:rounded-[16px] hover:bg-discord-blurple overflow-hidden",
              activeTab === 'profile' && "rounded-[16px] ring-2 ring-white"
            )}
          >
            <img src={user?.avatar} className="h-full w-full object-cover" alt="profile" />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden relative">
        {/* Header */}
        <header className="flex h-12 items-center justify-between border-b border-black/20 bg-discord-dark px-4 shadow-sm">
          <div className="flex items-center gap-2 font-bold">
            {activeTab === 'home' && <><Sparkles size={20} className="text-discord-blurple" /> AI Chat Hub</>}
            {activeTab === 'feed' && <><LayoutDashboard size={20} className="text-gray-400" /> Bảng tin cộng đồng</>}
            {activeTab === 'messages' && <><MessageSquare size={20} className="text-gray-400" /> Tin nhắn riêng</>}
            {activeTab === 'friends' && <><Users size={20} className="text-gray-400" /> Bạn bè</>}
            {activeTab === 'discover' && <><Compass size={20} className="text-gray-400" /> Khám phá</>}
            {activeTab === 'profile' && <><UserIcon size={20} className="text-gray-400" /> Hồ sơ cá nhân</>}
          </div>
          
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1 rounded bg-black/20 px-2 py-0.5 text-sm font-medium text-orange-400">
              <Flame size={16} />
              <span>{user?.streak} Ngày liên tiếp</span>
            </div>
            <div className="relative">
              <input 
                type="text" 
                placeholder="Tìm kiếm..." 
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="h-7 w-48 rounded bg-discord-sidebar px-2 text-xs focus:outline-none"
              />
              <Search size={14} className="absolute right-2 top-1.5 text-gray-500" />
              
              {searchResults.length > 0 && (
                <div className="absolute right-0 top-9 z-50 w-64 rounded-lg bg-discord-darker p-2 shadow-xl border border-white/5">
                  {searchResults.map(u => (
                    <div key={u.id} className="flex items-center justify-between p-2 hover:bg-white/5 rounded-md cursor-pointer">
                      <div className="flex items-center gap-2">
                        <img src={u.avatar} className="h-8 w-8 rounded-full" alt="" />
                        <div>
                          <div className="text-sm font-bold">{u.name}</div>
                          <div className="text-[10px] text-gray-400">Cấp độ {u.level}</div>
                        </div>
                      </div>
                      <UserPlus size={16} className="text-discord-blurple hover:scale-110" onClick={() => sendFriendRequest(u.id)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Tab Content */}
        <main className="flex-1 overflow-y-auto custom-scrollbar">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div 
                key="home"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="flex h-full flex-col items-center justify-center p-6"
              >
                <div className="w-full max-w-3xl flex flex-col h-full">
                  <div className="flex-1 overflow-y-auto space-y-4 mb-4 custom-scrollbar pr-2">
                    {aiMessages.length === 0 ? (
                      <div className="flex h-full flex-col items-center justify-center text-center">
                        <div className={cn(
                          "mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br shadow-lg",
                          activeChar ? activeChar.color : "from-discord-blurple to-indigo-600"
                        )}>
                          {activeChar ? (
                            <img src={activeChar.avatar} className="h-20 w-20" alt="" />
                          ) : (
                            <Sparkles size={48} className="text-white" />
                          )}
                        </div>
                        <h2 className="text-2xl font-bold mb-2">Chào mừng, {user?.name}!</h2>
                        <p className="text-gray-400 mb-8">Tôi có thể giúp gì cho việc học của bạn hôm nay?</p>
                        
                        <div className="grid grid-cols-2 gap-3 w-full max-w-lg">
                          {[
                            "Giải thích về lượng tử",
                            "Tóm tắt lịch sử Việt Nam",
                            "Giải bài tập Toán lớp 12",
                            "Luyện nói tiếng Anh"
                          ].map(q => (
                            <button 
                              key={q}
                              onClick={() => {
                                setMessageInput(q);
                              }}
                              className="p-3 rounded-xl bg-discord-sidebar hover:bg-discord-blurple/20 border border-white/5 text-sm text-left transition-all"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      aiMessages.map((msg, i) => (
                        <div key={i} className={cn(
                          "flex gap-4 p-4 rounded-2xl",
                          msg.role === 'user' ? "bg-white/5 ml-12" : "bg-discord-sidebar mr-12 border border-white/5"
                        )}>
                          <div className="h-8 w-8 shrink-0 rounded-full bg-gray-700 overflow-hidden">
                            <img src={msg.role === 'user' ? user?.avatar : (activeChar?.avatar || "https://api.dicebear.com/7.x/bottts/svg?seed=Edu")} alt="" />
                          </div>
                          <div className="flex-1 overflow-hidden">
                            <div className="font-bold text-xs mb-1 text-gray-400">
                              {msg.role === 'user' ? user?.name : (activeChar?.name || "EduVerse AI")}
                            </div>
                            <div className="prose prose-invert prose-sm max-w-none">
                              <Markdown>{msg.content}</Markdown>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  <div className="p-4 bg-discord-sidebar rounded-2xl border border-white/5 shadow-lg">
                    <form onSubmit={handleAiChat} className="flex items-center gap-3">
                      <div className="flex gap-2 mr-2">
                        <button 
                          type="button"
                          onClick={() => setSettingsOpen(true)}
                          className={cn(
                            "p-2 rounded-lg transition-all",
                            user?.anime_mode ? "bg-pink-500/20 text-pink-500" : "bg-gray-700 text-gray-400"
                          )}
                        >
                          <Sparkles size={20} />
                        </button>
                      </div>
                      <input 
                        type="text" 
                        value={messageInput}
                        onChange={(e) => setMessageInput(e.target.value)}
                        placeholder={activeChar ? `Trò chuyện với ${activeChar.name}...` : "Hỏi tôi bất cứ điều gì..."}
                        className="flex-1 bg-transparent focus:outline-none"
                      />
                      <button 
                        type="submit"
                        disabled={aiLoading || !messageInput.trim()}
                        className="p-2 rounded-lg bg-discord-blurple text-white disabled:opacity-50"
                      >
                        <Send size={20} />
                      </button>
                    </form>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'feed' && (
              <motion.div 
                key="feed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="max-w-2xl mx-auto py-8 px-4 space-y-6"
              >
                <div className="bg-discord-sidebar p-4 rounded-2xl border border-white/5">
                  <div className="flex gap-4 mb-4">
                    <img src={user?.avatar} className="h-10 w-10 rounded-full" alt="" />
                    <textarea 
                      placeholder="Bạn đang nghĩ gì?"
                      className="flex-1 bg-transparent resize-none focus:outline-none pt-2"
                      rows={2}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleCreatePost(e.currentTarget.value);
                          e.currentTarget.value = '';
                        }
                      }}
                    />
                  </div>
                  <div className="flex justify-between items-center border-t border-white/5 pt-3">
                    <div className="flex gap-4 text-gray-400">
                      <button className="hover:text-white flex items-center gap-1 text-sm"><ImageIcon size={18} /> Ảnh</button>
                      <button className="hover:text-white flex items-center gap-1 text-sm"><Paperclip size={18} /> File</button>
                      <button className="hover:text-white flex items-center gap-1 text-sm"><Smile size={18} /> Emoji</button>
                    </div>
                    <button className="bg-discord-blurple px-4 py-1.5 rounded-lg font-bold text-sm">Đăng</button>
                  </div>
                </div>

                {posts.map(post => (
                  <div key={post.id} className="bg-discord-sidebar rounded-2xl border border-white/5 overflow-hidden">
                    <div className="p-4">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <img src={post.author_avatar} className="h-10 w-10 rounded-full" alt="" />
                          <div>
                            <div className="font-bold flex items-center gap-2">
                              {post.author_name}
                              <span className="text-[10px] bg-discord-blurple/20 text-discord-blurple px-1.5 rounded">Cấp {post.author_level}</span>
                            </div>
                            <div className="text-xs text-gray-500">{new Date(post.timestamp).toLocaleString()}</div>
                          </div>
                        </div>
                        <MoreHorizontal className="text-gray-500 cursor-pointer" />
                      </div>
                      <p className="text-gray-200 mb-4 whitespace-pre-wrap">{post.content}</p>
                      <div className="flex items-center gap-6 border-t border-white/5 pt-4 text-gray-400">
                        <button 
                          onClick={() => handleLike(post.id)}
                          className="flex items-center gap-2 hover:text-pink-500 transition-colors"
                        >
                          <ThumbsUp size={20} /> {post.likes_count}
                        </button>
                        <button className="flex items-center gap-2 hover:text-discord-blurple transition-colors">
                          <MessageCircle size={20} /> Thảo luận
                        </button>
                        <button className="flex items-center gap-2 hover:text-emerald-500 transition-colors ml-auto">
                          <Share2 size={20} /> Chia sẻ
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}

            {activeTab === 'friends' && (
              <motion.div 
                key="friends"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-6 max-w-4xl mx-auto"
              >
                <div className="flex items-center justify-between mb-8">
                  <h2 className="text-2xl font-bold">Bạn bè ({friends.length})</h2>
                  <div className="flex gap-2">
                    <button className="bg-discord-blurple px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2">
                      <UserPlus size={18} /> Thêm bạn mới
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {friends.map(friend => (
                    <div key={friend.id} className="bg-discord-sidebar p-4 rounded-2xl border border-white/5 flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <img src={friend.avatar} className="h-12 w-12 rounded-full" alt="" />
                          <div className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-discord-sidebar" />
                        </div>
                        <div>
                          <div className="font-bold">{friend.name}</div>
                          <div className="text-xs text-gray-400">Cấp độ {friend.level} • {friend.status === 'accepted' ? 'Bạn bè' : 'Đang chờ'}</div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {friend.status === 'pending' ? (
                          <button 
                            onClick={() => acceptFriend(friend.friendship_id)}
                            className="p-2 rounded-lg bg-emerald-500/20 text-emerald-500 hover:bg-emerald-500 hover:text-white transition-all"
                          >
                            <Check size={20} />
                          </button>
                        ) : (
                          <button className="p-2 rounded-lg bg-white/5 text-gray-400 hover:bg-discord-blurple hover:text-white transition-all">
                            <MessageSquare size={20} />
                          </button>
                        )}
                        <button className="p-2 rounded-lg bg-white/5 text-gray-400 hover:bg-red-500 hover:text-white transition-all">
                          <X size={20} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {activeTab === 'profile' && (
              <motion.div 
                key="profile"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-6 max-w-4xl mx-auto"
              >
                <div className="bg-discord-sidebar rounded-3xl border border-white/5 overflow-hidden mb-8">
                  <div className="h-32 bg-gradient-to-r from-discord-blurple to-indigo-600" />
                  <div className="px-8 pb-8">
                    <div className="relative -mt-12 mb-4 flex items-end justify-between">
                      <img src={user?.avatar} className="h-24 w-24 rounded-3xl border-4 border-discord-sidebar shadow-xl" alt="" />
                      <button className="bg-white/5 px-4 py-2 rounded-lg font-bold text-sm hover:bg-white/10 transition-all">Chỉnh sửa hồ sơ</button>
                    </div>
                    <h1 className="text-3xl font-bold mb-1">{user?.name}</h1>
                    <p className="text-gray-400 mb-6">Học tập là niềm vui! 📚✨</p>
                    
                    <div className="grid grid-cols-3 gap-4">
                      <div className="bg-black/20 p-4 rounded-2xl text-center">
                        <div className="text-2xl font-bold text-discord-blurple">{user?.level}</div>
                        <div className="text-xs text-gray-500 uppercase font-bold">Cấp độ</div>
                      </div>
                      <div className="bg-black/20 p-4 rounded-2xl text-center">
                        <div className="text-2xl font-bold text-orange-400">{user?.streak}</div>
                        <div className="text-xs text-gray-500 uppercase font-bold">Chuỗi ngày</div>
                      </div>
                      <div className="bg-black/20 p-4 rounded-2xl text-center">
                        <div className="text-2xl font-bold text-emerald-400">{friends.length}</div>
                        <div className="text-xs text-gray-500 uppercase font-bold">Bạn bè</div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-2 space-y-6">
                    <h3 className="text-xl font-bold">Hoạt động gần đây</h3>
                    {posts.filter(p => p.user_id === user?.id).map(post => (
                      <div key={post.id} className="bg-discord-sidebar p-4 rounded-2xl border border-white/5">
                        <p className="text-gray-200 mb-2">{post.content}</p>
                        <div className="text-[10px] text-gray-500">{new Date(post.timestamp).toLocaleString()}</div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-6">
                    <h3 className="text-xl font-bold">Thành tích</h3>
                    <div className="grid grid-cols-2 gap-3">
                      {[1,2,3,4].map(i => (
                        <div key={i} className="aspect-square bg-discord-sidebar rounded-2xl border border-white/5 flex items-center justify-center text-3xl grayscale opacity-50">
                          🏆
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Notifications Popover */}
        <AnimatePresence>
          {showNotifications && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="absolute bottom-20 left-4 z-50 w-80 rounded-2xl bg-discord-darker border border-white/10 shadow-2xl overflow-hidden"
            >
              <div className="p-4 border-b border-white/5 font-bold flex justify-between items-center">
                Thông báo
                <button className="text-[10px] text-discord-blurple">Đánh dấu đã đọc</button>
              </div>
              <div className="max-h-96 overflow-y-auto custom-scrollbar">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-gray-500 text-sm">Không có thông báo mới</div>
                ) : (
                  notifications.map(n => (
                    <div key={n.id} className={cn("p-4 border-b border-white/5 flex gap-3 hover:bg-white/5 cursor-pointer", !n.is_read && "bg-discord-blurple/5")}>
                      <img src={n.from_user_avatar} className="h-10 w-10 rounded-full" alt="" />
                      <div>
                        <div className="text-sm"><span className="font-bold">{n.from_user_name}</span> {n.content}</div>
                        <div className="text-[10px] text-gray-500 mt-1">{new Date(n.created_at).toLocaleTimeString()}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md overflow-hidden rounded-3xl bg-discord-dark shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-white/5 p-4">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Settings className="text-gray-400" />
                  Cài đặt người dùng
                </h2>
                <button onClick={() => setSettingsOpen(false)} className="text-gray-400 hover:text-white">
                  <Plus className="rotate-45" />
                </button>
              </div>
              
              <div className="p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold">Chế độ Anime AI</div>
                    <div className="text-xs text-gray-400">Bật nhập vai nhân vật cho Gia sư AI</div>
                  </div>
                  <button 
                    onClick={() => updateSettings(!user?.anime_mode, user?.selected_character || 'yukine')}
                    className={cn(
                      "h-6 w-11 rounded-full p-1 transition-colors duration-200",
                      user?.anime_mode ? "bg-emerald-500" : "bg-gray-600"
                    )}
                  >
                    <div className={cn(
                      "h-4 w-4 rounded-full bg-white transition-transform duration-200",
                      user?.anime_mode ? "translate-x-5" : "translate-x-0"
                    )} />
                  </button>
                </div>

                {user?.anime_mode === 1 && (
                  <div className="space-y-3 animate-in fade-in slide-in-from-top-2">
                    <div className="text-xs font-bold uppercase text-gray-400">Chọn nhân vật AI</div>
                    <div className="grid gap-2">
                      {Object.entries(CHARACTERS).map(([id, char]) => (
                        <div 
                          key={id}
                          onClick={() => updateSettings(true, id)}
                          className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition-all",
                            user.selected_character === id 
                              ? "border-discord-blurple bg-discord-blurple/10" 
                              : "border-white/5 bg-black/20 hover:bg-black/40"
                          )}
                        >
                          <img src={char.avatar} className="h-10 w-10 rounded-full bg-white/5" alt={char.name} />
                          <div className="flex-1">
                            <div className="font-bold">{char.name}</div>
                            <div className="text-[10px] text-gray-400">
                              {id === 'yukine' ? 'Tsundere • Thông minh • Lạnh lùng' : id === 'hiyori' ? 'Năng động • Đáng yêu • Tinh nghịch' : 'Bí ẩn • Công chúa • Hư vô'}
                            </div>
                          </div>
                          {user.selected_character === id && <Sparkles size={16} className="text-discord-blurple" />}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-discord-darker p-4 text-center">
                <button 
                  onClick={() => setSettingsOpen(false)}
                  className="rounded-lg bg-discord-blurple px-6 py-2 font-bold text-white hover:opacity-90"
                >
                  Xong
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
