# Process Flow Documentation

Step-by-step breakdown of all major system processes.

## 1. Join Room with Position Selection Flow

### Overview

When a user joins a room, the system must:
1. Select available position (1-4)
2. Connect to signaling server
3. Initialize WebRTC peer with callbacks
4. Get media devices (only for positions 1-3)
5. Notify other users with position
6. Establish P2P connections

### Sequence Diagram
```
User            PositionSelector    Client         Server         Other Clients
  │                   │               │              │                  │
  ├─Enter Room ID────►│               │              │                  │
  │                   ├─get-available►│              │                  │
  │                   │  -positions   │              │                  │
  │                   │               ├─query───────►│                  │
  │                   │               │              │                  │
  │                   │◄─available────┤◄─[1,2,3,4]──┤                  │
  │                   │  positions    │              │                  │
  │                   │               │              │                  │
  ├─Select Position 2►│               │              │                  │
  │                   │               │              │                  │
  │                   │               ├─1. Init──────►                  │
  │                   │               │   PeerJS     │                  │
  │                   │               │              │                  │
  │                   │               ├─2. Setup     │                  │
  │                   │               │   callbacks  │                  │
  │                   │               │              │                  │
  │                   │               ├─3. Connect───►                  │
  │                   │               │   Socket.IO  │                  │
  │                   │               │              │                  │
  │                   │               ├─4. join-room─►                  │
  │                   │               │  (roomId,    │                  │
  │                   │               │   userId, 2) │                  │
  │                   │               │              │                  │
  │                   │               │◄─get-room────┤                  │
  │                   │               │  -users      │                  │
  │                   │               │              │                  │
  │                   │               │              ├─5. Broadcast────►│
  │                   │               │              │   user-joined    │
  │                   │               │              │   (userId, pos)  │
  │◄─Joined Position 2┤               │              │                  │
```

### Detailed Step-by-Step

**Step 1: Position Selection**
```
User enters:
- Username: "Participant1"
- Room ID: "meeting-123"
- PositionSelector queries available positions
- Server returns: [1, 3, 4] (position 2 is taken)
- User selects Position 1
```

**Step 2: Redux Actions Dispatched**
```typescript
dispatch(setPosition(1));
dispatch(joinRoom('meeting-123', 'user-1234', 1));
```

**Step 3: Saga Initializes PeerJS with Callbacks**
```typescript
function* handleJoinRoom(action) {
  const { roomId, userId, position } = action.payload;
  
  // Initialize PeerJS
  yield call([peerService, peerService.initialize], userId);
  
  // Critical: Setup callback functions
  const dispatch = (window as any).__REDUX_STORE__?.dispatch;
  
  peerService.setOnIncomingStream((fromUserId, stream, type) => {
    dispatch(addUserStream(fromUserId, stream, type));
  });
  
  peerService.setOnStreamRemoved((fromUserId, type) => {
    dispatch(removeUserStream(fromUserId, type));
  });
  
  // Connect Socket.IO
  const socket = socketService.connect();
  
  // Setup listeners with position awareness
  socket.on('user-joined', (newUserId, userPosition) => {
    dispatch(userJoined(newUserId, userPosition));
  });
  
  // Join room with position
  socket.emit('join-room', roomId, userId, position);
  
  yield put(joinRoomSuccess(roomId, userId));
}
```

**Step 4: Server Validates Position**
```typescript
socket.on('join-room', (roomId, userId, position) => {
  // Validate room capacity
  if (room.users.size >= MAX_PARTICIPANTS) {
    socket.emit('room-full', {
      message: 'Room is full. Maximum participants: 4'
    });
    return;
  }
  
  // Validate position availability
  const takenPositions = Array.from(room.userPositions.values());
  if (takenPositions.includes(position)) {
    socket.emit('position-taken', {
      message: `Position ${position} is already taken`
    });
    return;
  }
  
  // Add user with position
  socket.join(roomId);
  room.users.add(userId);
  room.userPositions.set(userId, position);
  
  // Send existing users with positions
  const existingUsers = Array.from(room.users)
    .filter(id => id !== userId)
    .map(id => ({
      userId: id,
      position: room.userPositions.get(id)
    }));
  
  socket.emit('get-room-users', existingUsers);
  
  // Notify others with position
  socket.to(roomId).emit('user-joined', userId, position);
});
```

