# Troubleshooting Guide

Common issues and solutions for the Multi-Monitor Video Conference System.

## Quick Diagnosis

### Symptoms Checklist

Use this table to quickly identify your issue:

| Symptom | Likely Cause | Section |
|---------|-------------|---------|
| Black camera screen | Browser permissions | [Camera Issues](#camera-issues) |
| Can't see other users | WebRTC connection failed | [Connection Issues](#connection-issues) |
| "Connection failed" error | Server not running or wrong IP | [Server Issues](#server-issues) |
| Different rooms, same ID | ngrok configuration mismatch | [ngrok Issues](#ngrok-issues) |
| Share button doesn't work | Not using HTTPS or permission denied | [Screen Share Issues](#screen-share-issues) |
| Echo in room | Microphone feedback loop | [Audio Issues](#audio-issues) |
| Choppy video | Network bandwidth issues | [Performance Issues](#performance-issues) |

## Camera Issues

### Issue: Camera Not Working

**Symptoms:**
- Black video screen
- "Permission denied" error
- getUserMedia failed
- No video tile appears

![Camera Permission Denied](./images/camera-permission-error.png)

**Solutions:**

#### 1. Check Browser Permissions

**Chrome/Edge:**
1. Click lock icon in address bar
2. Camera → Allow
3. Microphone → Allow
4. Reload page

**Firefox:**
1. Click shield/lock icon
2. Permissions → Camera → Allow
3. Permissions → Microphone → Allow
4. Reload page

**Safari:**
1. Safari → Preferences
2. Websites → Camera
3. Allow for your site
4. Reload page

![Browser Permission Prompt](./images/browser-permissions.png)

#### 2. Close Other Applications

Close any apps using camera:
- Zoom
- Microsoft Teams
- Skype
- OBS
- Discord

**Windows - Check what's using camera:**
```powershell
# Settings → Privacy → Camera
# See which apps have access
```

**Mac - Check camera usage:**
```bash
# Camera indicator (green light) shows if in use
# Check Activity Monitor for apps using camera
```

#### 3. Try Different Browser

Recommended browsers (in order):
1. **Chrome 90+** (best support)
2. **Edge 90+** (Chromium-based)
3. **Firefox 88+**
4. Safari 14+ (Mac only)

#### 4. Check Device Availability

Open browser console (F12) and run:
```javascript
navigator.mediaDevices.enumerateDevices()
  .then(devices => {
    console.log('Available devices:', devices);
    const cameras = devices.filter(d => d.kind === 'videoinput');
    console.log('Cameras found:', cameras.length);
  });
```

**Expected output:**
```javascript
Available devices: [
  { kind: 'videoinput', label: 'HD Webcam (05ac:8514)', ... },
  { kind: 'audioinput', label: 'Microphone (HD Webcam)', ... }
]
Cameras found: 1
```

#### 5. Test Camera Directly

Visit: https://www.webrtc-experiment.com/DetectRTC/

This will show:
- ✅ Camera detected: Yes/No
- ✅ Microphone detected: Yes/No
- ✅ WebRTC supported: Yes/No

![DetectRTC Test](./images/detectrtc-test.png)

### Issue: Wrong Camera Selected

**Symptom:** Built-in camera used instead of external webcam

**Solution:**

Add camera selection UI or manually specify device:
```typescript
// Get specific camera
const devices = await navigator.mediaDevices.enumerateDevices();
const cameras = devices.filter(d => d.kind === 'videoinput');

console.log('Available cameras:', cameras);
// Select desired camera by index or label

const stream = await navigator.mediaDevices.getUserMedia({
  video: { deviceId: cameras[1].deviceId } // Use 2nd camera
});
```

## Connection Issues

### Issue: Can't See Other Participants

**Symptoms:**
- Only see yourself in grid
- Other users not appearing
- Video tiles show "No stream"

![Only Self Visible](./images/only-self-visible.png)

**Diagnosis Steps:**

#### 1. Check Same Room ID

**Verify all users entered identical Room ID (case-sensitive):**
```
❌ User A: "test-room"
❌ User B: "Test-Room"  → Different!

✅ User A: "conference-room"
✅ User B: "conference-room"  → Same!
```

#### 2. Check Redux State

Open Redux DevTools (F12 → Redux tab):
```javascript
// Should see other users
state.room.users = {
  "user-123": { id: "user-123", cameraStream: null },
  "user-456": { id: "user-456", cameraStream: null }
}

// If empty → Socket.IO issue
// If has users but no streams → WebRTC issue
```

![Redux DevTools Users](./images/redux-devtools.png)

#### 3. Check Browser Console

Press F12 → Console tab, look for:

**Good signs:**
```
✓ Socket connected
✓ PeerJS connected with ID: user-123
✓ User joined: user-456
✓ Calling user: user-456
✓ Received stream from: user-456
```

**Bad signs:**
```
✗ Socket connection error
✗ PeerJS connection failed
✗ WebRTC connection failed
✗ ICE connection failed
```

![Console Connections](./images/console-connections.png)

#### 4. Check Server Connection

**Verify Socket.IO:**
```javascript
// In browser console
socket.connected  // Should be true
```

**Verify PeerJS:**
```javascript
// Should see in console
PeerJS connected with ID: user-xxxxx
```

**Solutions:**

**If Socket.IO not connected:**
1. Check server is running: `npm run dev`
2. Check server URL in config.ts
3. Check firewall allows port 3001
4. Restart client: Ctrl+Shift+R

**If PeerJS not connected:**
1. Check PeerJS server running (port 3002)
2. Verify port is 443 for ngrok (not 3002)
3. Check `secure: true` in config
4. Restart client

**If users in state but no streams:**
1. Check `callExistingUsers` is called
2. Verify using `fork` not `call` for `handleIncomingCalls`
3. Check WebRTC peer connection state
4. Try STUN/TURN server

### Issue: One-Way Video

**Symptom:**
```
User A sees: [Self, User B]  ✓
User B sees: [Self only]      ✗
```

**Cause:** User B's outgoing calls not sending streams to User A

**Solution:**

Check `callExistingUsers` has dispatch in callback:
```typescript
// ❌ WRONG
call.on('stream', (remoteStream) => {
  console.log('Received stream');
  // Missing dispatch!
});

// ✅ CORRECT
call.on('stream', (remoteStream) => {
  console.log('Received stream');
  dispatch(addUserStream(userId, remoteStream, 'camera'));
});
```

**Fix:**
1. Update code to include dispatch
2. Rebuild: `npm start`
3. Both users hard refresh: Ctrl+Shift+R

## Server Issues

### Issue: "Failed to Connect to Server"

**Symptoms:**
- "Connection refused" error
- Socket.IO timeout
- Stuck on "Connecting..."

![Connection Failed Error](./images/connection-failed.png)

**Solutions:**

#### 1. Verify Server is Running

**Check server terminal:**
```bash
cd server
npm run dev

# Should see:
✓ Socket.IO server listening on port 3001
✓ PeerJS server listening on port 3002
```

**Test server endpoints:**
```bash
# Socket.IO health check
curl http://localhost:3001/health
# Should return: {"status":"ok"}

# PeerJS info
curl http://localhost:3002/peerjs
# Should return JSON with PeerJS info
```

#### 2. Check Correct IP Address

**For local network deployment:**
```bash
# Find server IP
ipconfig  # Windows
ifconfig  # Mac/Linux

# Update client/.env.local
REACT_APP_SERVER_URL=http://192.168.1.100:3001
REACT_APP_PEER_HOST=192.168.1.100
REACT_APP_PEER_PORT=3002
```

**Verify IP matches in:**
- Server actual IP address
- Client config.ts or .env file

#### 3. Check Firewall

**Windows - Allow ports:**
```powershell
netsh advfirewall firewall add rule name="Socket.IO" dir=in action=allow protocol=TCP localport=3001
netsh advfirewall firewall add rule name="PeerJS" dir=in action=allow protocol=TCP localport=3002
```

**Mac - Check firewall:**
```
System Preferences → Security & Privacy → Firewall
Turn off or add exceptions for ports 3001, 3002
```

**Linux (ufw):**
```bash
sudo ufw allow 3001/tcp
sudo ufw allow 3002/tcp
sudo ufw status
```

#### 4. Check Network Configuration

**Ping server from client machine:**
```bash
ping 192.168.1.100

# Should see:
Reply from 192.168.1.100: bytes=32 time=1ms TTL=64
```

**Test port accessibility:**
```bash
# Windows
Test-NetConnection -ComputerName 192.168.1.100 -Port 3001

# Mac/Linux
nc -zv 192.168.1.100 3001
```

## ngrok Issues

### Issue: Different Rooms Despite Same Room ID

**Symptom:** Two users enter same Room ID but end up in separate rooms - can't see each other.

![Different Rooms Problem](./images/different-rooms-problem.png)

**Root Cause:** 

Local user connects to `localhost`, remote user connects to `ngrok` → different server instances.

**Diagnosis:**

Check what URLs users are using:
```javascript
// User A (local)
REACT_APP_SERVER_URL=http://localhost:3001  // ❌ Wrong!

// User B (remote)  
REACT_APP_SERVER_URL=https://videoconf-system.ngrok-free.app  // ✓
```

**Solution:**

**ALL users must use ngrok URLs (both local and remote):**

#### Step 1: Update config.ts
```typescript
// client/src/config.ts
export const SERVER_CONFIG = {
    socketUrl: 'https://videoconf-system.ngrok-free.app',
    peerConfig: {
        host: 'videoconf-system1.ngrok-free.app',
        port: 443,
        path: '/peerjs',
        secure: true
    }
};
```

#### Step 2: Restart Everything
```bash
# 1. Stop all clients (Ctrl+C)

# 2. Clear cache and rebuild
cd client
rm -rf node_modules/.cache
npm start

# 3. All users reload page
# Ctrl+Shift+R (hard refresh)
```

#### Step 3: Verify Same Server

**Both users open console (F12):**
```javascript
// Should see same base URL
Socket.IO connected to: https://videoconf-system.ngrok-free.app
PeerJS host: videoconf-system1.ngrok-free.app
```

#### Step 4: Test Connection

1. Both enter **exact same** Room ID
2. Check Redux DevTools → `state.room.users`
3. Should see each other in users list

### Issue: Client Can't Connect to Socket.IO via ngrok

**Symptoms:**
- "Socket connection failed" 
- ngrok tunnel shows 502 error
- Can't connect to server through ngrok

**Solutions:**

#### 1. Verify Server Running BEFORE ngrok
```bash
# Correct order:
# Terminal 1
cd server && npm run dev
# Wait for: ✓ Server listening on 3001

# Terminal 2  
cd client && npm start
# Wait for: ✓ Compiled successfully

# Terminal 3 - LAST!
ngrok start --all
```

#### 2. Check ngrok Tunnels Active
```bash
# ngrok terminal should show:
Forwarding  https://videoconf-system.ngrok-free.app -> http://localhost:3001  ✓
Forwarding  https://videoconf-system1.ngrok-free.app -> http://localhost:3002  ✓
```

#### 3. Test Endpoints
```bash
# Test Socket.IO
curl https://videoconf-system.ngrok-free.app/health
# Should return: {"status":"ok"}

# Test PeerJS  
curl https://videoconf-system1.ngrok-free.app/peerjs
# Should return JSON
```

#### 4. Check ngrok Inspector

Open: http://127.0.0.1:4040

![ngrok Inspector](./images/ngrok-inspector.png)

Look for:
- ✅ 200 OK responses
- ❌ 502 Bad Gateway (server not running)
- ❌ 404 Not Found (wrong URL)

### Issue: PeerJS Not Working via ngrok

**Symptoms:**
- Socket.IO connects but no video
- Console: "PeerJS connection failed"
- WebRTC connections don't establish

**Solutions:**

#### 1. CRITICAL - Port Must Be 443
```typescript
// ❌ WRONG
peerConfig: {
    host: 'videoconf-system1.ngrok-free.app',
    port: 3002,  // Wrong port!
    secure: false
}

// ✅ CORRECT  
peerConfig: {
    host: 'videoconf-system1.ngrok-free.app',
    port: 443,   // ngrok HTTPS default
    secure: true // Must be true!
}
```

#### 2. Verify PeerJS Server Running
```bash
# Server terminal should show:
✓ PeerJS server listening on port 3002
```

#### 3. Test PeerJS Endpoint
```bash
curl https://videoconf-system1.ngrok-free.app/peerjs

# Should return:
{
  "name": "PeerJS Server",
  "version": "0.6.1"
}
```

#### 4. Check Browser Console
```javascript
// Should see:
✓ PeerJS connected with ID: user-xxxxx

// Should NOT see:
✗ PeerJS connection error
✗ Failed to connect to PeerJS server
```

### Issue: ngrok "Tunnel Not Found"

**Symptom:** ngrok shows "Tunnel xyz not found"

**Cause:** Domain name in ngrok.yml doesn't match created domains

**Solution:**

#### 1. List Your Domains

Go to: https://dashboard.ngrok.com/domains

Note exact domain names (case-sensitive)

#### 2. Update ngrok.yml
```yaml
tunnels:
  client:
    domain: videoconf-client.ngrok-free.app  # ← Exact name
  socket:
    domain: videoconf-system.ngrok-free.app  # ← Exact name
  peer:
    domain: videoconf-system1.ngrok-free.app # ← Exact name
```

#### 3. Restart ngrok
```bash
ngrok start --all
```

## Screen Share Issues

### Issue: Share Button Doesn't Work

**Symptoms:**
- Click "Share Screen" - nothing happens
- Permission denied error
- "getDisplayMedia is not defined"

![Screen Share Not Working](./images/screen-share-error.png)

**Solutions:**

#### 1. Must Use HTTPS (or localhost)

Screen sharing requires secure context:

✅ **Works:**
- `https://videoconf-client.ngrok-free.app`
- `http://localhost:8080`

❌ **Doesn't work:**
- `http://192.168.1.100:8080`
- Any non-HTTPS remote URL

**Fix:** Use ngrok for remote access (provides HTTPS automatically)

#### 2. Check Browser Support

**Supported browsers:**
- Chrome 72+ ✅
- Edge 79+ ✅
- Firefox 66+ ✅
- Safari 13+ ⚠️ (limited support)

**Test support:**
```javascript
if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
  console.log('✓ Screen sharing supported');
} else {
  console.log('✗ Screen sharing NOT supported');
}
```

#### 3. Grant Permission

When prompted:
1. Select screen/window/tab to share
2. Click "Share"
3. **Don't** check "Don't ask again" until you're sure it works

![Screen Share Permission](./images/screen-share-permission.png)

#### 4. Check Only One User Sharing
```javascript
// Check Redux state
state.screen.sharingUserId

// If not null → someone already sharing
// Only one user can share at a time
```

### Issue: Screen Share Stops Immediately

**Symptom:** Share starts then stops after 1-2 seconds

**Cause:** User clicked "Stop Sharing" in browser UI

**Solution:**

Handle the `onended` event properly:
```typescript
screenStream.getVideoTracks()[0].onended = () => {
  console.log('User stopped sharing via browser');
  dispatch(stopScreenShare());
};
```

This is normal behavior - user can stop via browser controls.

## Audio Issues

### Issue: Echo in Conference Room

**Symptoms:**
- Hear your own voice with delay
- Feedback loop
- Audio keeps repeating

![Echo Problem](./images/echo-problem.png)

**Causes:**
1. Microphone picking up speaker output
2. Multiple devices in same room
3. No echo cancellation

**Solutions:**

#### 1. Use Headphones

**For remote users:**
- Always use headphones
- Prevents microphone from picking up speakers

#### 2. Mute Room Speakers

**For terminal PCs in conference room:**
```javascript
// Mute speakers, only use microphones
// Remote participants should NOT hear room speakers
```

#### 3. Enable Echo Cancellation
```typescript
const stream = await navigator.mediaDevices.getUserMedia({
  audio: {
    echoCancellation: true,  // ✓ Enable
    noiseSuppression: true,  // ✓ Enable  
    autoGainControl: true    // ✓ Enable
  }
});
```

#### 4. Reduce Speaker Volume

Lower volume on:
- Room speakers
- Monitor built-in speakers
- All audio output devices in room

### Issue: No Audio / Muted

**Symptom:** Can see video but no audio

**Solutions:**

#### 1. Check Microphone Permission

Same as camera permissions - browser must allow microphone access.

#### 2. Check Mute Button State
```javascript
// Verify in Redux DevTools
state.media.isMicOn  // Should be true
```

#### 3. Check Audio Track
```javascript
// Browser console
const audioTrack = localStream.getAudioTracks()[0];
console.log('Audio enabled:', audioTrack.enabled);
console.log('Muted:', audioTrack.muted);

// Should be:
// enabled: true
// muted: false
```

#### 4. Test Microphone

Visit: https://www.onlinemictest.com/

Verify microphone works in browser.

## Performance Issues

### Issue: Lag / Choppy Video

**Symptoms:**
- High latency (>1 second delay)
- Frames dropping
- Stuttering video
- Frozen video

![Choppy Video](./images/choppy-video.png)

**Solutions:**

#### 1. Check Network Speed

**Minimum requirements per user:**
- Upload: 2-3 Mbps
- Download: 2-3 Mbps

**Test speed:** https://www.speedtest.net/

**For 6 users in P2P mesh:**
- Upload needed: 10-15 Mbps per user
- Download needed: 10-15 Mbps per user

#### 2. Reduce Video Quality

Lower resolution and framerate:
```typescript
const stream = await navigator.mediaDevices.getUserMedia({
  video: {
    width: { ideal: 640 },   // Lower from 1280
    height: { ideal: 480 },  // Lower from 720
    frameRate: { ideal: 15 } // Lower from 30
  }
});
```

#### 3. Limit Participants

P2P performance degrades with many users:
- ✅ 2-6 users: Good performance
- ⚠️ 7-10 users: Acceptable
- ❌ 10+ users: Consider SFU architecture

#### 4. Use Wired Connection

**For terminal PCs:**
- Use Ethernet cable (not WiFi)
- Dedicated network if possible
- Quality of Service (QoS) prioritize video traffic

#### 5. Close Unnecessary Apps

Close bandwidth-heavy applications:
- Downloads/uploads
- Streaming services
- Other video calls
- Background updates

### Issue: High CPU Usage

**Symptom:** Browser using 80-100% CPU

**Solutions:**

#### 1. Enable Hardware Acceleration

**Chrome:**
```
Settings → System → Use hardware acceleration
```

**Check GPU usage:**
```
chrome://gpu
```

#### 2. Close Unused Tabs

Close all browser tabs except video conference.

#### 3. Update Browser

Use latest browser version for better performance.

#### 4. Reduce Grid Size

Limit visible video tiles:
```typescript
// Show max 9 videos at once
const maxVideos = 9;
```

## Debug Tools

### Browser Console Shortcuts

**Open Console:**
- Windows/Linux: `F12` or `Ctrl+Shift+I`
- Mac: `Cmd+Option+I`

**Useful commands:**
```javascript
// Check connections
console.log('Socket connected:', socket.connected);
console.log('Peer ID:', peer.id);

// Check streams
console.log('Local stream:', localStream);
console.log('Remote streams:', Object.keys(users));

// Check WebRTC stats
peerConnection.getStats().then(stats => {
  stats.forEach(report => console.log(report));
});

// Check Redux state
window.__REDUX_DEVTOOLS_EXTENSION_COMPOSE__
```

### Redux DevTools

![Redux DevTools](./images/redux-devtools.png)

**Install extension:**
- Chrome: https://chrome.google.com/webstore
- Search: "Redux DevTools"

**Use DevTools:**
1. F12 → Redux tab
2. View state tree
3. Check `room.users`
4. Check `media.localStream`
5. Check `screen.isSharing`

### ngrok Inspector

Open: http://127.0.0.1:4040

![ngrok Inspector Interface](./images/ngrok-inspector-interface.png)

**Shows:**
- All HTTP requests
- Request/response headers
- Status codes
- Response times

**Useful for:**
- Debugging API calls
- Checking CORS issues
- Monitoring traffic

### Network Tab

F12 → Network tab

**Filter by:**
- WS (WebSocket) - Socket.IO connections
- Media - Video/audio streams

**Look for:**
- Socket.IO connection: `socket.io/?EIO=4&transport=websocket`
- WebRTC candidates: ICE candidates
- STUN/TURN requests

![Network Tab WebSocket](./images/network-tab-websocket.png)

## Common Error Messages

### "NotAllowedError: Permission denied"

**Meaning:** User denied camera/microphone permission

**Fix:** Grant permissions in browser settings

### "NotFoundError: Requested device not found"

**Meaning:** No camera or microphone detected

**Fix:** 
- Connect camera/microphone
- Check device manager
- Try different USB port

### "OverconstrainedError"

**Meaning:** Requested resolution/framerate not supported

**Fix:** Lower video constraints:
```typescript
video: { width: { ideal: 640 }, height: { ideal: 480 } }
```

### "ICE connection failed"

**Meaning:** Cannot establish P2P connection

**Fix:**
- Check firewall allows UDP
- Configure STUN server
- Use TURN server for strict NAT

### "Transport close"

**Meaning:** Socket.IO connection dropped

**Fix:**
- Check server is running
- Check network connection
- Restart server and client

## Emergency Debugging Checklist

When everything fails, follow this checklist:

### 1. Verify Basic Setup

- [ ] Server running: `npm run dev` in server/
- [ ] Client running: `npm start` in client/
- [ ] Browser console open (F12)
- [ ] No errors in server terminal
- [ ] No errors in client terminal

### 2. Check Connections

- [ ] Socket.IO connected (console log)
- [ ] PeerJS connected (console log)
- [ ] Same server URL for all users
- [ ] Same Room ID for all users

### 3. Check State

- [ ] Redux DevTools shows users
- [ ] `state.room.isJoined === true`
- [ ] `state.media.localStream` exists
- [ ] Browser has camera/mic permission

### 4. Nuclear Option

If nothing else works:
```bash
# 1. Stop everything
Ctrl+C on all terminals

# 2. Clear cache
cd client
rm -rf node_modules/.cache
rm -rf dist/

# 3. Restart server
cd server
npm run dev

# 4. Restart client  
cd client
npm start

# 5. Hard refresh browser
Ctrl+Shift+R

# 6. Try incognito/private mode
# Rules out extension conflicts
```

## Getting Help

### Before Asking for Help

Collect this information:

1. **Browser & OS:**
   - Browser: Chrome 90.0.4430.93
   - OS: Windows 10

2. **Error messages:**
   - Copy from console (F12)
   - Screenshot if visual issue

3. **Network setup:**
   - Local network or ngrok?
   - Server IP address
   - Client URLs

4. **What you tried:**
   - List troubleshooting steps already taken

5. **Redux state:**
   - Screenshot of Redux DevTools

### Create Issue on GitHub

Include:
- Clear description of problem
- Steps to reproduce
- Expected vs actual behavior
- Screenshots/logs
- Environment info

### Check Existing Documentation

- [README.md](./README.md) - Overview
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System design
- [FLOW.md](./FLOW.md) - Process flows
- [DEPLOYMENT.md](./DEPLOYMENT.md) - Setup guide

## Useful Links

- **WebRTC Troubleshooting:** https://webrtc.github.io/samples/
- **Test WebRTC:** https://test.webrtc.org/
- **ngrok Status:** https://status.ngrok.com/
- **Can I Use (Browser support):** https://caniuse.com/?search=webrtc