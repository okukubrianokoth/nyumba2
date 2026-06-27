import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Send, Search, ArrowLeft, CheckCheck } from 'lucide-react';
import { messagesAPI } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { AvatarInitials } from '../components/ui';
import { formatDistanceToNow, format, isToday } from 'date-fns';

function formatMsgTime(date) {
  const d = new Date(date);
  if (isToday(d)) return format(d, 'HH:mm');
  return format(d, 'dd MMM');
}

export default function MessagesPage() {
  const { convId }   = useParams();
  const navigate     = useNavigate();
  const { user }     = useAuth();
  const { socket }   = useSocket();
  const queryClient  = useQueryClient();
  const bottomRef    = useRef(null);
  const inputRef     = useRef(null);

  const [search,  setSearch]  = useState('');
  const [text,    setText]    = useState('');
  const [typing,  setTyping]  = useState({});
  const [messages, setMessages] = useState([]);
  const typingTimer = useRef(null);

  // Conversations list
  const { data: convData } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => messagesAPI.conversations(),
    select: (res) => res.data.data.conversations,
    refetchInterval: 15000,
  });
  const conversations = convData || [];

  // Active conversation messages
  const { data: msgData } = useQuery({
    queryKey: ['messages', convId],
    queryFn: () => messagesAPI.getMessages(convId),
    select: (res) => res.data.data,
    enabled: !!convId,
    onSuccess: (d) => {
      setMessages(d.messages || []);
      queryClient.invalidateQueries(['conversations']);
    },
  });

  const activeConv = msgData?.conversation;

  // Socket: join room, listen for messages
  useEffect(() => {
    if (!socket || !convId) return;
    socket.emit('conv:join', convId);
    const handleNew = (msg) => setMessages(prev => [...prev, msg]);
    const handleTyping = ({ userId: uid, name, isTyping: t }) => {
      if (uid !== user?.id) setTyping(prev => ({ ...prev, [uid]: t ? name : null }));
    };
    socket.on('msg:new', handleNew);
    socket.on('msg:typing', handleTyping);
    socket.emit('msg:read', { convId });
    return () => {
      socket.off('msg:new', handleNew);
      socket.off('msg:typing', handleTyping);
      socket.emit('conv:leave', convId);
    };
  }, [socket, convId, user?.id]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior:'smooth' }); }, [messages]);

  const sendMutation = useMutation({
    mutationFn: () => messagesAPI.send(convId, { body: text }),
    onSuccess: ({ data }) => {
      setMessages(prev => [...prev, { ...data.data.message, sender_name: user?.full_name }]);
      setText('');
      queryClient.invalidateQueries(['conversations']);
    },
  });

  const handleSend = (e) => {
    e?.preventDefault();
    if (!text.trim() || sendMutation.isPending) return;
    sendMutation.mutate();
    socket?.emit('msg:typing', { convId, isTyping: false });
  };

  const handleTypingChange = (e) => {
    setText(e.target.value);
    socket?.emit('msg:typing', { convId, isTyping: true });
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => socket?.emit('msg:typing', { convId, isTyping: false }), 1500);
  };

  const filteredConvs = conversations.filter(c =>
    !search || [c.tenant_name, c.landlord_name, c.property_title].some(s => s?.toLowerCase().includes(search.toLowerCase()))
  );

  const otherName = (c) => user?.role === 'landlord' ? c?.tenant_name : c?.landlord_name;

  return (
    <div className="page" style={{ height:'calc(100vh - 72px)', display:'flex', overflow:'hidden' }}>

      {/* ── SIDEBAR ── */}
      <div style={{ width:320, flexShrink:0, borderRight:'1px solid var(--cream-dk)', display:'flex', flexDirection:'column', background:'white' }}>
        <div style={{ padding:'20px 20px 14px', borderBottom:'1px solid var(--cream-dk)' }}>
          <h2 style={{ fontFamily:"'Playfair Display',serif", fontSize:'1.2rem', fontWeight:700, color:'var(--earth)', marginBottom:12 }}>Messages</h2>
          <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 12px', background:'var(--cream)', borderRadius:9 }}>
            <Search size={15} color="var(--text-muted)" />
            <input type="text" placeholder="Search conversations…" value={search} onChange={(e) => setSearch(e.target.value)}
              style={{ border:'none', background:'transparent', outline:'none', fontSize:'0.875rem', color:'var(--text)', width:'100%', fontFamily:'inherit' }} />
          </div>
        </div>

        <div style={{ flex:1, overflowY:'auto' }}>
          {filteredConvs.length === 0 ? (
            <div className="empty-state" style={{ padding:'48px 20px' }}>
              <div className="icon"></div>
              <h3 style={{ fontSize:'1rem' }}>No conversations yet</h3>
              <p style={{ fontSize:'0.82rem' }}>Send a message from any property listing</p>
            </div>
          ) : filteredConvs.map((c) => {
            const unread = parseInt(c.unread_count) || 0;
            const isActive = c.id === convId;
            return (
              <div key={c.id} onClick={() => navigate(`/messages/${c.id}`)}
                style={{ padding:'14px 20px', cursor:'pointer', transition:'background 0.15s', borderBottom:'1px solid var(--cream-dk)',
                  background: isActive ? 'rgba(196,85,42,0.06)' : unread > 0 ? 'rgba(196,85,42,0.03)' : 'transparent',
                  borderLeft: isActive ? '3px solid var(--terracotta)' : '3px solid transparent',
                }}
                onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.background='var(--cream)'; }}
                onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.background= unread > 0 ? 'rgba(196,85,42,0.03)' : 'transparent'; }}
              >
                <div style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
                  <AvatarInitials name={otherName(c)} size="md" />
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'baseline' }}>
                      <span style={{ fontWeight: unread > 0 ? 700 : 600, color:'var(--earth)', fontSize:'0.9rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                        {otherName(c)}
                      </span>
                      {c.last_message_at && (
                        <span style={{ fontSize:'0.7rem', color:'var(--text-muted)', flexShrink:0, marginLeft:6 }}>
                          {formatMsgTime(c.last_message_at)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize:'0.75rem', color:'var(--text-muted)', marginTop:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {c.property_title}
                    </div>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginTop:3 }}>
                      <span style={{ fontSize:'0.78rem', color: unread > 0 ? 'var(--earth)' : 'var(--text-muted)', fontWeight: unread > 0 ? 600 : 400, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', flex:1 }}>
                        {c.last_message || 'No messages yet'}
                      </span>
                      {unread > 0 && (
                        <span style={{ background:'var(--terracotta)', color:'white', borderRadius:'50%', width:20, height:20, fontSize:'0.65rem', fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, marginLeft:6 }}>
                          {unread > 9 ? '9+' : unread}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── CHAT AREA ── */}
      {convId && activeConv ? (
        <div style={{ flex:1, display:'flex', flexDirection:'column', background:'var(--white)', minWidth:0 }}>
          {/* Chat header */}
          <div style={{ padding:'16px 24px', borderBottom:'1px solid var(--cream-dk)', background:'white', display:'flex', alignItems:'center', gap:14 }}>
            <button onClick={() => navigate('/messages')} style={{ display:'none', background:'none', border:'none', cursor:'pointer', padding:4 }} className="back-btn">
              <ArrowLeft size={20} />
            </button>
            <AvatarInitials name={otherName(activeConv)} size="md" />
            <div style={{ flex:1 }}>
              <div style={{ fontWeight:700, color:'var(--earth)', fontSize:'0.95rem' }}>{otherName(activeConv)}</div>
              <Link to={`/property/${activeConv.property_id}`}
                style={{ fontSize:'0.75rem', color:'var(--text-muted)', textDecoration:'none', display:'flex', alignItems:'center', gap:4 }}
                onMouseEnter={(e) => e.currentTarget.style.color='var(--terracotta)'}
                onMouseLeave={(e) => e.currentTarget.style.color='var(--text-muted)'}>
                {activeConv.property_title} · KSh {Number(activeConv.rent_amount).toLocaleString()}/mo
              </Link>
            </div>
            <Link to={`/property/${activeConv.property_id}`}
              style={{ padding:'7px 16px', border:'1.5px solid var(--border)', borderRadius:8, fontSize:'0.78rem', fontWeight:600, color:'var(--text-muted)', textDecoration:'none', transition:'all 0.2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor='var(--terracotta)'; e.currentTarget.style.color='var(--terracotta)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor='var(--border)'; e.currentTarget.style.color='var(--text-muted)'; }}>
              View Property
            </Link>
          </div>

          {/* Messages */}
          <div style={{ flex:1, overflowY:'auto', padding:'24px', display:'flex', flexDirection:'column', gap:12 }}>
            {messages.map((msg, idx) => {
              const isMine = msg.sender_id === user?.id;
              const showDate = idx === 0 || new Date(msg.created_at).toDateString() !== new Date(messages[idx-1].created_at).toDateString();
              return (
                <React.Fragment key={msg.id}>
                  {showDate && (
                    <div style={{ textAlign:'center', margin:'8px 0' }}>
                      <span style={{ fontSize:'0.72rem', background:'var(--cream)', color:'var(--text-muted)', padding:'4px 12px', borderRadius:20, fontWeight:600 }}>
                        {isToday(new Date(msg.created_at)) ? 'Today' : format(new Date(msg.created_at), 'EEEE, MMMM d')}
                      </span>
                    </div>
                  )}
                  <div style={{ display:'flex', justifyContent: isMine ? 'flex-end' : 'flex-start', gap:10, alignItems:'flex-end' }}>
                    {!isMine && <AvatarInitials name={msg.sender_name} size="sm" />}
                    <div style={{
                      maxWidth:'70%', padding:'10px 14px', borderRadius: isMine ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                      background: isMine ? 'var(--terracotta)' : 'white',
                      color: isMine ? 'white' : 'var(--text)',
                      boxShadow: '0 1px 4px rgba(26,18,8,0.06)',
                      border: isMine ? 'none' : '1px solid var(--cream-dk)',
                    }}>
                      <p style={{ fontSize:'0.9rem', lineHeight:1.6, margin:0, wordBreak:'break-word' }}>{msg.body}</p>
                      <div style={{ display:'flex', justifyContent:'flex-end', alignItems:'center', gap:4, marginTop:4 }}>
                        <span style={{ fontSize:'0.65rem', opacity:0.7 }}>{format(new Date(msg.created_at), 'HH:mm')}</span>
                        {isMine && <CheckCheck size={12} style={{ opacity:0.7 }} />}
                      </div>
                    </div>
                    {isMine && <AvatarInitials name={user?.full_name} src={user?.avatar_url} size="sm" />}
                  </div>
                </React.Fragment>
              );
            })}

            {/* Typing indicator */}
            {Object.entries(typing).some(([,v]) => v) && (
              <div style={{ display:'flex', gap:10, alignItems:'flex-end' }}>
                <div style={{ padding:'10px 16px', background:'white', borderRadius:'16px 16px 16px 4px', border:'1px solid var(--cream-dk)', boxShadow:'0 1px 4px rgba(26,18,8,0.06)' }}>
                  <div style={{ display:'flex', gap:4, alignItems:'center', height:18 }}>
                    {[0,1,2].map(i => (
                      <div key={i} style={{ width:7, height:7, borderRadius:'50%', background:'var(--text-muted)', animation:`pulse 1.2s ease ${i*0.2}s infinite` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSend} style={{ padding:'16px 24px', borderTop:'1px solid var(--cream-dk)', background:'white', display:'flex', gap:10, alignItems:'flex-end' }}>
            <div style={{ flex:1, background:'var(--cream)', borderRadius:12, padding:'10px 16px', border:'1.5px solid var(--cream-dk)', transition:'border-color 0.2s' }}>
              <textarea
                ref={inputRef}
                placeholder="Type your message…"
                value={text}
                onChange={handleTypingChange}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) handleSend(e); }}
                rows={1}
                style={{ width:'100%', border:'none', background:'transparent', outline:'none', resize:'none', fontSize:'0.95rem', fontFamily:'inherit', color:'var(--text)', maxHeight:120 }}
              />
            </div>
            <button type="submit" disabled={!text.trim() || sendMutation.isPending}
              style={{ width:44, height:44, borderRadius:12, background:'var(--terracotta)', border:'none', cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', transition:'all 0.2s', opacity: !text.trim() ? 0.5 : 1 }}
              onMouseEnter={(e) => { if (text.trim()) e.currentTarget.style.background='var(--terracotta-lt)'; }}
              onMouseLeave={(e) => e.currentTarget.style.background='var(--terracotta)'}>
              <Send size={18} color="white" />
            </button>
          </form>
        </div>
      ) : (
        <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center' }}>
          <div className="empty-state">
            <div className="icon"></div>
            <h3>Select a conversation</h3>
            <p>Choose a conversation from the list to start chatting</p>
            <Link to="/browse" style={{ marginTop:20, display:'inline-block', padding:'10px 24px', background:'var(--terracotta)', color:'white', borderRadius:9, fontWeight:600 }}>Browse Homes</Link>
          </div>
        </div>
      )}
    </div>
  );
}