**Step 5: Client Handles Position-Specific Logic**
```typescript
// For position 4, don't start camera
if (room.selectedPosition !== 4) {
  dispatch(startCamera());
}

// Setup event listeners
socket.on('user-joined', (newUserId, position) => {
  dispatch(userJoined(newUserId, position));
  
  // Only call if we have camera (positions 1-3)
  if (localStream && room.selectedPosition !== 4) {
    const call = peerService.callPeer(newUserId, localStream, 'camera');
  }
});
```

### Position-Specific Behavior

**Positions 1-3 (Standard Participants):**
- Start camera automatically after join
- Can toggle camera/mic
- Can share screen
- See VideoGrid with all participants
- See ParticipantsList

**Position 4 (Screen Share Observer):**
- No camera initialization
- Receives only screen streams
- See ScreenShareOnlyGrid
- Simple "Leave Room" button only
- No Controls, no ParticipantsList

## 2. Start Camera Flow (Positions 1-3 Only)

### Overview

Starting camera involves:
1. Request media permissions
2. Get MediaStream
3. Update local state
4. Centralized incoming call handler already setup
5. Call existing users

### Critical: Centralized PeerJS Handler

**Key Innovation - Single Call Handler:**
```typescript
// peer.ts - Initialized once during joinRoom
class PeerService {
  initialize(userId) {
    this.peer = new Peer(userId, config);
    
    // Single handler for ALL incoming calls
    this.peer.on('call', (call) => {
      const type = call.metadata?.type || 'camera';
      
      // Always answer
      call.answer();
      
      // Stream received
      call.on('stream', (remoteStream) => {
        if (this.onIncomingStreamCallback) {
          this.onIncomingStreamCallback(call.peer, remoteStream, type);
        }
      });
      
      // Connection closed - automatic cleanup
      call.on('close', () => {
        if (this.onStreamRemovedCallback) {
          this.onStreamRemovedCallback(call.peer, type);
        }
      });
    });
  }
}
```

**Benefits:**
- ✅ No duplicate `peer.on('call')` handlers
- ✅ Automatic stream cleanup on disconnect
- ✅ Prevents "InvalidStateError: wrong state: stable"
- ✅ No "black squares" (orphaned video elements)

### Code Walkthrough

**Complete startCamera Saga:**
```typescript
function* handleStartCamera() {
  try {
    // 1. Get media stream from browser
    const stream: MediaStream = yield call(getUserMedia);
    
    console.log('Camera stream obtained:', stream.id);

    // 2. Save to Redux
    yield put(startCameraSuccess(stream));

    // 3. Incoming calls handled automatically by PeerService
    // No need for fork(handleIncomingCalls) - already setup!

    // 4. Call all existing users
    yield call(callExistingUsers, stream);

  } catch (error) {
    console.error('Camera error:', error);
    yield put(startCameraFailure(error.message));
  }
}
```

**callExistingUsers - Simplified:**
```typescript
function* callExistingUsers(stream: MediaStream) {
  const state: AppState = yield select();
  const { users } = state.room;
  const dispatch = (window as any).__REDUX_STORE__?.dispatch;

  console.log('Calling existing users:', Object.keys(users));

  Object.keys(users).forEach((userId) => {
    console.log('Initiating call to:', userId);
    const peerCall = peerService.callPeer(userId, stream, 'camera');
    
    if (peerCall) {
      peerCall.on('stream', (remoteStream: MediaStream) => {
        console.log('Received camera stream from:', userId);
        if (dispatch) {
          dispatch(addUserStream(userId, remoteStream, 'camera'));
        }
      });
    }
  });
}
```

**No More handleIncomingCalls Saga:**
```typescript
// ❌ OLD APPROACH - Removed!
function* handleIncomingCalls() {
  const callChannel = yield call(createPeerCallChannel);
  while (true) {
    const call = yield take(callChannel);
    yield call(handleIncomingCall, call);
  }
}

// ✅ NEW APPROACH - Handled in PeerService!
// Callbacks setup during joinRoom automatically handle all incoming calls
```

## 3. Screen Sharing Flow with Server Coordination

### Overview

Screen sharing process:
1. Check if anyone else is sharing (server-side validation)
2. Request screen capture permission
3. Get display media stream
4. Send request to server
5. Server validates and broadcasts or rejects
6. Establish WebRTC connections for screen stream

