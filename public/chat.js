// client-side logic
(async ()=>{
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user')||'null');
  if (!token || !user) return location.href = '/login.html';

  document.getElementById('userInfo').innerText = user.displayName || user.username;
  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    location.href = '/login.html';
  });

  // fetch recent messages
  const q = await fetch('/api/messages?limit=100', {
    headers: { Authorization: 'Bearer ' + token }
  });
  const msgs = q.ok ? await q.json() : [];
  const messagesEl = document.getElementById('messages');

const renderMessage = (m) => {
  const div = document.createElement('div');
  const isSelf = m.from && (m.from._id === user.id || m.from.id === user.id);
  div.className = 'message ' + (isSelf ? 'self' : 'other');
  
  const name = m.from ? (m.from.displayName || m.from.username) : 'Unknown';
  
  // Only show time (HH:MM)
  const time = new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  
  div.innerHTML = `
    <strong>${name}</strong>
    <div>${m.text}</div>
    <small class="msg-time">${time}</small>
  `;
  
  messagesEl.appendChild(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
};


  msgs.forEach(renderMessage);

  // connect socket.io with auth
  const socket = io({
    auth: { token: 'Bearer ' + token }
  });

  socket.on('connect_error', (err) => {
    console.error('Socket error', err.message);
    if (err.message === 'unauthorized') {
      alert('Session expired. Please login again.');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      location.href = '/login.html';
    }
  });

  socket.on('message:new', (m) => {
    renderMessage(m);
  });

  socket.on('user:joined', (u) => {
    const info = document.createElement('div');
    info.className = 'message other';
    info.innerHTML = `<em>${u.displayName || u.username} joined</em>`;
    messagesEl.appendChild(info);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });

  // send message
  document.getElementById('msgForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('msgInput');
    const text = input.value.trim();
    if (!text) return;
    socket.emit('message:create', { text, room: 'main' }, (ack) => {
      // optional ack
    });
    input.value = '';
  });
})();
