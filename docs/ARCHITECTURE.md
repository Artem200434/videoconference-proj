# System Architecture

## Overview

The system uses a three-tier architecture with clear separation between UI, business logic, and communication layers.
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

## Why Two Ports?

**Problem:** PeerJS and Socket.IO conflict on WebSocket upgrade when using same port.

**Solution:** Separate servers:
- **Port 3001:** Socket.IO (room management, user presence, position allocation)
- **Port 3002:** PeerJS (WebRTC signaling)

## Room Position System

### 4 Fixed Positions

Each room supports exactly 4 positions:
- **Positions 1-3:** Conference room terminals (video participants with camera/mic)
- **Position 4:** Screen share display (dedicated screen sharing viewer)

**Conference Room Layout:**
```
┌─────────────────────────────────────┐
│  Terminal 1    Terminal 2           │
│  (Position 1)  (Position 2)         │
│                                     │
│  Terminal 3    Display              │
│  (Position 3)  (Position 4)         │
│                Screen Share Only    │
└─────────────────────────────────────┘
```

### Position Selection Flow
```
User                  PositionSelector         Server
│                        │                      │
├─Enter Room ID─────────►│                      │
│                        ├─get-available───────►│
│                        │  -positions          │
│                        │◄─available-positions─┤
│◄─Show Available Slots──┤  [1,2,3,4]          │
│                        │                      │
├─Select Position 2─────►│                      │
│                        ├─join-room───────────►│
│                        │  (roomId, userId, 2) │
│                        │                      │
│◄─Join Success──────────┴──────────────────────┤
```

### Position States

**Server-side (roomHandlers.ts):**
- Tracks available positions per room
- Validates position availability before join
- Rejects duplicate position selections
- Returns position to available pool when user leaves

**Client-side (PositionSelector.tsx):**
- Queries available positions before joining
- Shows visual grid (4 positions)
- Marks taken positions as unavailable
- Confirms selection before joining

## Connection Topology

### WebRTC P2P Mesh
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

### Connection Count

For 3 terminals + 3 remote participants:
- Terminal ↔ Remote: 3 × 3 = 9 P2P pairs
- Terminal ↔ Terminal: 3 mesh pairs
- Remote ↔ Remote: 3 mesh pairs
- **Total: 15 WebRTC connections**

## Data Flow

### 1. Signaling (Socket.IO)

Socket.IO handles metadata only - room state, presence, position coordination.
```
User A              Server              User B
│                   │                   │
├─join-room────────►│                   │
│ (roomId, userId,  │                   │
│  position)        │                   │
│                   ├─user-joined──────►│
│                   │ (userId, position)│
│◄─get-room-users──┤                   │
│ [{userId,position}]                   │
```

**Key Events:**

| Event | Direction | Purpose |
|-------|-----------|---------|
| get-available-positions | Client → Server | Query free positions |
| available-positions | Server → Client | Return available positions |
| join-room | Client → Server | Join room at specific position |
| user-joined | Server → Clients | New user notification with position |
| user-left | Server → Clients | User exit notification |
| room-full | Server → Client | Room at capacity (4/4) |
| position-taken | Server → Client | Position already occupied |
| start-screen-share | Client → Server | Initiate screen sharing |
| screen-share-started | Server → Clients | Broadcast screen sharing |
| screen-share-stopped | Server → Clients | Screen sharing ended |

### 2. Media (WebRTC)

WebRTC handles actual media - video/audio streams flow peer-to-peer.
```
User A                              User B
│                                   │
├─call(userId, stream, 'camera')───►│
│                                   ├─answer(stream)
│◄──────on('stream')────────────────┤
```

**Stream Types:**
- **Camera Stream** - Bidirectional (getUserMedia) - Positions 1-3 only
- **Screen Stream** - Unidirectional (getDisplayMedia) - All positions

## Redux State Structure
```javascript
{
    room: {
        roomId: string | null,
            userId: string | null,
            selectedPosition: number | null,  // ← NEW: 1-4
            users: {
            [userId: string]: {
                id: string,
                    position: number,              // ← NEW: User's position
                    cameraStream: MediaStream | null,
                    screenStream: MediaStream | null
            }
        },
        isJoined: boolean,
            error: string | null              // ← NEW: Room full/position taken errors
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
├── PositionSelector (Modal)         ← NEW: Pre-join position selection
├── ParticipantsList                 ← NEW: Sidebar with user list
├── VideoGrid                        ← Positions 1-3 only
│   ├── VideoTile (Local camera)
│   ├── VideoTile (Local screen)
│   ├── VideoTile (Remote 1 camera)
│   └── VideoTile (Remote 1 screen)
├── ScreenShareOnlyGrid              ← NEW: Position 4 only
│   ├── Screen Share 1
│   ├── Screen Share 2
│   └── Screen Share N
├── Controls                         ← Positions 1-3 only
│   ├── CameraButton
│   ├── MicButton
│   ├── ScreenShareButton
│   └── LeaveButton
├── LeaveButton (Simple)             ← Position 4 only
└── FullscreenVideo (Overlay)
```

### PositionSelector Component