### Sequence Diagram
```
User A         Client A      Server       Other Clients    Position 4
  │               │            │                │              │
  ├─Click Share──►│            │                │              │
  │               │            │                │              │
  │               ├─getDisplay─►Browser         │              │
  │               │  Media     │                │              │
  │               │            │                │              │
  │               ├─start──────►                │              │
  │               │ -screen    │                │              │
  │               │ -share     │                │              │
  │               │            │                │              │
  │               │            ├─Check: userId  │              │
  │               │            │  === null?     │              │
  │               │            │                │              │
  │               │◄─screen────┤◄─YES: Broadcast──────────────►│
  │               │  -share    │  screen-share  │              │
  │               │  -started  │  -started      │              │
  │               │            │                │              │
  │               ├─Call all──────WebRTC───────►│              │
  │               │  users with│  (screen)      │              │
  │               │  screen    │                ├─────────────►│
  │               │            │                │              │
  │◄─Sharing──────┤            │                │◄─See screen──┤
```

### Server-Side Coordination

**Critical: Single Active Share Enforcement:**
```typescript
socket.on('start-screen-share', (roomId, userId) => {
  const room = rooms.get(roomId);
  
  // Check if someone already sharing
  if (room.screenSharingUserId !== null) {
    socket.emit('screen-share-rejected', {
      message: 'Another user is already sharing their screen'
    });
    return;
  }
  
  // Allow screen share
  room.screenSharingUserId = userId;
  
  // Broadcast to all
  io.to(roomId).emit('screen-share-started', userId);
});
```

### Code Walkthrough

**Start Screen Share with Validation:**
```typescript
function* handleStartScreenShare() {
  try {
    const state: AppState = yield select();
    
    // 1. Get screen stream first
    const capturedStream: MediaStream = yield call(
      navigator.mediaDevices.getDisplayMedia,
      { video: { cursor: 'always' } }
    );
    
    console.log('Screen stream captured:', capturedStream.id);

    // 2. Create promise to wait for server response
    const screenSharePromise = new Promise((resolve, reject) => {
      const socket = socketService.getSocket();
      
      // Setup one-time listeners
      socket.once('screen-share-rejected', ({ message }) => {
        reject(new Error(message));
      });
      
      socket.once('screen-share-started', () => {
        resolve();
      });
      
      // Request permission from server
      socket.emit(
        'start-screen-share',
        state.room.roomId,
        state.room.userId
      );
    });

    // 3. Wait for server response
    yield call(() => screenSharePromise);

    // 4. If we get here, server approved
    console.log('Screen share approved by server');

    // 5. Handle browser stop button
    capturedStream.getVideoTracks()[0].onended = () => {
      store.dispatch(stopScreenShare());
    };

    // 6. Save to Redux
    yield put(startScreenShareSuccess(capturedStream));

    // 7. Call all users with screen stream
    yield call(callExistingUsersWithScreen, capturedStream);

  } catch (error) {
    console.error('Screen share error:', error);
    
    // Stop stream if it was captured
    if (capturedStream) {
      capturedStream.getTracks().forEach(track => track.stop());
    }
    
    // Show error to user
    alert(error.message);
    yield put(startScreenShareFailure(error.message));
  }
}
```

**Position 4 Receives Screen Automatically:**
```typescript
// In PeerService - incoming call handler
this.peer.on('call', (call) => {
  const type = call.metadata?.type || 'camera';
  
  call.answer(); // Answer all calls
  
  call.on('stream', (remoteStream) => {
    // For position 4, only screen streams are added
    if (this.onIncomingStreamCallback) {
      this.onIncomingStreamCallback(call.peer, remoteStream, type);
    }
  });
});

// In ScreenShareOnlyGrid component
// Filters users to only show screenStream, ignoring cameraStream
const screenShares = Object.values(users)
  .filter(user => user.screenStream !== null)
  .map(user => ({
    id: user.id,
    stream: user.screenStream,
    label: user.id.split('-')[0]
  }));
```

