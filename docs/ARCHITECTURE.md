# System Architecture

## Overview

The system uses a **three-tier architecture** with clear separation between UI, business logic, and communication layers.
```
┌─────────────────────────────────────────────┐
│            CLIENT (React)                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐ │
│  │Components│◄─│  Redux   │◄─│ Services │ │
│  │  (View)  │  │ (State)  │  │ (WebRTC) │ │
│  └──────────┘  └──────────┘  └──────────┘ │
└─────────────────────────────────────────────┘
                    ↕ ↕
        ┌───────────┴─┴──────────┐
        │  WebSocket (Socket.IO) │
        │  WebRTC (PeerJS)       │
        └───────────┬─┬───────────┘
                    ↕ ↕
┌─────────────────────────────────────────────┐
│           SERVER (Node.js)                  │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐ │
│  │Socket.IO │  │  PeerJS  │  │   Room   │ │
│  │(Port     │  │(Port     │  │Management│ │
│  │ 3001)    │  │ 3002)    │  │          │ │
│  └──────────┘  └──────────┘  └──────────┘ │
└─────────────────────────────────────────────┘
```

![Three-Tier Architecture](./images/three-tier-architecture.png)

## Why Two Ports?

**Problem**: PeerJS and Socket.IO conflict on WebSocket upgrade when using same port.

**Solution**: Separate servers:
- **Port 3001**: Socket.IO (room management, user presence)
- **Port 3002**: PeerJS (WebRTC signaling)

## Connection Topology

### WebRTC P2P Mesh
```
Conference Room                Remote Participants
┌─────────────┐               ┌─────────────┐
│   PC #1     │◄──────P2P────►│  Remote 1   │
└─────────────┘               └──────┬──────┘
                                     │
┌─────────────┐                      │ Mesh
│   PC #2     │◄──────P2P────►┌─────┴──────┐
└─────────────┘               │  Remote 2   │
                              └──────┬──────┘
┌─────────────┐                      │ Mesh
│   PC #3     │◄──────P2P────►┌─────┴──────┐
└─────────────┘               │  Remote 3   │
                              └─────────────┘
┌─────────────┐
│ PC #4 (Display) │  Receives screen share
└─────────────┘
```

![WebRTC Topology](./images/webrtc-topology.png)

### Connection Count

For 3 terminals + 3 remote participants:

1. **Terminal ↔ Remote**: 3 P2P pairs
2. **Remote ↔ Remote**: 3 mesh pairs

**Total**: 6 WebRTC connections

## Data Flow

### 1. Signaling (Socket.IO)

Socket.IO handles **metadata only** - room state, presence, coordination.
```
User A              Server              User B
  │                   │                   │
  ├─join-room────────►│                   │
  │                   ├─user-joined──────►│
  │◄─get-room-users──┤                   │
  │                   │                   │
```

![Signaling Flow](./images/signaling-flow.png)

**Key Events:**

| Event | Direction | Purpose |
|-------|-----------|---------|
| `join-room` | Client → Server | Join room |
| `user-joined` | Server → Clients | New user notification |
| `user-left` | Server → Clients | User exit notification |
| `start-screen-share` | Client → Server | Initiate sharing |
| `screen-share-started` | Server → Clients | Broadcast sharing |

### 2. Media (WebRTC)

WebRTC handles **actual media** - video/audio streams flow peer-to-peer.
```
User A                              User B
  │                                   │
  ├─call(userId, stream)─────────────►│
  │                                   ├─answer(stream)
  │◄──────on('stream')────────────────┤
```

![Media Flow](./images/media-flow.png)

**Stream Types:**

1. **Camera Stream** - Bidirectional (getUserMedia)
2. **Screen Stream** - Unidirectional (getDisplayMedia)

## Redux State Structure
```typescript
{
  room: {
    roomId: string | null,
    userId: string | null,
    users: {
      [userId: string]: {
        id: string,
        cameraStream: MediaStream | null,
        screenStream: MediaStream | null
      }
    },
    isJoined: boolean
  },

  media: {
    localStream: MediaStream | null,
    isCameraOn: boolean,
    isMicOn: boolean
  },

  screen: {
    localScreenStream: MediaStream | null,
    isSharing: boolean,
    sharingUserId: string | null
  },

  ui: {
    fullscreenUserId: string | null,
    fullscreenStream: MediaStream | null
  }
}
```

## Component Architecture

### Hierarchy
```
App (Container)
├── VideoGrid
│   ├── VideoTile (Local camera)
│   ├── VideoTile (Local screen)
│   ├── VideoTile (Remote 1 camera)
│   └── VideoTile (Remote 1 screen)
├── Controls
│   ├── CameraButton
│   ├── MicButton
│   ├── ScreenShareButton
│   └── LeaveButton
└── FullscreenVideo (Overlay)
```

![Component Hierarchy](./images/component-hierarchy.png)

### Grid Layout Algorithm
```typescript
const gridColumns = Math.ceil(Math.sqrt(totalVideos));
```

Examples:
- 1-4 videos → 2×2 grid
- 5-9 videos → 3×3 grid
- 10-16 videos → 4×4 grid

