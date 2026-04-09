import { useState, useEffect, useRef } from 'react';

const MAX_MESSAGES = 50;
const DISPLAY_TIME = 5000; // ms per message

export default function AnnouncerBar({ messages }) {
  const [displayIdx, setDisplayIdx] = useState(0);
  const allMessages = useRef([]);

  // Append new messages
  useEffect(() => {
    if (!messages || messages.length === 0) return;
    for (const msg of messages) {
      allMessages.current.push({ text: msg, time: Date.now() });
    }
    // Keep only recent
    if (allMessages.current.length > MAX_MESSAGES) {
      allMessages.current = allMessages.current.slice(-MAX_MESSAGES);
    }
    // Jump to latest
    setDisplayIdx(allMessages.current.length - 1);
  }, [messages]);

  // Cycle through messages
  useEffect(() => {
    if (allMessages.current.length === 0) return;
    const timer = setInterval(() => {
      setDisplayIdx(prev => {
        if (prev >= allMessages.current.length - 1) return prev;
        return prev + 1;
      });
    }, DISPLAY_TIME);
    return () => clearInterval(timer);
  }, []);

  const current = allMessages.current[displayIdx];

  return (
    <div style={{
      height: '50px',
      background: 'rgba(13, 13, 26, 0.95)',
      borderTop: '3px solid #e94560',
      display: 'flex',
      alignItems: 'center',
      padding: '0 20px',
      overflow: 'hidden',
    }}>
      <div style={{
        color: '#e94560',
        fontWeight: 'bold',
        fontSize: '12px',
        marginRight: '16px',
        whiteSpace: 'nowrap',
        fontFamily: '"Courier New", monospace',
      }}>
        ▶ LIVE
      </div>

      <div style={{
        flex: 1,
        fontSize: '16px',
        fontWeight: 'bold',
        color: '#fff',
        fontFamily: '"Courier New", monospace',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        animation: current ? 'slideIn 0.3s ease-out' : 'none',
      }}>
        {current ? current.text : 'Waiting for action...'}
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