**Purpose:** Pre-join position selection to avoid conflicts

**Features:**
- Queries server for available positions
- Visual grid showing all 4 positions
- Real-time availability status
- Prevents joining with taken position

**Flow:**
1. User enters Room ID + Name
2. PositionSelector modal appears
3. Fetches available positions from server
4. User selects available position
5. Confirms → Joins room at that position

### ParticipantsList Component

**Purpose:** Display all connected users with their positions

**Features:**
- Dropdown list (toggleable)
- Shows current user (highlighted)
- Shows remote users with positions
- Indicates camera/screen sharing status
- Position-aware labels (Window 1-3 or Screen Share)

### ScreenShareOnlyGrid Component

**Purpose:** Dedicated view for Position 4 (Display terminal)

**Features:**
- No camera controls
- Only displays screen shares
- Fullscreen single share or grid for multiple
- Optimized for large display viewing

**Behavior:**
- Idle state: "Waiting for Screen Share"
- 1 share: Fullscreen view
- 2+ shares: Grid layout

## Redux-Saga Pattern

**Critical Pattern:** Use `fork` for background tasks, not `call`.
```javascript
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

**Why this matters:**
```javascript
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
- `connect(): Socket`
- `disconnect(): void`
- `emit(event: string, ...args): void`
- `on(event: string, callback): void`

### peer.ts - PeerJS Service

**Responsibilities:**
- Initialize PeerJS client
- Manage peer connections
- Handle incoming calls
- Place outgoing calls

**Key Methods:**
- `initialize(userId: string): Promise<void>`
- `callPeer(userId: string, stream: MediaStream, type: 'camera' | 'screen'): MediaConnection`
- `destroy(): void`

## Duck Pattern Organization

Code organized using Duck Pattern - each module contains actions, reducer, and sagas:
```
client/src/ducks/
├── room.ts      # Room management + position tracking
├── media.ts     # Camera/microphone
├── screen.ts    # Screen sharing
└── ui.ts        # UI state
```

**Benefits:**
- Related code stays together
- Easy to find all logic for a feature
- Scalable and maintainable

**Example structure of a duck:**
```javascript
// room.ts

// Action Types
const JOIN_ROOM = 'room/JOIN_ROOM';
const JOIN_ROOM_SUCCESS = 'room/JOIN_ROOM_SUCCESS';
const SET_POSITION = 'room/SET_POSITION';

// Action Creators
export const joinRoom = (roomId, userId, position) => ({
    type: JOIN_ROOM,
    payload: { roomId, userId, position }
});

export const setPosition = (position) => ({
    type: SET_POSITION,
    payload: { position }
});

// Reducer
export default function reducer(state = initialState, action) {
    switch (action.type) {
        case JOIN_ROOM_SUCCESS:
            return { ...state, isJoined: true };
        case SET_POSITION:
            return { ...state, selectedPosition: action.payload.position };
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

## Position-Based Behavior

### Position 1-3 (Conference Terminals)

**Features:**
- Camera access (getUserMedia)
- Microphone access
- Screen sharing capability
- Full control panel
- Participant list
- Can view all streams

**UI Components:**
- VideoGrid (camera feeds)
- Controls (camera/mic/screen/leave)
- ParticipantsList
- FullscreenVideo overlay

### Position 4 (Screen Share Display)

**Features:**
- NO camera access
- NO microphone access
- Screen share viewing only
- Simple leave button
- Optimized display layout

**UI Components:**
- ScreenShareOnlyGrid
- Simple Leave button
- No Controls
- No ParticipantsList

**Conditional Rendering:**
```javascript
{room.selectedPosition === 4 ? (
    <ScreenShareOnlyGrid />
) : (
    <>
        <VideoGrid />
        <Controls />
        <ParticipantsList />
    </>
)}
```

## Scalability Analysis

### P2P Limitations

Connection formula: `n × (n-1) / 2`

- 3 users = 3 connections ✅
- 5 users = 10 connections ✅
- 10 users = 45 connections ⚠️
- 20 users = 190 connections ❌

**Current System:** Limited to 4 positions (3 active participants + 1 display), keeps P2P manageable.

**Bottleneck:** Client upload bandwidth

### Alternative Architectures (For Larger Rooms)

#### SFU (Selective Forwarding Unit)
```
User A ─→ SFU ─→ User B
User C ─→  ↑  ─→ User D
```

- One upload per client
- Server routes streams
- Better for 10+ users
- **Technologies:** mediasoup, Janus, Jitsi

#### MCU (Multipoint Control Unit)
```
Users ─→ MCU (mixing) ─→ Users
```

- Server mixes all streams
- One download per client
- Best for large conferences
- High server load

## Security Considerations

### Current Limitations

- ❌ No authentication - Anyone with Room ID can join
- ❌ No HTTPS (development) - Signaling not encrypted
- ❌ No access control - No room passwords
- ❌ Public STUN servers - Uses Google's public servers
- ❌ No position locking - Race condition possible

### Production Recommendations

1. **Add HTTPS/TLS** - Use Let's Encrypt for certificates
2. **Implement JWT authentication** - Verify users before joining
3. **Add TURN server** - Use coturn or Twilio for NAT traversal
4. **Rate limiting** - Prevent DoS on Socket.IO events
5. **Room expiration** - Auto-delete inactive rooms
6. **Position reservation** - Lock position for 5 seconds during join
7. **Position validation** - Server-side double-check before join

### WebRTC Security

WebRTC includes built-in security:
- **DTLS** - Encrypts signaling
- **SRTP** - Encrypts media streams
- **Mandatory encryption** - Cannot be disabled

However, signaling server (Socket.IO) needs separate HTTPS protection.

## Performance Optimization

### Video Constraints
```javascript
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
```javascript
Math.ceil(Math.sqrt(n))  // Optimal column count
```

