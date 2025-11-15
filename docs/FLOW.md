# Process Flow Documentation

Step-by-step breakdown of all major system processes.

## 1. Join Room Flow

### Overview

When a user joins a room, the system must:
1. Connect to signaling server
2. Initialize WebRTC peer
3. Get media devices
4. Notify other users
5. Establish P2P connections

### Sequence Diagram
```
User                Client              Server              Other Clients
  │                   │                   │                      │
  ├─Enter Room ID────►│                   │                      │
  ├─Click "Join"──────►│                   │                      │
  │                   │                   │                      │
  │                   ├─1. Initialize────►│                      │
  │                   │   PeerJS          │                      │
  │                   │                   │                      │
  │                   ├─2. Connect────────►                      │
  │                   │   Socket.IO       │                      │
  │                   │                   │                      │
  │                   ├─3. Emit──────────►│                      │
  │                   │   'join-room'     │                      │
  │                   │                   │                      │
  │                   │◄─4. Receive───────┤                      │
  │                   │   existing users  │                      │
  │                   │                   │                      │
  │                   │                   ├─5. Broadcast────────►│
  │                   │                   │   'user-joined'      │
  │                   │                   │                      │
  │◄─Joined───────────┤                   │                      │
```

![Join Room Sequence Diagram](./images/join-room-sequence.png)

### Detailed Step-by-Step

**Step 1: User Action**
```
User enters:
- Username: "Camera1"
- Room ID: "conference-room"
- Clicks "Join Room" button
```

**Step 2: Redux Action Dispatched**
```typescript
dispatch(joinRoom('conference-room', 'user-123'))
```

**Step 3: Saga Handles Action**
```typescript
function* handleJoinRoom(action) {
  const { roomId, userId } = action.payload;
  
  // Initialize PeerJS
  yield call(peerService.initialize, userId);
  
  // Connect Socket.IO
  const socket = socketService.connect();
  
  // Setup listeners
  // ... (see code below)
  
  // Join room
  socket.emit('join-room', roomId, userId);
  
  yield put(joinRoomSuccess(roomId, userId));
}
```

**Step 4: Server Processes Request**
```typescript
socket.on('join-room', (roomId, userId) => {
  // Add to room
  socket.join(roomId);
  
  // Track in memory
  rooms.get(roomId).add(userId);
  
  // Send existing users to new user
  const existingUsers = Array.from(rooms.get(roomId))
    .filter(id => id !== userId);
  socket.emit('get-room-users', existingUsers);
  
  // Notify others about new user
  socket.to(roomId).emit('user-joined', userId);
});
```

**Step 5: Client Updates State**
```typescript
// New user receives existing users
socket.on('get-room-users', (users) => {
  users.forEach(userId => {
    dispatch(userJoined(userId));
  });
});

// Other clients receive new user notification
socket.on('user-joined', (newUserId) => {
  dispatch(userJoined(newUserId));
  
  // If we have local stream, call new user
  if (localStream) {
    const call = peerService.callPeer(newUserId, localStream, 'camera');
    call.on('stream', (remoteStream) => {
      dispatch(addUserStream(newUserId, remoteStream, 'camera'));
    });
  }
});
```

### Code Walkthrough

**Client - joinRoom Saga:**
```typescript
function* handleJoinRoom(action: ReturnType<typeof joinRoom>) {
  const { roomId, userId } = action.payload;

  try {
    // 1. Initialize PeerJS
    yield call(peerService.initialize, userId);
    console.log('PeerJS initialized');

    // 2. Connect Socket.IO
    const socket = socketService.connect();
    console.log('Socket.IO connected');

    // 3. Setup event listeners
    socket.on('user-joined', (newUserId: string) => {
      console.log('User joined:', newUserId);
      dispatch(userJoined(newUserId));
      
      // Call new user if we have local stream
      const state = store.getState();
      if (state.media.localStream) {
        const call = peerService.callPeer(
          newUserId, 
          state.media.localStream, 
          'camera'
        );
        call.on('stream', (remoteStream) => {
          dispatch(addUserStream(newUserId, remoteStream, 'camera'));
        });
      }
    });

    socket.on('user-left', (userId: string) => {
      console.log('User left:', userId);
      dispatch(userLeft(userId));
    });

    socket.on('get-room-users', (users: string[]) => {
      console.log('Existing users:', users);
      users.forEach(userId => {
        dispatch(userJoined(userId));
      });
    });

    // 4. Join room
    socket.emit('join-room', roomId, userId);

    // 5. Mark as joined
    yield put(joinRoomSuccess(roomId, userId));

  } catch (error) {
    console.error('Join room error:', error);
    yield put(joinRoomFailure(error.message));
  }
}
```