**Stop Screen Share with Server Cleanup:**
```typescript
function* handleStopScreenShare() {
  try {
    const state: AppState = yield select();
    const { localScreenStream } = state.screen;

    if (localScreenStream) {
      // Stop all tracks
      localScreenStream.getTracks().forEach(track => track.stop());
    }

    // Notify server
    const socket = socketService.getSocket();
    if (socket) {
      socket.emit(
        'stop-screen-share',
        state.room.roomId,
        state.room.userId
      );
    }

    // Close screen connections
    peerService.closeConnection(state.room.userId, 'screen');

    // Clear state
    yield put(stopScreenShareSuccess());

  } catch (error) {
    console.error('Stop screen share error:', error);
  }
}
```

**Server Cleanup on Stop:**
```typescript
socket.on('stop-screen-share', (roomId, userId) => {
  const room = rooms.get(roomId);
  
  // Clear sharing user
  room.screenSharingUserId = null;
  
  // Notify all clients
  io.to(roomId).emit('screen-share-stopped', userId);
});

// Client handles screen-share-stopped
socket.on('screen-share-stopped', (stoppedUserId) => {
  dispatch(remoteScreenShareStopped(stoppedUserId));
  dispatch(removeUserStream(stoppedUserId, 'screen'));
});
```

**Automatic Cleanup on Disconnect:**
```typescript
// In PeerService call handler
call.on('close', () => {
  // Automatically remove stream when connection closes
  if (this.onStreamRemovedCallback) {
    this.onStreamRemovedCallback(call.peer, type);
  }
});

// Double protection against "black squares"
// 1. PeerJS call.on('close') → onStreamRemovedCallback
// 2. Socket.IO 'screen-share-stopped' → removeUserStream
```

## 4. Leave Room Flow with Position Cleanup

### Overview

When user leaves:
1. Stop all media streams (camera only if position 1-3)
2. Close all peer connections
3. Notify server with position cleanup
4. Server broadcasts and frees position
5. Cleanup local state

### Code Walkthrough

**leaveRoom Saga with Position Logic:**
```typescript
function* handleLeaveRoom() {
  try {
    const state: AppState = yield select();
    const { selectedPosition } = state.room;

    // 1. Stop camera only for positions 1-3
    if (selectedPosition !== 4 && state.media.localStream) {
      console.log('Stopping camera');
      yield put(stopCamera());
    }

    // 2. Stop screen share if active (all positions can receive)
    if (state.screen.localScreenStream) {
      console.log('Stopping screen share');
      yield put(stopScreenShare());
    }

    // 3. Notify server
    const socket = socketService.getSocket();
    if (socket) {
      socket.emit('leave-room', state.room.roomId);
      console.log('Notified server about leaving');
    }

    // 4. Close all peer connections
    peerService.destroy();
    console.log('Closed all peer connections');

    // 5. Disconnect socket
    socketService.disconnect();
    console.log('Disconnected socket');

    // 6. Clear Redux state
    yield put(leaveRoomSuccess());

  } catch (error) {
    console.error('Error leaving room:', error);
    yield put(leaveRoomSuccess());
  }
}
```

**Server Cleanup with Position Release:**
```typescript
socket.on('leave-room', (roomId) => {
  const room = rooms.get(roomId);
  const userData = socketToUser.get(socket.id);
  
  if (room && userData) {
    const { userId } = userData;
    
    // Remove user
    room.users.delete(userId);
    
    // Free position
    room.userPositions.delete(userId);
    console.log(`Position freed for user ${userId}`);
    
    // Clear screen sharing if this user was sharing
    if (room.screenSharingUserId === userId) {
      room.screenSharingUserId = null;
      io.to(roomId).emit('screen-share-stopped', userId);
    }
    
    // Notify others
    socket.to(roomId).emit('user-left', userId);
    
    // Cleanup socket mapping
    socketToUser.delete(socket.id);
    
    // Delete room if empty
    if (room.users.size === 0) {
      rooms.delete(roomId);
      console.log(`Room ${roomId} deleted (empty)`);
    }
  }
  
  socket.leave(roomId);
});
```

## 5. Complete Connection Flow with Positions

