# Deployment Guide

## Local Network Deployment

### Prerequisites

- All PCs on same LAN
- Node.js 16+ installed
- Firewall allows ports 3001, 3002

### Step 1: Find Server IP

**Windows:**
```bash
ipconfig
# Look for: IPv4 Address: 192.168.1.XXX
```

**Mac/Linux:**
```bash
ifconfig | grep inet
# Look for: inet 192.168.1.XXX
```

Example: `192.168.1.100`

### Step 2: Start Server
```bash
cd server
npm install    # First time only
npm run dev
```

Running on:
- Socket.IO: `http://192.168.1.100:3001`
- PeerJS: `http://192.168.1.100:3002`

![Server Running in Terminal](./images/server-running.png)

### Step 3: Configure Clients

Create `client/.env.local` on each PC:
```env
REACT_APP_SERVER_URL=http://192.168.1.100:3001
REACT_APP_PEER_HOST=192.168.1.100
REACT_APP_PEER_PORT=3002
```

Replace `192.168.1.100` with your server IP.

### Step 4: Start Clients
```bash
cd client
npm install    # First time only
npm start
```

Opens at: `http://localhost:8080`

![Client Interface](./images/client-interface.png)

### Step 5: Join Room

1. Enter username
2. Enter same Room ID for all users
3. Click "Join Room"
4. Allow camera/microphone

![Join Room Form](./images/join-room-form.png)

## Internet Deployment with ngrok

### Why ngrok?

ngrok creates secure tunnels to expose local servers to the Internet. Required for:
- Remote participants outside LAN
- Testing from different networks
- Demo/presentation purposes

### ngrok Setup

#### 1. Create Account