**Server - join-room Handler:**
```typescript
socket.on('join-room', (roomId: string, userId: string) => {
  console.log(`User ${userId} joining room ${roomId}`);

  // Add to Socket.IO room
  socket.join(roomId);
  
  // Track in memory
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  rooms.get(roomId)!.add(userId);

  // Send existing users to new user
  const existingUsers = Array.from(rooms.get(roomId)!)
    .filter(id => id !== userId);
  
  console.log(`Sending ${existingUsers.length} existing users to ${userId}`);
  socket.emit('get-room-users', existingUsers);

  // Notify others about new user
  socket.to(roomId).emit('user-joined', userId);
  
  console.log(`Room ${roomId} now has ${rooms.get(roomId)!.size} users`);
});
```

![Join Room Flow Detailed](./images/join-room-flow-detailed.png)

## 2. Start Camera Flow

### Overview

Starting camera involves:
1. Request media permissions
2. Get MediaStream
3. Update local state
4. Listen for incoming calls (background task)
5. Call existing users

### Sequence Diagram
```
User              Client                Browser             Other Users
  │                 │                      │                     │
  ├─Click Camera───►│                      │                     │
  │                 │                      │                     │
  │                 ├─1. getUserMedia─────►│                     │
  │                 │                      │                     │
  │                 │◄─2. MediaStream──────┤                     │
  │                 │                      │                     │
  │                 ├─3. Save to Redux     │                     │
  │                 │                      │                     │
  │                 ├─4. fork(listen)      │                     │
  │                 │   (background)       │                     │
  │                 │                      │                     │
  │                 ├─5. Call existing────────WebRTC Call───────►│
  │                 │   users              │                     │
  │                 │                      │                     │
  │                 │◄─────────────────────────WebRTC Answer─────┤
  │                 │                      │                     │
  │◄─Camera Active──┤                      │                     │
```

![Start Camera Flow](./images/start-camera-flow.png)

### Critical Pattern: fork vs call

**❌ WRONG - Blocks execution:**
```typescript
function* handleStartCamera() {
  const stream = yield call(getUserMedia);
  yield put(startCameraSuccess(stream));
  
  // This blocks forever!
  yield call(handleIncomingCalls);
  
  // Never reached!
  yield call(callExistingUsers, stream);
}
```

**✅ CORRECT - Non-blocking:**
```typescript
function* handleStartCamera() {
  const stream = yield call(getUserMedia);
  yield put(startCameraSuccess(stream));
  
  // Background task - doesn't block
  yield fork(handleIncomingCalls);
  
  // This executes immediately!
  yield call(callExistingUsers, stream);
}
```

### Code Walkthrough

**Complete startCamera Saga:**
```typescript
function* handleStartCamera() {
  try {
    // 1. Get media stream from browser
    const stream: MediaStream = yield call(
      navigator.mediaDevices.getUserMedia,
      {
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 }
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      }
    );
    
    console.log('Camera stream obtained:', stream.id);

    // 2. Save to Redux
    yield put(startCameraSuccess(stream));

    // 3. Listen for incoming calls (non-blocking!)
    yield fork(handleIncomingCalls);

    // 4. Call all existing users
    yield call(callExistingUsers, stream);

  } catch (error) {
    console.error('Camera error:', error);
    yield put(startCameraFailure(error.message));
  }
}
```

**handleIncomingCalls - Background Task:**
```typescript
function* handleIncomingCalls() {
  // Create channel for peer calls
  const callChannel = yield call(createPeerCallChannel);

  try {
    while (true) {  // Infinite loop - must use fork!
      // Wait for incoming call
      const call: MediaConnection = yield take(callChannel);
      
      console.log('Incoming call from:', call.peer);
      
      // Handle the call
      yield call(handleIncomingCall, call);
    }
  } finally {
    callChannel.close();
  }
}

function* handleIncomingCall(call: MediaConnection) {
  const state: RootState = yield select();
  const localStream = state.media.localStream;

  if (localStream) {
    // Answer with our stream
    call.answer(localStream);
    console.log('Answered call from:', call.peer);
  }

  // Listen for remote stream
  call.on('stream', (remoteStream: MediaStream) => {
    console.log('Received stream from:', call.peer);
    
    const remotePeerId = call.peer;
    const streamType = call.metadata?.type || 'camera';
    
    // Add to Redux
    yield put(addUserStream(remotePeerId, remoteStream, streamType));
  });
}
```

