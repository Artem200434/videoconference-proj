# Multi-Monitor Video Conference System

**Open-source WebRTC-based video conferencing solution for connecting a physical conference room with remote participants.**

**Conference room setup showing 4 monitors/screens arranged on wall**
![conference-room-setup](https://github.com/user-attachments/assets/9ffbee7b-af72-4e2a-9a31-3dd72e6e3c76)

## Overview

This system connects 4 PCs in a conference room with up to 3 remote participants using WebRTC peer-to-peer technology.

### System Components

- **3 Terminal PCs** - Each with camera and microphone for remote participants
- **1 Display PC** - Dedicated for presentations and screen sharing
- **WebRTC P2P** - Direct peer-to-peer connections for low latency
- **Socket.IO** - Signaling server for room management

### Architecture Diagram
```
Conference Room              Remote Participants
┌─────────────┐               ┌─────────────┐
│ Terminal 1  │◄──────P2P────►│  Remote 1   │
│ (Pos 1)     │               └──────┬──────┘
└─────────────┘                      │
       │ Mesh                        
┌─────────────┐                      │
│ Terminal 2  │◄──────P2P────►┌─────┴──────┐
│ (Pos 2)     │               │  Remote 2   │
└─────────────┘               └──────┬──────┘
       │ Mesh                        
┌─────────────┐                      │
│ Terminal 3  │◄──────P2P────►┌─────┴──────┐
│ (Pos 3)     │               │  Remote 3   │
└─────────────┘               └─────────────┘

┌─────────────┐
│ Display     │  ◄─── Receives ALL screen shares
│ (Pos 4)     │      (No camera/mic)
└─────────────┘
```

**[INSERT DIAGRAM: system-architecture-simple.png]**

## 🚀 Quick Start

### 1. Install Dependencies
```bash
# Clone repository
git clone 
cd videoconference-proj

# Install server
cd server
npm install

# Install client
cd ../client
npm install
```

### 2. Start Server
```bash
cd server
npm run dev
```

Servers start on:
- **Socket.IO**: `http://localhost:3001`
- **PeerJS**: `http://localhost:3002`

### 3. Start Client
```bash
cd client
npm start
```

Client opens at: `http://localhost:3000`

### 4. Test Locally

1. Open multiple browser tabs at `http://localhost:3000`
2. Each tab: Enter username + same Room ID
3. Click "Join Room"
4. Allow camera/microphone permissions

**[INSERT SCREENSHOT: Multiple tabs showing connected users]**

## 🎯 Key Features

- ✅ **Multi-user video conferencing** - See all participants simultaneously
- ✅ **Screen sharing** - Any participant can share their screen
- ✅ **Media controls** - Toggle camera/microphone on/off
- ✅ **Adaptive grid layout** - Automatic video tile arrangement
- ✅ **Real-time communication** - Low-latency P2P connections

**[INSERT SCREENSHOT: Interface showing video grid and controls]**

## 🛠️ Technology Stack

**Frontend:**
- React 18 + TypeScript
- Redux + Redux-Saga (state management)
- PeerJS (WebRTC abstraction)
- Socket.IO Client (signaling)

**Backend:**
- Node.js + Express
- Socket.IO Server (Port 3001)
- PeerJS Server (Port 3002)
- TypeScript

## 📁 Project Structure
```
video-conference-system/
├── client/                 # Frontend application
│   ├── src/
│   │   ├── components/     # React UI components
│   │   ├── ducks/          # Redux modules
│   │   ├── services/       # Socket.IO + PeerJS
│   │   └── types/          # TypeScript types
│   └── webpack.config.js
│
├── server/                 # Backend server
│   └── src/
│       ├── index.ts        # Server entry point
│       ├── types.ts
│       └── handlers/       # Event handlers
│
└── docs/                   # Documentation
    ├── ARCHITECTURE.md     # System architecture
    ├── FLOW.md            # Process flows
    ├── DEPLOYMENT.md      # Deployment guide
    └── TROUBLESHOOTING.md # Common issues
```

## User Controls

**[INSERT SCREENSHOT: Control panel buttons]**

- **📹 Camera** - Toggle video on/off
- **🎤 Microphone** - Toggle audio on/off
- **🖥️ Share Screen** - Start screen sharing
- **🛑 Stop Sharing** - End screen share
- **🚪 Leave Room** - Exit conference

## Documentation

- **[ARCHITECTURE.md](./ARCHITECTURE.md)** - Detailed system design and patterns
- **[FLOW.md](./FLOW.md)** - Step-by-step process descriptions
- **[DEPLOYMENT.md](./DEPLOYMENT.md)** - Local network and Internet deployment
- **[TROUBLESHOOTING.md](./TROUBLESHOOTING.md)** - Solutions to common problems

## Browser Requirements

- **Chrome/Edge 90+** (recommended)
- **Firefox 88+**
- **Safari 14+**

Required permissions:
- Camera access
- Microphone access
- Screen capture (for sharing)

## Current Limitations

1. **No authentication** - Anyone with Room ID can join
2. **HTTP only** - No HTTPS encryption (development mode)
3. **Single screen share** - Only one user at a time
4. **P2P scalability** - Best performance with < 10 participants
5. **No TURN server** - May not work through strict firewalls

## Next Steps

1. **Local testing**: See [Quick Start](#quick-start) above
2. **Network deployment**: Read [DEPLOYMENT.md](./DEPLOYMENT.md)
3. **Understanding architecture**: Read [ARCHITECTURE.md](./ARCHITECTURE.md)
4. **Troubleshooting**: Check [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)

## License

MIT License - Academic project, free to use.
