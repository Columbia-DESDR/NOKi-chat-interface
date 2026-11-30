import React, { useState, useEffect, useRef } from 'react';
import {
  ChatContainer,
  LogoContainer,
  ChatBody,
  ChatBubble,
  Timestamp,
  ChatInput,
  Input,
  SendButton,
  FullScreenWrapper
} from './styles';
import { Global } from '@emotion/react';
import { globalStyles } from './styles';
import { axiosInstance } from '../../config/http';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import iriLogo from "../../assests/IRI_logo.jpg";
import columbiaLogo from "../../assests/columbia_logo.png";

// Returns a stable per-browser id, creating one on first visit.
const getUserId = () => {
  const newId = () =>
    'user_' + (window.crypto?.randomUUID?.() ?? `${Date.now()}_${Math.random().toString(36).slice(2)}`);
  try {
    let id = localStorage.getItem('userId');
    if (!id) {
      id = newId();
      localStorage.setItem('userId', id);
    }
    return id;
  } catch (e) {
    // Storage blocked (e.g. private mode): fall back to a per-tab id.
    return newId();
  }
};

const ChatUI = ({ chat, multiplayer = false }) => {
  // With `multiplayer` (the /chat/multiplayer route), several players can share
  // this tab (e.g. a live demo): each has its own id, and the backend keeps a
  // separate game for each id. Plain /chat is always a single player.
  const [players, setPlayers] = useState(() => [getUserId()]);
  const [userId, setUserId] = useState(players[0]);
  const [chats, setChats] = useState(() => ({ [players[0]]: chat || [] }));
  const messages = chats[userId];
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const chatBodyRef = useRef(null);

  const addPlayer = () => {
    const id = `demo_player_${players.length + 1}_${Date.now()}`;
    setPlayers((prev) => [...prev, id]);
    setChats((prev) => ({ ...prev, [id]: [] }));
    setUserId(id);
  };

  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || sending) return;

    // Remember who sent this, so the reply lands in their chat even if the
    // player is switched while waiting.
    const id = userId;
    const addMessages = (newMessages) =>
      setChats((prev) => ({ ...prev, [id]: [...(prev[id] || []), ...newMessages] }));

    addMessages([{ text, sender: 'user', timestamp: new Date().toLocaleTimeString() }]);
    setInput('');
    setSending(true);

    try {
      const response = await axiosInstance.get('/chat', {
        params: { message: text, user_id: id },
      });

      if (response.data && response.data.response != null) {
        // The backend may reply with a single string or an array of them;
        // give each string its own bubble.
        const replies = [].concat(response.data.response);
        const timestamp = new Date().toLocaleTimeString();
        addMessages(replies.map((reply) => ({ text: reply, sender: 'ai', timestamp })));
      } else {
        toast.error("Failed to get a response.");
      }
    } catch (error) {
      toast.error("Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

    return (
      <FullScreenWrapper>
        <ChatContainer>
          <Global styles={globalStyles} />
          <ToastContainer position="top-center" />
          <LogoContainer>
            <img src={iriLogo} alt="IRI Logo" />
            <h3>Chat Interface</h3>
            {multiplayer && (
              <div>
                <select value={userId} onChange={(e) => setUserId(e.target.value)}>
                  {players.map((id, i) => (
                    <option key={id} value={id}>Player {i + 1}</option>
                  ))}
                </select>
                <button onClick={addPlayer}>+ New player</button>
              </div>
            )}
            <img src={columbiaLogo} alt="Columbia Logo" />
          </LogoContainer>
          <ChatBody ref={chatBodyRef}>
            {messages.map((msg, index) => (
              <ChatBubble key={index} sender={msg.sender}>
                <p>{msg.text}</p>
                <Timestamp>{msg.timestamp}</Timestamp>
              </ChatBubble>
            ))}
          </ChatBody>
          <ChatInput>
            <Input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message..."
              onKeyDown={(e) => {
                // Ignore Enter while an IME is composing (e.g. CJK input).
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) sendMessage();
              }}
            />
            <SendButton onClick={sendMessage} disabled={sending}>
              {sending ? 'Sending…' : 'Send'}
            </SendButton>
          </ChatInput>
        </ChatContainer>
      </FullScreenWrapper>
    );
  };

export default ChatUI;
