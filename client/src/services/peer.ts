import Peer, { MediaConnection } from 'peerjs';
import { SERVER_CONFIG } from '../config';
import { ConnectionType } from '../types';

class PeerService {
    private peer: Peer | null = null;
    private connections: Map<string, { camera?: MediaConnection; screen?: MediaConnection }> = new Map();
    private onIncomingStreamCallback: ((userId: string, stream: MediaStream, type: ConnectionType) => void) | null = null;
    private onStreamRemovedCallback: ((userId: string, type: ConnectionType) => void) | null = null;

    initialize(userId: string): Promise<Peer> {
        return new Promise((resolve, reject) => {
            if (this.peer) {
                resolve(this.peer);
                return;
            }

            this.peer = new Peer(userId, {
                host: SERVER_CONFIG.peerConfig.host,
                port: SERVER_CONFIG.peerConfig.port,
                path: SERVER_CONFIG.peerConfig.path,
                debug: 2
            });

            this.peer.on('open', (id) => {
                console.log('PeerJS connected with ID:', id);
                resolve(this.peer!);
            });

            this.peer.on('error', (error) => {
                console.error('PeerJS error:', error);
                reject(error);
            });

            this.peer.on('call', (call) => {
                const type: ConnectionType = call.metadata?.type || 'camera';
                console.log('📞 Incoming call from:', call.peer, 'type:', type);

                // Answer the call, but gracefully handle state errors
                try {
                    call.answer();
                } catch (error: any) {
                    // These errors are harmless - connection is already working
                    if (!error?.message?.includes('wrong state')) {
                        console.warn('⚠️ Error answering call:', error);
                    }
                }

                call.on('stream', (remoteStream) => {
                    console.log('📺 Received stream from:', call.peer, 'type:', type);

                    if (!this.connections.has(call.peer)) {
                        this.connections.set(call.peer, {});
                    }
                    const peerConnections = this.connections.get(call.peer)!;
                    peerConnections[type] = call;

                    if (this.onIncomingStreamCallback) {
                        this.onIncomingStreamCallback(call.peer, remoteStream, type);
                    }
                });

                call.on('close', () => {
                    console.log('📴 Call closed from:', call.peer, 'type:', type);
                    const peerConnections = this.connections.get(call.peer);
                    if (peerConnections) {
                        delete peerConnections[type];
                    }

                    if (this.onStreamRemovedCallback) {
                        this.onStreamRemovedCallback(call.peer, type);
                    }
                });

                call.on('error', (error: any) => {
                    // Filter out harmless state errors
                    if (!error?.message?.includes('InvalidStateError') &&
                        !error?.message?.includes('wrong state')) {
                        console.error('❌ Call error from:', call.peer, 'type:', type, error);
                    }
                });
            });
        });
    }

    setOnIncomingStream(callback: (userId: string, stream: MediaStream, type: ConnectionType) => void): void {
        this.onIncomingStreamCallback = callback;
    }

    setOnStreamRemoved(callback: (userId: string, type: ConnectionType) => void): void {
        this.onStreamRemovedCallback = callback;
    }

    getPeer(): Peer | null {
        return this.peer;
    }

    callPeer(
        peerId: string,
        stream: MediaStream,
        type: ConnectionType
    ): MediaConnection | null {
        if (!this.peer) return null;

        const call = this.peer.call(peerId, stream, {
            metadata: { type }
        });

        if (!this.connections.has(peerId)) {
            this.connections.set(peerId, {});
        }

        const peerConnections = this.connections.get(peerId)!;
        peerConnections[type] = call;

        return call;
    }

    getConnection(peerId: string, type: ConnectionType): MediaConnection | undefined {
        return this.connections.get(peerId)?.[type];
    }

    closeConnection(peerId: string, type?: ConnectionType): void {
        const peerConnections = this.connections.get(peerId);
        if (!peerConnections) return;

        if (type) {
            peerConnections[type]?.close();
            delete peerConnections[type];
        } else {
            peerConnections.camera?.close();
            peerConnections.screen?.close();
            this.connections.delete(peerId);
        }
    }

    closeAllConnections(): void {
        this.connections.forEach((conns) => {
            conns.camera?.close();
            conns.screen?.close();
        });
        this.connections.clear();
    }

    destroy(): void {
        this.closeAllConnections();
        if (this.peer) {
            this.peer.destroy();
            this.peer = null;
        }
    }
}

export const peerService = new PeerService();