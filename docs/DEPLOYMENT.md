# Deployment Guide

## Local Development Setup

### Prerequisites

- Node.js 16+ installed
- Git installed
- Modern browser (Chrome/Edge recommended)

### Clone Repository
```bash
git clone https://github.com/DSVT696/videoconference-proj
cd videoconference-proj
```

### Step 1: Configure Server

Server runs on localhost by default. No configuration needed for local development.
```bash
cd server
npm install
npm run dev
```

Server starts on:
- Socket.IO: `http://localhost:3001`
- PeerJS: `http://localhost:3002`

### Step 2: Configure Client

Edit `client/src/config.ts`:
```typescript
export const SERVER_CONFIG = {
    socketUrl: 'http://localhost:3001',
    
    peerConfig: {
        host: 'localhost',
        port: 3002,
        path: '/peerjs'
    }
};
```

### Step 3: Start Client
```bash
cd client
npm install
npm start
```

Opens at: `http://localhost:3000`

### Step 4: Test Locally

1. Open multiple browser tabs/windows
2. Enter different usernames
3. Enter same Room ID
4. Select different positions (1, 2, 3, or 4)
5. Allow camera/microphone permissions

## Local Network Deployment (LAN)

For connecting multiple PCs in the same network:

### Step 1: Find Server IP

**Windows:**
```bash
ipconfig
# Look for: IPv4 Address: 192.168.X.XXX
```

**Mac/Linux:**
```bash
ifconfig | grep inet
# Look for: inet 192.168.X.XXX
```

Example: `192.168.1.100`

### Step 2: Update Client Configuration

On **all client PCs**, edit `client/src/config.ts`:
```typescript
export const SERVER_CONFIG = {
    socketUrl: 'http://192.168.1.100:3001',
    
    peerConfig: {
        host: '192.168.1.100',
        port: 3002,
        path: '/peerjs'
    }
};
```

Replace `192.168.1.100` with your actual server IP.

### Step 3: Start Server on One PC
```bash
cd server
npm install
npm run dev
```

### Step 4: Start Clients on All PCs
```bash
cd client
npm install
npm start
```

### Step 5: Configure Firewall

**Windows - Allow ports 3001, 3002:**
```powershell
netsh advfirewall firewall add rule name="VideoConf-SocketIO" dir=in action=allow protocol=TCP localport=3001
netsh advfirewall firewall add rule name="VideoConf-PeerJS" dir=in action=allow protocol=TCP localport=3002
```

**Mac:**
System Preferences → Security & Privacy → Firewall Options → Allow incoming connections

**Linux (ufw):**
```bash
sudo ufw allow 3001/tcp
sudo ufw allow 3002/tcp
sudo ufw reload
```

## Production Server Deployment

### Prerequisites

- Ubuntu 20.04+ server with public IP
- Domain name (optional but recommended)
- Root or sudo access

### Step 1: Install Node.js
```bash
# Install Node.js 18 LTS
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify installation
node --version
npm --version
```

### Step 2: Install Git and Clone Repository
```bash
sudo apt-get install git
git clone https://github.com/duaskl/videoconf_spmm.git
cd videoconf_spmm
```

### Step 3: Install PM2 (Process Manager)
```bash
sudo npm install -g pm2
```

### Step 4: Configure Server

Server uses environment variables for production:

Create `server/.env`:
```env
NODE_ENV=production
PORT=3001
PEER_PORT=3002
```

### Step 5: Build and Start Server
```bash
cd server
npm install --production
pm2 start src/index.ts --name videoconf-server
pm2 save
pm2 startup
```

Verify server is running:
```bash
pm2 status
pm2 logs videoconf-server
```

### Step 6: Configure Client for Production

Edit `client/src/config.ts`:
```typescript
export const SERVER_CONFIG = {
    // Use your server's public IP or domain
    socketUrl: 'https://your-domain.com:3001',
    
    peerConfig: {
        host: 'your-domain.com',
        port: 3002,
        path: '/peerjs',
        secure: true  // Enable for HTTPS
    }
};
```

### Step 7: Build Client
```bash
cd client
npm install
npm run build
```

Output will be in `client/dist/`

### Step 8: Serve Client with Nginx

Install Nginx:
```bash
sudo apt-get install nginx
```

Create Nginx configuration `/etc/nginx/sites-available/videoconf`:
```nginx
server {
    listen 80;
    server_name your-domain.com;
    
    # Client application
    location / {
        root /path/to/videoconf_spmm/client/dist;
        try_files $uri $uri/ /index.html;
    }
    
    # Socket.IO proxy
    location /socket.io/ {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
    
    # PeerJS proxy
    location /peerjs/ {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/videoconf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 9: Configure HTTPS with Let's Encrypt

Install Certbot:
```bash
sudo apt-get install certbot python3-certbot-nginx
```

Obtain certificate:
```bash
sudo certbot --nginx -d your-domain.com
```

Certbot will automatically update Nginx configuration for HTTPS.

### Step 10: Configure Firewall (UFW)
```bash
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 3001/tcp
sudo ufw allow 3002/tcp
sudo ufw enable
```

### Step 11: Update Client Configuration for HTTPS

Edit `client/src/config.ts`:
```typescript
export const SERVER_CONFIG = {
    socketUrl: 'https://your-domain.com',
    
    peerConfig: {
        host: 'your-domain.com',
        port: 443,
        path: '/peerjs',
        secure: true
    }
};
```

Rebuild client:
```bash
cd client
npm run build
```

### Step 12: Setup Auto-Start on Boot
```bash
# PM2 already configured with pm2 startup
# Verify with:
sudo systemctl status pm2-root
```

## TURN Server Setup (Optional but Recommended)

For users behind strict firewalls/NAT, configure a TURN server.

### Install coturn
```bash
sudo apt-get install coturn
```

### Configure coturn

Edit `/etc/turnserver.conf`:
```conf
listening-port=3478
fingerprint
lt-cred-mech
use-auth-secret
static-auth-secret=YOUR_SECRET_KEY
realm=your-domain.com
total-quota=100
stale-nonce=600
cert=/etc/letsencrypt/live/your-domain.com/cert.pem
pkey=/etc/letsencrypt/live/your-domain.com/privkey.pem
no-stdout-log
```

Enable and start:
```bash
sudo systemctl enable coturn
sudo systemctl start coturn
```

### Update Client Configuration

Edit `client/src/services/peer.ts`:
```typescript
const iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    {
        urls: 'turn:your-domain.com:3478',
        username: 'username',
        credential: 'YOUR_SECRET_KEY'
    }
];