**callExistingUsers - Initiate Calls:**
```typescript
function* callExistingUsers(stream: MediaStream) {
  const state: RootState = yield select();
  const { users } = state.room;
  
  console.log('Calling existing users:', Object.keys(users));

  Object.keys(users).forEach((userId) => {
    // Place call to user
    const call = peerService.callPeer(userId, stream, 'camera');
    
    if (call) {
      console.log('Calling user:', userId);
      
      // Listen for their stream
      call.on('stream', (remoteStream: MediaStream) => {
        console.log('Received stream from:', userId);
        
        // CRITICAL: Must dispatch to Redux!
        const dispatch = (window as any).__store.dispatch;
        if (dispatch) {
          dispatch(addUserStream(userId, remoteStream, 'camera'));
        }
      });
    }
  });
}
```

**createPeerCallChannel - Event Channel:**
```typescript
function createPeerCallChannel() {
  return eventChannel(emit => {
    const peer = peerService.getPeer();
    
    if (peer) {
      peer.on('call', (call) => {
        emit(call);
      });
    }
    
    return () => {
      // Cleanup
    };
  });
}
```

![Start Camera Detailed Flow](./images/start-camera-detailed.png)

## 3. Screen Sharing Flow

### Overview

Screen sharing process:
1. Check if anyone else is sharing
2. Request screen capture permission
3. Get display media stream
4. Notify server
5. Server broadcasts to all participants
6. Establish WebRTC connections for screen stream

### Sequence Diagram
```
User A            Client A          Server          Other Clients
  │                  │                │                   │
  ├─Click Share─────►│                │                   │
  │                  │                │                   │
  │                  ├─1. Check if───►│                   │
  │                  │   sharing      │                   │
  │                  │                │                   │
  │◄─Select Screen──┤                │                   │
  │                  │                │                   │
  │                  ├─2. getDisplay──►Browser            │
  │                  │   Media        │                   │
  │                  │                │                   │
  │                  ├─3. Notify──────►                   │
  │                  │   server       │                   │
  │                  │                │                   │
  │                  │                ├─4. Broadcast─────►│
  │                  │                │   'screen-started'│
  │                  │                │                   │
  │                  ├─5. Call all──────WebRTC───────────►│
  │                  │   users        │                   │
  │                  │                │                   │
  │◄─Sharing Active──┤                │                   │
```

![Screen Share Sequence](./images/screen-share-sequence.png)

### Code Walkthrough

**Start Screen Share:**
```typescript
function* handleStartScreenShare() {
  try {
    const state: RootState = yield select();
    
    // 1. Check if someone already sharing
    if (state.screen.sharingUserId) {
      yield put(startScreenShareFailure(
        'Someone is already sharing screen'
      ));
      return;
    }

    // 2. Get screen stream
    const screenStream: MediaStream = yield call(
      navigator.mediaDevices.getDisplayMedia,
      { 
        video: {
          cursor: 'always',
          displaySurface: 'monitor'
        }
      }
    );
    
    console.log('Screen stream obtained:', screenStream.id);

    // 3. Listen for user stopping via browser UI
    screenStream.getVideoTracks()[0].onended = () => {
      console.log('Screen share stopped by user');
      store.dispatch(stopScreenShare());
    };

    // 4. Save to Redux
    yield put(startScreenShareSuccess(screenStream));

    // 5. Notify server
    const socket = socketService.getSocket();
    if (socket) {
      socket.emit(
        'start-screen-share', 
        state.room.roomId, 
        state.room.userId
      );
      console.log('Notified server about screen share');
    }

    // 6. Call all users with screen stream
    yield call(callExistingUsersWithScreen, screenStream);

  } catch (error) {
    console.error('Screen share error:', error);
    
    if (error.name === 'NotAllowedError') {
      yield put(startScreenShareFailure('Permission denied'));
    } else {
      yield put(startScreenShareFailure(error.message));
    }
  }
}
```

**callExistingUsersWithScreen:**
```typescript
function* callExistingUsersWithScreen(screenStream: MediaStream) {
  const state: RootState = yield select();
  const { users } = state.room;
  
  console.log('Calling users with screen stream:', Object.keys(users));

  Object.keys(users).forEach((userId) => {
    // Place call with screen stream
    const call = peerService.callPeer(userId, screenStream, 'screen');
    
    if (call) {
      console.log('Sent screen stream to:', userId);
      
      // Screen share is one-way, we don't expect stream back
      call.on('stream', (remoteStream: MediaStream) => {
        console.log('Unexpected stream from:', userId);
      });
    }
  });
}
```