### Full Sequence Diagram
```
User A         Client A       Server       Client B (Pos 4)    User B
(Pos 1)                                                          
  │               │             │               │                │
  │ 1. Select Pos 1             │               │                │
  ├──────────────►│             │               │                │
  │               ├─join-room──►│               │                │
  │               │ (pos: 1)    │               │                │
  │               │             ├─user-joined──►│                │
  │               │             │  (pos: 1)     │                │
  │               │             │               │                │
  │ 2. Start Cam  │             │               │                │
  ├──────────────►│             │               │                │
  │               │getUserMedia │               │                │
  │               │◄─stream─────┤               │                │
  │               │             │               │                │
  │ 3. Share Screen             │               │                │
  ├──────────────►│             │               │                │
  │               │getDisplayM  │               │                │
  │               │◄─stream─────┤               │                │
  │               ├─start───────►               │                │
  │               │ screen-share│               │                │
  │               │             ├─screen────────►                │
  │               │             │ -started      │                │
  │               │             │               │                │
  │               ├──────WebRTC Screen──────────►                │
  │               │  (Position 4 receives)      │                │
  │               │             │               │◄─see screen────┤
  │               │             │               │  (no camera)   │
```

### Position-Aware Connection Matrix

**Camera Connections (Bidirectional):**
```
Position 1 ←→ Position 2
Position 1 ←→ Position 3
Position 2 ←→ Position 3
Position 4: NO camera connections
```

**Screen Connections (Unidirectional):**
```
Any Position → All Positions (including Position 4)
Position 4 only receives, never sends
```

## Common Flow Issues

### Issue 1: Duplicate Call Handlers

**Symptom:**
```
ERROR: InvalidStateError: wrong state: stable
Multiple call.answer() invocations
```

**Cause:**
- Multiple `peer.on('call')` handlers
- Old media.ts had createPeerCallChannel
- New peer.ts has centralized handler
- Both trying to answer same call

**Solution:**
```typescript
// ✅ Remove old handler from media.ts
// ✅ Only PeerService has peer.on('call')
// ✅ Use callbacks for Redux integration
```

### Issue 2: Position Conflicts

**Symptom:**
```
Two users join same position
Server shows both in position 2
```

**Diagnosis:**
```typescript
// Check server validation
if (takenPositions.includes(position)) {
  // Should emit 'position-taken'
}
```

**Solution:**
- Ensure server validates before adding to userPositions
- Client should handle 'position-taken' event
- Refresh PositionSelector on rejection

### Issue 3: Black Squares After Screen Share Stop

**Symptom:**
```
User stops screen share
Video element remains but shows black
```

**Cause:**
- Stream not removed from Redux
- No cleanup on peer connection close

**Solution:**
```typescript
// ✅ Dual cleanup mechanism:
// 1. PeerService call.on('close') → onStreamRemovedCallback
// 2. Socket.IO 'screen-share-stopped' → removeUserStream
```

### Issue 4: Position 4 Shows Cameras

**Symptom:**
```
Screen Share Observer position shows camera feeds
```

**Cause:**
- ScreenShareOnlyGrid filtering incorrect
- addUserStream not checking stream type

**Solution:**
```typescript
// In ScreenShareOnlyGrid
const screenShares = Object.values(users)
  .filter(user => user.screenStream !== null) // Only screen
  .map(user => ({
    stream: user.screenStream // Not cameraStream
  }));
```

## Debug Checklist

For any flow issue:

- [ ] Check browser console (F12) for errors
- [ ] Check Redux DevTools → room.users with positions
- [ ] Check Redux DevTools → room.userPositions
- [ ] Verify server logs for position validation
- [ ] Check PeerService has single peer.on('call') handler
- [ ] Verify callbacks are set in handleJoinRoom
- [ ] Check room.selectedPosition matches user behavior
- [ ] Test screen share rejection with 2 sharers
- [ ] Verify position cleanup on user-left event
- [ ] Check ScreenShareOnlyGrid only shows screen streams

## Flow Comparison: Old vs New

### Old Approach (Removed)
```typescript
// ❌ Multiple call handlers
// media.ts
peer.on('call', (call) => { ... })

// room.ts  
peer.on('call', (call) => { ... })

// Result: Duplicate answer(), errors
```

### New Approach (Current)
```typescript
// ✅ Single centralized handler
// peer.ts
this.peer.on('call', (call) => {
  call.answer();
  call.on('stream', callback);
  call.on('close', cleanupCallback);
});

// Integration via callbacks
peerService.setOnIncomingStream(callback);
peerService.setOnStreamRemoved(cleanupCallback);
```

**Benefits:**
- No conflicts
- Automatic cleanup
- No "black squares"
- Clean architecture