### React Optimizations
```javascript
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
```javascript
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

### Why Fixed Positions?

- **Predictability** - Users know room capacity
- **Conflict Prevention** - Pre-allocated positions avoid race conditions
- **Physical Layout** - Maps to actual conference room setup
- **Specialized Roles** - Position 4 optimized for display
- **Scalability** - Limits P2P connections to manageable count

## File Structure Details

### Client Architecture
```
client/src/
├── components/              # React components
│   ├── App.tsx             # Root container + routing logic
│   ├── VideoGrid.tsx       # Grid layout (Pos 1-3)
│   ├── VideoTile.tsx       # Individual video tile
│   ├── ScreenShareOnlyGrid.tsx  # Grid for Position 4
│   ├── PositionSelector.tsx     # Position selection modal
│   ├── ParticipantsList.tsx     # User list sidebar
│   ├── Controls.tsx        # Control panel
│   ├── FullscreenVideo.tsx # Fullscreen overlay
│   └── ScreenShare.tsx     # Screen share component
│
├── ducks/                  # Redux modules
│   ├── room.ts            # Room + position management
│   ├── media.ts           # Media devices management
│   ├── screen.ts          # Screen sharing logic
│   └── ui.ts              # UI state
│
├── services/              # External services
│   ├── socket.ts         # Socket.IO client
│   └── peer.ts           # PeerJS client
│
├── types/                # TypeScript definitions
│   └── index.ts          # All type definitions
│
├── config.ts             # Configuration (ports, URLs)
├── store.ts              # Redux store setup
├── rootSaga.ts           # Root saga combining all sagas
└── index.tsx             # Application entry
```

### Server Architecture
```
server/src/
├── index.ts              # Server entry point + dual server setup
├── types.ts              # TypeScript types (Room, User, Events)
└── handlers/             # Socket.IO handlers
    └── roomHandlers.ts  # Room + position management
```

## Server State Management

In-memory storage (Map-based):
```javascript
// Room storage
const rooms = new Map<string, Room>();

// Socket → User mapping
const socketToUser = new Map<string, { userId, roomId }>();

interface Room {
    id: string;
    users: Set<string>;
    screenSharingUserId: string | null;
    userPositions: Map<string, number>;  // ← NEW: Position tracking
}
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
- **Host** - Local IP (LAN only)
- **Server Reflexive** - Public IP via STUN
- **Relay** - Via TURN server (if NAT/firewall strict)

## Error Handling Strategy

### Connection Errors
```javascript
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
```javascript
try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints);
} catch (error) {
    if (error.name === 'NotAllowedError') {
        showError('Please allow camera access');
    } else if (error.name === 'NotFoundError') {
        showError('No camera detected');
    } else {
        showError('Cannot access camera');
    }
}
```

### Room Errors
```javascript
socket.on('room-full', ({ message }) => {
    dispatch(roomFullError(message));
    // Show modal: "Room is full. Maximum participants: 4"
});

socket.on('position-taken', ({ message }) => {
    dispatch(positionTakenError(message));
    // Refresh available positions
});
```

### WebRTC Errors
```javascript
peerConnection.addEventListener('connectionstatechange', () => {
    if (peerConnection.connectionState === 'failed') {
        peerConnection.restartIce();
    }
});
```

## Configuration

### Client Config (config.ts)
```javascript
export const SERVER_CONFIG = {
    socketUrl: 'http://192.168.137.1:3001',

    peerConfig: {
        host: '192.168.137.1',
        port: 3002,
        path: '/peerjs'
    }
};
```

### Server Config (Environment Variables)
```
PORT=3001          # Socket.IO server port
PEER_PORT=3002     # PeerJS server port
```

## Deployment Considerations

### Local Network Setup

Current configuration uses local network IP (192.168.137.1):
- Suitable for LAN-only deployment
- All clients must be on same network
- No internet connectivity required
- Conference room terminal setup

### Production Deployment

**Requirements:**
1. Public domain/IP
2. HTTPS with SSL certificates
3. TURN server for NAT traversal
4. Load balancing for multiple rooms
5. Persistent storage for room state (Redis)
6. Monitoring and logging

## References

- [WebRTC API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API)
- [Socket.IO Documentation](https://socket.io/docs/)
- [PeerJS Documentation](https://peerjs.com/docs/)
- [Redux-Saga Documentation](https://redux-saga.js.org/)
- [React Documentation](https://react.dev/)