## Redux-Saga Pattern

**Critical Pattern**: Use `fork` for background tasks, not `call`.
```typescript
function* handleStartCamera() {
  // Get camera stream
  const stream = yield call(getUserMedia);
  
  // Save to state
  yield put(startCameraSuccess(stream));
  
  // Background task (non-blocking)
  yield fork(handleIncomingCalls);  // ✅ CORRECT
  
  // This executes immediately
  yield call(callExistingUsers, stream);
}
```

![Saga Flow](./images/saga-flow.png)

**Why this matters:**
```typescript
// ❌ WRONG - blocks execution
yield call(handleIncomingCalls);
yield call(callExistingUsers, stream); // Never reached!

// ✅ CORRECT - non-blocking
yield fork(handleIncomingCalls);
yield call(callExistingUsers, stream); // Executes!
```

`handleIncomingCalls` contains an infinite loop (`while(true)`), so using `call` would block forever. Using `fork` runs it in the background.

## Service Layer

Services encapsulate external system interactions:
```
client/src/services/
├── socket.ts     # Socket.IO connection management
└── peer.ts       # PeerJS connection management
```

### socket.ts - Socket.IO Service

**Responsibilities:**
- Establish WebSocket connection
- Handle reconnection logic
- Emit/listen to room events
- Provide connection status

**Key Methods:**
```typescript
connect(): Socket
disconnect(): void
emit(event: string, ...args): void
on(event: string, callback): void
```

### peer.ts - PeerJS Service

**Responsibilities:**
- Initialize PeerJS client
- Manage peer connections
- Handle incoming calls
- Place outgoing calls

**Key Methods:**
```typescript
initialize(userId: string): Promise<void>
callPeer(userId: string, stream: MediaStream, type: 'camera' | 'screen'): MediaConnection
destroy(): void
```

## Duck Pattern Organization

Code organized using **Duck Pattern** - each module contains actions, reducer, and sagas:
```
client/src/ducks/
├── room.ts      # Room management
├── media.ts     # Camera/microphone
├── screen.ts    # Screen sharing
└── ui.ts        # UI state
```

**Benefits:**
- Related code stays together
- Easy to find all logic for a feature
- Scalable and maintainable

**Example structure of a duck:**
```typescript
// room.ts

// Action Types
const JOIN_ROOM = 'room/JOIN_ROOM';
const JOIN_ROOM_SUCCESS = 'room/JOIN_ROOM_SUCCESS';

// Action Creators
export const joinRoom = (roomId, userId) => ({
  type: JOIN_ROOM,
  payload: { roomId, userId }
});

// Reducer
export default function reducer(state = initialState, action) {
  switch (action.type) {
    case JOIN_ROOM_SUCCESS:
      return { ...state, isJoined: true };
    default:
      return state;
  }
}

// Sagas
function* handleJoinRoom(action) {
  // ... async logic
}

export function* roomSaga() {
  yield takeEvery(JOIN_ROOM, handleJoinRoom);
}
```

## Scalability Analysis

### P2P Limitations

**Connection formula**: `n × (n-1) / 2`

- 3 users = 3 connections ✅
- 5 users = 10 connections ✅
- 10 users = 45 connections ⚠️
- 20 users = 190 connections ❌

**Bottleneck**: Client upload bandwidth

### Alternative Architectures

#### SFU (Selective Forwarding Unit)
```
User A ─→ SFU ─→ User B
User C ─→  ↑  ─→ User D
```

- One upload per client
- Server routes streams
- Better for 10+ users
- Technologies: mediasoup, Janus, Jitsi

#### MCU (Multipoint Control Unit)
```
Users ─→ MCU (mixing) ─→ Users
```

- Server mixes all streams
- One download per client
- Best for large conferences
- High server load

![SFU vs MCU Comparison](./images/sfu-vs-mcu-comparison.png)

## Security Considerations

### Current Limitations

1. **No authentication** - Anyone with Room ID can join
2. **No HTTPS** (development) - Signaling not encrypted
3. **No access control** - No room passwords
4. **Public STUN servers** - Uses Google's public servers

### Production Recommendations

1. **Add HTTPS/TLS** - Use Let's Encrypt for certificates
2. **Implement JWT authentication** - Verify users before joining
3. **Add TURN server** - Use coturn or Twilio for NAT traversal
4. **Rate limiting** - Prevent DoS on Socket.IO events
5. **Room expiration** - Auto-delete inactive rooms
6. **Participant limits** - Max 10-20 users per room

### WebRTC Security

WebRTC includes built-in security:
- **DTLS** - Encrypts signaling
- **SRTP** - Encrypts media streams
- **Mandatory encryption** - Cannot be disabled

However, signaling server (Socket.IO) needs separate HTTPS protection.

## Performance Optimization

### Video Constraints
```typescript
const mediaConstraints = {
  video: {
    width: { ideal: 1280, max: 1920 },
    height: { ideal: 720, max: 1080 },
    frameRate: { ideal: 30, max: 30 }
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true
  }
};
```

### Grid Calculation

O(1) complexity for grid layout:
```typescript
Math.ceil(Math.sqrt(n))  // Optimal column count
```