this.peer = new Peer(userId, {
    host: SERVER_CONFIG.peerConfig.host,
    port: SERVER_CONFIG.peerConfig.port,
    path: SERVER_CONFIG.peerConfig.path,
    config: { iceServers }
});
```

## Monitoring and Logs

### View Server Logs
```bash
pm2 logs videoconf-server
pm2 logs videoconf-server --lines 100
```

### Monitor Server Status
```bash
pm2 status
pm2 monit
```

### View Nginx Logs
```bash
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### Restart Services
```bash
# Restart server
pm2 restart videoconf-server

# Restart Nginx
sudo systemctl restart nginx

# Restart coturn (if installed)
sudo systemctl restart coturn
```

## Environment-Specific Configuration

### Development (localhost)
```typescript
export const SERVER_CONFIG = {
    socketUrl: 'http://localhost:3001',
    peerConfig: {
        host: 'localhost',
        port: 3002,
        path: '/peerjs'
    }
};
```

### Local Network (LAN)
```typescript
export const SERVER_CONFIG = {
    socketUrl: 'http://192.168.1.100:3001',
    peerConfig: {
        host: '192.168.1.100',
        port: 3002,
        path: '/peerjs'
    }
};
```

### Production (HTTPS)
```typescript
export const SERVER_CONFIG = {
    socketUrl: 'https://your-domain.com',
    peerConfig: {
        host: 'your-domain.com',
        port: 443,
        path: '/peerjs',
        secure: true
    }
};
```

## Troubleshooting

### Server Won't Start

Check if ports are already in use:
```bash
sudo lsof -i :3001
sudo lsof -i :3002
```

Kill conflicting processes:
```bash
sudo kill -9 PID
```

### Connection Issues

1. **Check firewall:**
```bash
sudo ufw status
```

2. **Verify services are running:**
```bash
pm2 status
sudo systemctl status nginx
```

3. **Check server logs:**
```bash
pm2 logs videoconf-server
```

4. **Test Socket.IO connection:**
```bash
curl http://localhost:3001/socket.io/
```

5. **Test PeerJS server:**
```bash
curl http://localhost:3002/peerjs
```

### WebRTC Connection Fails

1. **Check STUN/TURN server configuration**
2. **Verify firewall allows UDP ports 49152-65535**
3. **Check browser console for errors (F12)**
4. **Ensure HTTPS is enabled for production**

### Position Conflicts

If users see "Position taken" errors:
1. Check server logs for position allocation
2. Verify `room.userPositions` Map is correctly maintained
3. Ensure users select different positions
4. Restart server to clear stale positions

## Performance Optimization

### Server-Side
```bash
# Increase Node.js memory limit
pm2 start src/index.ts --name videoconf-server --node-args="--max-old-space-size=4096"
```

### Client-Side

Adjust video constraints in `client/src/ducks/media.ts`:
```typescript
// Lower quality for better performance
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

### Nginx Optimization

Add to Nginx configuration:
```nginx
# Enable gzip compression
gzip on;
gzip_types text/plain text/css application/json application/javascript;

# Enable caching
location ~* \.(jpg|jpeg|png|gif|ico|css|js)$ {
    expires 1y;
    add_header Cache-Control "public, immutable";
}
```

## Security Best Practices

1. **Enable HTTPS** - Use Let's Encrypt certificates
2. **Implement authentication** - Add JWT tokens (future work)
3. **Restrict CORS** - Update server CORS policy for known domains only
4. **Add rate limiting** - Prevent DoS attacks
5. **Use strong passwords** - For TURN server credentials
6. **Regular updates** - Keep Node.js and dependencies updated
7. **Monitor logs** - Check for suspicious activity
8. **Backup data** - If storing any persistent data

## Backup and Updates

### Update Application
```bash
cd videoconf_spmm
git pull origin main

# Update server
cd server
npm install
pm2 restart videoconf-server

# Update client
cd ../client
npm install
npm run build
```

### Backup Configuration
```bash
# Backup important files
cp client/src/config.ts ~/backups/
cp server/.env ~/backups/
cp /etc/nginx/sites-available/videoconf ~/backups/
```

## Support

For issues:
1. Check server logs: `pm2 logs videoconf-server`
2. Check browser console (F12)
3. Verify network connectivity
4. Review GitHub issues: https://github.com/DSVT696/videoconference-proj/issues