Sign up at [ngrok.com](https://ngrok.com)

#### 2. Install ngrok

**Windows:**
Download from [ngrok.com/download](https://ngrok.com/download)

**Mac:**
```bash
brew install ngrok/ngrok/ngrok
```

#### 3. Authenticate
```bash
ngrok config add-authtoken YOUR_AUTH_TOKEN
```

Get token from [dashboard](https://dashboard.ngrok.com/get-started/your-authtoken).

### Create Static Domains

Go to: https://dashboard.ngrok.com/domains

Create **3 free static domains**:
1. `videoconf-client.ngrok-free.app` (for client - port 3000)
2. `videoconf-system.ngrok-free.app` (for Socket.IO - port 3001)
3. `videoconf-system1.ngrok-free.app` (for PeerJS - port 3002)

**Note**: Free ngrok tier provides static domains. Choose any available names.

![ngrok Dashboard with 3 Domains](./images/ngrok-dashboard.png)

### Configure ngrok

**Windows:**
```bash
notepad %USERPROFILE%\AppData\Local\ngrok\ngrok.yml
```

**Mac/Linux:**
```bash
nano ~/.ngrok2/ngrok.yml
```

**Add this configuration:**
```yaml
version: 2
authtoken: YOUR_TOKEN_ALREADY_HERE

tunnels:
  client:
    proto: http
    addr: 3000
    domain: videoconf-client.ngrok-free.app
    schemes:
      - https
  
  socket:
    proto: http
    addr: 3001
    domain: videoconf-system.ngrok-free.app
    schemes:
      - https
  
  peer:
    proto: http
    addr: 3002
    domain: videoconf-system1.ngrok-free.app
    schemes:
      - https
```

**Important**: Replace domain names with your actual ngrok domains.

Save file (Ctrl+S).

### Configure Client

#### Option A: Update config.ts (Recommended)

Edit `client/src/config.ts`:
```typescript
// Server configuration
export const SERVER_CONFIG = {
    // Socket.IO server (port 3001 → ngrok)
    socketUrl: 'https://videoconf-system.ngrok-free.app',

    // PeerJS server (port 3002 → ngrok)
    peerConfig: {
        host: 'videoconf-system1.ngrok-free.app',
        port: 443,        // ← CRITICAL: Use 443, not 3002!
        path: '/peerjs',
        secure: true      // ← CRITICAL: Must be true for HTTPS
    }
};
```

**Critical Notes:**
- **Port must be 443** (not 3002) - ngrok HTTPS default port
- **secure must be true** - for HTTPS connections
- **No `https://` prefix** for PeerJS host - just domain name

#### Option B: Environment Variables

Create `client/.env`:
```env
REACT_APP_SERVER_URL=https://videoconf-system.ngrok-free.app
REACT_APP_PEER_HOST=videoconf-system1.ngrok-free.app
REACT_APP_PEER_PORT=443
REACT_APP_PEER_SECURE=true
```

**Both local and remote users must use the same configuration!**

### Start Everything

**Terminal 1 - Server:**
```bash
cd server
npm run dev
```

Server starts on:
- Socket.IO: `localhost:3001`
- PeerJS: `localhost:3002`

**Terminal 2 - Client:**
```bash
cd client
npm start
```

Client starts on: `localhost:3000`

**Terminal 3 - ngrok:**
```bash
ngrok start --all
```

You should see:
```
Session Status                online
Account                       your-email@gmail.com (Plan: Hobbyist)
Version                       3.33.0
Region                        Europe (eu)
Latency                       15ms
Web Interface                 http://127.0.0.1:4040

Forwarding   https://videoconf-client.ngrok-free.app -> http://localhost:3000
Forwarding   https://videoconf-system.ngrok-free.app -> http://localhost:3001
Forwarding   https://videoconf-system1.ngrok-free.app -> http://localhost:3002

Connections                   ttl     opn     rt1     rt5     p50     p90
                              2       0       0.01    0.00    3.86    6.05
```

![ngrok Tunnels Running](./images/ngrok-tunnels.png)

### Share with Users

**Give everyone this link:**
```
https://videoconf-client.ngrok-free.app
```

**Room ID for testing:**
```
test-room
```

**Important**: All users (both local and remote) must access via ngrok URL, not localhost!

### Verify Setup

Open these URLs to check everything works:

1. **Client**: `https://videoconf-client.ngrok-free.app`
   - Should load the interface

2. **Socket.IO Health Check**: `https://videoconf-system.ngrok-free.app/health`
   - Should return: `{"status":"ok"}`

3. **PeerJS Server**: `https://videoconf-system1.ngrok-free.app/peerjs`
   - Should return PeerJS info

![Health Check Responses](./images/health-check-responses.png)

### Monitor Traffic

Open ngrok web interface: `http://127.0.0.1:4040`

Shows all HTTP requests to your tunnels in real-time.

![ngrok Inspector](./images/ngrok-inspector.png)

### Usage Instructions

#### For Local Users (in conference room):

1. Open: `https://videoconf-client.ngrok-free.app`
2. Enter username (e.g., "Camera1", "Camera2")
3. Enter Room ID (e.g., "conference-room")
4. Click "Join Room"
5. Allow camera/microphone permissions

#### For Remote Users:

1. Receive link from host: `https://videoconf-client.ngrok-free.app`
2. Open link in browser
3. Enter username (e.g., "Remote1")
4. Enter **same Room ID** as local users
5. Click "Join Room"
6. Allow camera/microphone permissions

**Critical**: Everyone must use the **exact same Room ID** - case sensitive!

## Troubleshooting ngrok

### Issue: Different Rooms Despite Same Room ID

**Symptom:** 2 users enter same Room ID but end up in separate rooms - can't see each other.

**Root Cause:** Local users connecting to `localhost`, remote users connecting to `ngrok` - different server instances.

**Solution:**

**ALL users (local + remote) must use ngrok URLs:**

Update `client/src/config.ts` (or `.env`):
```typescript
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

**Steps to fix:**
1. Stop all clients
2. Update `config.ts` with ngrok URLs
3. Restart clients: `npm start`
4. Clear browser cache (Ctrl+Shift+Delete)
5. All users reload: `https://videoconf-client.ngrok-free.app`
6. Enter **same Room ID**

**Verify both users connect to same server:**
- Open browser console (F12)
- Should see: `Socket connected` and `PeerJS connected`
- Check Redux DevTools → `state.room.users` should show other users

![Redux DevTools Showing Users](./images/redux-devtools.png)

### Issue: Client Can't Connect to Socket.IO

**Symptoms:**
- Stuck on "Connecting..."
- Console error: "Socket connection failed"

**Solutions:**

1. **Verify server is running:**
```bash
   cd server
   npm run dev
```

2. **Check ngrok is running:**
```bash
   ngrok start --all
```

3. **Verify config.ts or .env has correct URLs:**
```typescript
   socketUrl: 'https://videoconf-system.ngrok-free.app'
```

4. **Restart client after config changes:**
```bash
   npm start
```

5. **Clear browser cache** and reload

### Issue: PeerJS Connection Failed

**Symptoms:**
- Socket.IO connects but no video streams
- Console error: "PeerJS connection failed"

**Solutions:**

1. **CRITICAL - Check port is 443, not 3002:**
```typescript
   peerConfig: {
       host: 'videoconf-system1.ngrok-free.app',
       port: 443,        // ← Must be 443!
       secure: true      // ← Must be true!
   }
```

2. **Verify PeerJS server running:**
   - Server console should show: "PeerJS server listening on port 3002"

3. **Test PeerJS endpoint:**
   - Open: `https://videoconf-system1.ngrok-free.app/peerjs`
   - Should return JSON response

4. **Check ngrok tunnel is active:**
   - Look for: `https://videoconf-system1.ngrok-free.app -> localhost:3002`

![Console Showing Successful Connections](./images/console-connections.png)

### Issue: ngrok "Connection Refused"

**Symptoms:**
- ngrok shows "ERR_NGROK_3004"
- Tunnel status: "offline"

**Solutions:**

1. **Start servers BEFORE ngrok:**
```bash
   # Terminal 1
   cd server && npm run dev
   
   # Terminal 2
   cd client && npm start
   
   # Terminal 3 - LAST
   ngrok start --all
```

2. **Verify correct ports** (3000, 3001, 3002)

3. **Check authtoken:**
```bash
   ngrok config check
```

4. **Verify account supports 3 tunnels** (free tier allows this)

### Issue: "404 Not Found" on ngrok URLs

**Symptoms:**
- Client loads but shows 404
- Socket.IO or PeerJS returns 404

**Solutions:**

1. **Check ngrok.yml domain names match:**
   - In `ngrok.yml`: `domain: videoconf-client.ngrok-free.app`
   - Must match your actual ngrok domains

2. **Restart ngrok after config changes:**
```bash
   ngrok start --all
```

3. **Verify forwarding addresses:**
   - ngrok console should show correct `localhost` ports

### Issue: Screen Sharing Not Working

**Symptoms:**
- Share button doesn't work
- Permission denied error

**Solutions:**

1. **Must use HTTPS** - ngrok provides this automatically ✅
2. **Check browser supports screen sharing** (Chrome/Edge recommended)
3. **Grant permission** when browser prompts
4. **Only one user can share** - check if someone already sharing

![Screen Share Permission Dialog](./images/screen-share-permission.png)

### Common ngrok Commands

**Check ngrok version:**
```bash
ngrok version
```

**View current config:**
```bash
ngrok config check
```

**Update ngrok:**
```bash
# Windows: Download new version
# Mac:
brew upgrade ngrok
```

**Stop all tunnels:**
```
Ctrl+C in ngrok terminal
```

**Restart specific tunnel:**
```bash
# Not recommended - use "ngrok start --all"
ngrok http 3001 --domain=videoconf-system.ngrok-free.app
```

## Firewall Configuration

### Required Ports

**Server:**
- 3001 (Socket.IO)
- 3002 (PeerJS)

**Client:**
- 3000 (Client application)
- 8080 (Webpack Dev Server - optional)

**WebRTC:**
- UDP 49152-65535 (media streams)

### Allow Ports

**Windows:**
```powershell
netsh advfirewall firewall add rule name="Socket.IO" dir=in action=allow protocol=TCP localport=3001
netsh advfirewall firewall add rule name="PeerJS" dir=in action=allow protocol=TCP localport=3002
netsh advfirewall firewall add rule name="Client" dir=in action=allow protocol=TCP localport=3000
```

**Mac:**
System Preferences → Security & Privacy → Firewall Options

**Linux (ufw):**
```bash
sudo ufw allow 3001/tcp
sudo ufw allow 3002/tcp
sudo ufw allow 3000/tcp
sudo ufw reload
```

## Production Build

### Build Client
```bash
cd client
npm run build
```

Output: `client/dist/`

### Deploy Static Files

#### Option 1: Netlify

1. Go to [netlify.com](https://netlify.com)
2. Drag & drop `client/dist/` folder
3. Done!

#### Option 2: Vercel
```bash
cd client
npm install -g vercel
vercel deploy --prod
```

#### Option 3: GitHub Pages
```bash
cd client
npm run build

# Push dist/ to gh-pages branch
git subtree push --prefix dist origin gh-pages
```

#### Option 4: Python Server (testing)
```bash
cd client/dist
python3 -m http.server 8080
```

#### Option 5: nginx (production)
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    root /path/to/client/dist;
    index index.html;
    
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### Environment Variables for Production

Create `client/.env.production`:
```env
REACT_APP_SERVER_URL=https://your-production-server.com:3001
REACT_APP_PEER_HOST=your-production-server.com
REACT_APP_PEER_PORT=3002
REACT_APP_PEER_SECURE=true
```

Rebuild with production env:
```bash
npm run build
```

## Configuration Checklist

Before testing with remote users, verify:

- [ ] Server running on ports 3001, 3002
- [ ] Client running on port 3000
- [ ] ngrok tunnels active (all 3)
- [ ] `config.ts` has ngrok URLs with port 443
- [ ] `secure: true` in peerConfig
- [ ] All users access via ngrok URL (not localhost)
- [ ] Same Room ID for all users
- [ ] Browser permissions granted (camera/mic)

## Network Topology

### Local Network Only
```
Router (192.168.1.1)
    │
    ├── PC #1 (192.168.1.101) Camera
    ├── PC #2 (192.168.1.102) Camera
    ├── PC #3 (192.168.1.103) Camera
    ├── PC #4 (192.168.1.104) Display
    └── Server (192.168.1.100) Backend
```

All communication stays within LAN - fast and secure.

### Internet via ngrok
```
Internet
    │
    ├── Remote User 1 ──→ ngrok tunnel ──→ Local Server
    ├── Remote User 2 ──→ ngrok tunnel ──→ Local Server
    └── Remote User 3 ──→ ngrok tunnel ──→ Local Server
         │
         ├── Signaling: videoconf-system.ngrok-free.app (Socket.IO)
         ├── Signaling: videoconf-system1.ngrok-free.app (PeerJS)
         │
         └── Media: WebRTC P2P (direct peer-to-peer)
              │
              ▼
    Local Conference Room
         ├── PC #1 (Camera 1)
         ├── PC #2 (Camera 2)
         ├── PC #3 (Camera 3)
         └── PC #4 (Display)
              │
              ▼
         Local Server (localhost:3001, 3002)
              │
              ▼
         ngrok tunnels
```

![Network Topology with ngrok](./images/network-topology.png)

**Key Points:**
- **Signaling** (Socket.IO + PeerJS) goes through ngrok tunnels
- **Media streams** (video/audio) flow directly P2P between users
- **Both local and remote** users access via ngrok for unified connection

## Performance Optimization

### Recommendations

1. **Use wired Ethernet** instead of WiFi for terminals
2. **Close unnecessary applications** on client PCs
3. **Use modern browsers** (Chrome/Edge recommended)
4. **Limit participants** to < 10 for best performance
5. **Configure video quality** based on bandwidth:
```typescript
// Lower quality for slow networks
const constraints = {
  video: {
    width: { ideal: 640 },
    height: { ideal: 480 },
    frameRate: { ideal: 15 }
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true
  }
};
```

### Monitor Performance

**Check network stats in browser:**
```javascript
// Open console (F12)
peerConnection.getStats().then(stats => {
  stats.forEach(report => {
    if (report.type === 'inbound-rtp' && report.mediaType === 'video') {
      console.log('Bitrate:', report.bytesReceived);
      console.log('Packets lost:', report.packetsLost);
      console.log('Frame rate:', report.framesPerSecond);
    }
  });
});
```

**ngrok bandwidth monitoring:**
- Free tier: Limited bandwidth
- Paid tier: Higher limits
- Check usage at: https://dashboard.ngrok.com/usage

## Security Considerations

### Current Setup (Development)

⚠️ **Not secure for production:**
- No HTTPS on local server (ngrok adds HTTPS)
- No authentication
- No room passwords
- CORS allows any origin

### Production Recommendations

1. **Add HTTPS/TLS** - Use Let's Encrypt certificates
2. **Implement authentication** - JWT tokens for users
3. **Add room passwords** - Require password to join
4. **Restrict CORS** - Only allow known domains
5. **Add rate limiting** - Prevent DoS attacks
6. **Use TURN server** - For NAT traversal (coturn or Twilio)
7. **Session timeouts** - Auto-disconnect idle users
8. **Audit logging** - Track who joined when

### ngrok Security

**Free tier limitations:**
- Anyone with URL can access
- URL is public (not secret)
- Limited request inspection

**Paid tier features:**
- IP whitelisting
- HTTP authentication
- Custom domains
- TLS certificates

## Support

For issues:
1. Check server logs
2. Check browser console (F12)
3. Verify network connectivity
4. Review [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)
5. Check ngrok dashboard for errors

## Useful Links

- **ngrok Dashboard**: https://dashboard.ngrok.com
- **ngrok Documentation**: https://ngrok.com/docs
- **Localhost Testing**: http://localhost:8080
- **ngrok Inspector**: http://127.0.0.1:4040