### React Optimizations
```typescript
// Prevent unnecessary re-renders
export const VideoTile = React.memo(VideoTileComponent);

// Memoize selectors
const selectAllVideoStreams = createSelector(
  [selectUsers, selectLocalStreams],
  (users, local) => [...local, ...users]
);
```

### Network Optimization

**Adaptive Bitrate:**
- Monitor connection quality
- Reduce quality on poor connections
- Automatic fallback to lower resolution

**Bundle Policy:**
```typescript
const rtcConfig = {
  bundlePolicy: 'max-bundle',  // Reduce ports
  rtcpMuxPolicy: 'require'      // Multiplex RTP/RTCP
};
```

## Technology Decisions

### Why WebRTC?

- **Open Standard** - W3C + IETF specification
- **Low Latency** - P2P direct connections (< 500ms)
- **Browser Native** - No plugins required
- **Secure** - Mandatory encryption (DTLS/SRTP)
- **Cross-platform** - Works on desktop, mobile, tablets

### Why Socket.IO?

- **Reliable** - Automatic reconnection
- **Fallback** - WebSocket → Polling if needed
- **Easy API** - Simple event-based model
- **Room Support** - Built-in room management
- **Battle-tested** - Used by millions of apps

### Why PeerJS?

- **Simplifies WebRTC** - Abstracts complex API
- **Data Channels** - Easy P2P data exchange
- **Signaling Included** - Built-in signaling server
- **Small** - Lightweight library (~50KB)
- **Active** - Well-maintained

### Why Redux-Saga?

- **Complex Async** - Better than thunks for complex flows
- **Testable** - Easy to unit test
- **Cancellable** - Can cancel ongoing operations
- **Declarative** - Easy to reason about
- **Side Effects** - Centralized side effect management

## File Structure Details

### Client Architecture
```
client/src/
├── components/              # React components
│   ├── App.tsx             # Root container
│   ├── VideoGrid.tsx       # Grid layout manager
│   ├── VideoTile.tsx       # Individual video tile
│   ├── Controls.tsx        # Control panel
│   └── FullscreenVideo.tsx # Fullscreen overlay
│
├── ducks/                  # Redux modules
│   ├── room.ts            # Room state management
│   ├── media.ts           # Media devices management
│   ├── screen.ts          # Screen sharing logic
│   └── ui.ts              # UI state
│
├── services/              # External services
│   ├── socket.ts         # Socket.IO client
│   └── peer.ts           # PeerJS client
│
├── types/                # TypeScript definitions
│   ├── room.ts
│   ├── media.ts
│   └── index.ts
│
├── config.ts             # Configuration
├── store.ts              # Redux store setup
└── index.tsx             # Application entry
```

### Server Architecture
```
server/src/
├── index.ts              # Server entry point
├── types.ts              # TypeScript types
└── handlers/             # Socket.IO handlers
    ├── room.ts          # Room management
    └── screen.ts        # Screen sharing
```

## WebRTC Connection States

### Connection Lifecycle
```
new → checking → connected → completed
                     ↓
                  failed → closed
```

**States:**
- **new** - Initial state
- **checking** - Gathering candidates, checking connectivity
- **connected** - P2P connection established
- **completed** - All checks done, stable connection
- **failed** - Connection failed, retry or use TURN
- **closed** - Connection closed gracefully

### ICE Candidate Exchange
```
User A                              User B
  │                                   │
  ├──Gather ICE candidates────────────│
  │                                   │
  ├──Send candidates via Socket.IO──►│
  │                                   │
  │◄─Send candidates via Socket.IO───┤
  │                                   │
  └──Select best candidate pair───────┤
                    │
              Connection!
```

**ICE Candidates types:**
1. **Host** - Local IP (LAN only)
2. **Server Reflexive** - Public IP via STUN
3. **Relay** - Via TURN server (if NAT/firewall strict)

## Error Handling Strategy

### Connection Errors
```typescript
// Retry logic
let retryCount = 0;
const MAX_RETRIES = 3;

socket.on('connect_error', () => {
  if (retryCount < MAX_RETRIES) {
    retryCount++;
    setTimeout(() => socket.connect(), 2000);
  } else {
    dispatch(connectionFailed('Cannot connect to server'));
  }
});
```

### Media Errors
```typescript
try {
  const stream = await navigator.mediaDevices.getUserMedia(constraints);
} catch (error) {
  if (error.name === 'NotAllowedError') {
    // User denied permission
    showError('Please allow camera access');
  } else if (error.name === 'NotFoundError') {
    // No camera found
    showError('No camera detected');
  } else {
    // Other error
    showError('Cannot access camera');
  }
}
```

### WebRTC Errors
```typescript
peerConnection.addEventListener('connectionstatechange', () => {
  if (peerConnection.connectionState === 'failed') {
    // Try ICE restart
    peerConnection.restartIce();
  }
});
```

## References

- [WebRTC API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [Socket.IO Documentation](https://socket.io/docs/v4/)
- [PeerJS Documentation](https://peerjs.com/docs.html)
- [Redux-Saga Documentation](https://redux-saga.js.org/)
- [React Documentation](https://react.dev/)