**Server - Screen Share Handlers:**
```typescript
socket.on('start-screen-share', (roomId: string, userId: string) => {
  console.log(`User ${userId} started screen share in ${roomId}`);
  
  // Notify all in room
  socket.to(roomId).emit('screen-share-started', userId);
});

socket.on('stop-screen-share', (roomId: string, userId: string) => {
  console.log(`User ${userId} stopped screen share in ${roomId}`);
  
  // Notify all in room
  socket.to(roomId).emit('screen-share-stopped', userId);
});
```

**Client - Receiving Screen Share:**
```typescript
socket.on('screen-share-started', (userId: string) => {
  console.log('User started screen sharing:', userId);
  dispatch(screenShareStarted(userId));
  
  // Screen stream will arrive via WebRTC call
  // Handled automatically in handleIncomingCall saga
});

socket.on('screen-share-stopped', (userId: string) => {
  console.log('User stopped screen sharing:', userId);
  dispatch(screenShareStopped(userId));
});
```

**Stop Screen Share:**
```typescript
function* handleStopScreenShare() {
  try {
    const state: RootState = yield select();
    const screenStream = state.screen.localScreenStream;

    if (screenStream) {
      // Stop all tracks
      screenStream.getTracks().forEach(track => {
        track.stop();
      });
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

    // Clear state
    yield put(stopScreenShareSuccess());

  } catch (error) {
    console.error('Stop screen share error:', error);
  }
}
```

![Screen Share Flow Detailed](./images/screen-share-flow-detailed.png)

## 4. Leave Room Flow

### Overview

When user leaves:
1. Stop all media streams
2. Close all peer connections
3. Notify server
4. Server broadcasts to others
5. Cleanup local state

### Sequence Diagram
```
User              Client            Server          Other Clients
  │                 │                 │                   │
  ├─Click Leave────►│                 │                   │
  │                 │                 │                   │
  │                 ├─1. Stop camera  │                   │
  │                 │                 │                   │
  │                 ├─2. Stop screen  │                   │
  │                 │                 │                   │
  │                 ├─3. Close peers  │                   │
  │                 │                 │                   │
  │                 ├─4. Notify───────►                   │
  │                 │   server        │                   │
  │                 │                 │                   │
  │                 │                 ├─5. Broadcast─────►│
  │                 │                 │   'user-left'     │
  │                 │                 │                   │
  │                 ├─6. Disconnect   │                   │
  │                 │   socket        │                   │
  │                 │                 │                   │
  │                 ├─7. Clear state  │                   │
  │                 │                 │                   │
  │◄─Left Room──────┤                 │                   │
```

![Leave Room Flow](./images/leave-room-flow.png)

### Code Walkthrough

**leaveRoom Saga:**
```typescript
function* handleLeaveRoom() {
  try {
    const state: RootState = yield select();

    // 1. Stop camera if active
    if (state.media.localStream) {
      console.log('Stopping camera');
      yield put(stopCamera());
    }

    // 2. Stop screen share if active
    if (state.screen.localScreenStream) {
      console.log('Stopping screen share');
      yield put(stopScreenShare());
    }

    // 3. Notify server
    const socket = socketService.getSocket();
    if (socket) {
      socket.emit('leave-room', state.room.roomId, state.room.userId);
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
    // Still try to clean up
    yield put(leaveRoomSuccess());
  }
}
```

**stopCamera Helper:**
```typescript
function* handleStopCamera() {
  const state: RootState = yield select();
  const localStream = state.media.localStream;

  if (localStream) {
    // Stop all tracks
    localStream.getTracks().forEach(track => {
      track.stop();
      console.log('Stopped track:', track.kind);
    });
  }

  yield put(stopCameraSuccess());
}
```

**Server Handler:**
```typescript
socket.on('leave-room', (roomId: string, userId: string) => {
  console.log(`User ${userId} leaving room ${roomId}`);

  // Remove from room
  const room = rooms.get(roomId);
  if (room) {
    room.delete(userId);
    
    // Delete room if empty
    if (room.size === 0) {
      rooms.delete(roomId);
      console.log(`Room ${roomId} deleted (empty)`);
    }
  }

  // Notify others
  socket.to(roomId).emit('user-left', userId);
  
  // Leave Socket.IO room
  socket.leave(roomId);
  
  console.log(`User ${userId} left room ${roomId}`);
});

socket.on('disconnect', () => {
  console.log('Socket disconnected:', socket.id);
  
  // Clean up all rooms this socket was in
  rooms.forEach((users, roomId) => {
    users.forEach(userId => {
      if (/* socket belongs to userId */) {
        users.delete(userId);
        socket.to(roomId).emit('user-left', userId);
      }
    });
  });
});
```

**Other Clients Handle user-left:**
```typescript
socket.on('user-left', (userId: string) => {
  console.log('User left:', userId);
  dispatch(userLeft(userId));
  
  // Redux reducer will remove user from state
  // React components will automatically re-render
});
```

**Redux Reducer:**
```typescript
case USER_LEFT:
  const { [action.payload]: removed, ...remainingUsers } = state.users;
  return {
    ...state,
    users: remainingUsers
  };
```

## 5. Complete Connection Flow

### Full Sequence Diagram
```
User A         Client A       Server       Client B       User B
  │               │             │             │             │
  │ 1. Join       │             │             │             │
  ├──────────────►│             │             │             │
  │               ├─join-room──►│             │             │
  │               │             ├─get-users──►│             │
  │               │◄─[User B]───┤             │             │
  │               │             ├─user-joined►│             │
  │               │             │             │             │
  │ 2. Start Cam  │             │             │             │
  ├──────────────►│             │             │             │
  │               │getUserMedia │             │             │
  │               │◄─stream─────┤             │             │
  │               │             │             │             │
  │ 3. Call B     │             │             │             │
  │               ├─────────WebRTC Call──────►│             │
  │               │   (offer + stream)        │             │
  │               │             │             ├─answer──────►│
  │               │             │             │ (stream)    │
  │               │◄────────WebRTC Stream─────┤             │
  │               │             │             │             │
  │               ├─add to Redux│             ├─add to Redux│
  │               │             │             │             │
  │ 4. See B      │             │             │ 4. See A    │
  │◄──────────────┤             │             │◄────────────┤
```

![Complete Connection Sequence](./images/complete-connection-sequence.png)

### Timeline Breakdown

**T=0s - User A Joins**
```
✓ PeerJS initialized (ID: user-a-123)
✓ Socket.IO connected
✓ Emitted 'join-room'
✓ Received existing users: [user-b-456]
✓ Added User B to Redux
```

**T=2s - User A Starts Camera**
```
✓ Got MediaStream from browser
✓ Saved to Redux
✓ Started listening for incoming calls (fork)
✓ Calling User B...
  - Created peer connection
  - Sent offer with stream
```

**T=3s - User B Receives Call**
```
✓ Incoming call detected
✓ Answered with local stream
✓ Sent answer back to User A
```

**T=4s - Streams Established**
```
✓ User A received stream from User B
✓ User B received stream from User A
✓ Both users added streams to Redux
✓ React components re-render
✓ Videos displayed in grid
```

**Result: Both users see each other!**

### Common Flow Issues

**Issue 1: Users Don't See Each Other**

**Symptom:**
```
User A sees: [Self]
User B sees: [Self]
```

**Diagnosis:**
```javascript
// Check Redux state
state.room.users  // Should have other users
// If empty → Socket.IO issue
// If has users but no streams → WebRTC issue
```

**Solution:**
- Verify Socket.IO connection
- Check `callExistingUsers` is called
- Verify using `fork` not `call` for `handleIncomingCalls`

**Issue 2: One-Way Video**

**Symptom:**
```
User A sees: [Self, User B]  ✓
User B sees: [Self]          ✗
```

**Diagnosis:**
```javascript
// User B's callExistingUsers didn't dispatch streams
// Check call.on('stream') has dispatch
```

**Solution:**
- Add dispatch in `callExistingUsers` callback
- Restart both clients

**Issue 3: Delayed Connection**

**Symptom:**
```
Connection takes 10+ seconds
```

**Diagnosis:**
- ICE candidate gathering slow
- No STUN server configured
- Firewall blocking UDP

**Solution:**
- Configure STUN server
- Check firewall settings
- Use TURN server if needed

## Flow Diagrams Summary

### Key Flows

1. **Join Room** → Socket.IO setup, get existing users
2. **Start Camera** → Get media, fork incoming calls, call existing users
3. **Screen Share** → Get display media, notify server, broadcast
4. **Leave Room** → Stop media, close connections, cleanup

### Critical Patterns

- **fork vs call** - Use `fork` for background tasks
- **Event channels** - Handle peer events in sagas
- **Dispatch in callbacks** - Add streams to Redux from WebRTC callbacks
- **Cleanup on unmount** - Stop tracks, close connections

### Debug Checklist

For any flow issue:

- [ ] Check browser console (F12)
- [ ] Check Redux DevTools state
- [ ] Check server logs
- [ ] Verify Socket.IO events
- [ ] Verify PeerJS connection
- [ ] Check network tab for WebRTC
- [ ] Test with 2 different browsers first

![Flow Debug Checklist](./images/flow-debug-checklist.png)