import React from 'react';
import { User } from '../types';

interface ScreenShareOnlyGridProps {
    users: Record<string, User>;
    localScreenStream: MediaStream | null;
    isSharing: boolean;
    userId: string | null;
}

interface ScreenShareItem {
    id: string;
    stream: MediaStream;
    label: string;
}

export const ScreenShareOnlyGrid: React.FC<ScreenShareOnlyGridProps> = ({
                                                                            users,
                                                                            localScreenStream,
                                                                            isSharing,
                                                                            userId
                                                                        }) => {
    const screenStreams: ScreenShareItem[] = [];

    // Add local screen share if sharing
    if (localScreenStream && isSharing && userId) {
        screenStreams.push({
            id: `${userId}-screen`,
            stream: localScreenStream,
            label: 'You (Screen Share)'
        });
    }

    // Add remote screen shares
    Object.values(users).forEach((user) => {
        if (user.screenStream) {
            screenStreams.push({
                id: `${user.id}-screen`,
                stream: user.screenStream,
                label: `${user.id.substring(0, 15)} (Screen Share)`
            });
        }
    });

    if (screenStreams.length === 0) {
        return (
            <div style={{
                height: '100vh',
                width: '100vw',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#1a1a1a',
                color: 'white'
            }}>
                <div style={{
                    textAlign: 'center'
                }}>
                    <div style={{ fontSize: '64px', marginBottom: '20px' }}>🖥️</div>
                    <h2 style={{ marginBottom: '10px', fontSize: '32px' }}>Waiting for Screen Share</h2>
                    <p style={{ color: '#999', fontSize: '18px' }}>No participants are sharing their screen yet</p>
                </div>
            </div>
        );
    }

    // If only one screen share, show it fullscreen
    if (screenStreams.length === 1) {
        const singleStream = screenStreams[0];

        return (
            <div style={{
                height: '100vh',
                width: '100vw',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#000',
                position: 'relative'
            }}>
                <video
                    ref={(video) => {
                        if (video && singleStream.stream) {
                            video.srcObject = singleStream.stream;
                        }
                    }}
                    autoPlay
                    playsInline
                    style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'contain'
                    }}
                />
                <div style={{
                    position: 'absolute',
                    bottom: '20px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                    padding: '10px 20px',
                    borderRadius: '8px',
                    color: 'white',
                    fontSize: '16px'
                }}>
                    {singleStream.label}
                </div>
            </div>
        );
    }

    // Multiple screen shares - show in grid
    const gridColumns = screenStreams.length === 2 ? 2 : Math.ceil(Math.sqrt(screenStreams.length));

    return (
        <div style={{
            height: '100vh',
            width: '100vw',
            display: 'grid',
            gridTemplateColumns: `repeat(${gridColumns}, 1fr)`,
            gap: '10px',
            padding: '10px',
            backgroundColor: '#1a1a1a'
        }}>
            {screenStreams.map((screenShare) => (
                <div
                    key={screenShare.id}
                    style={{
                        position: 'relative',
                        backgroundColor: '#000',
                        borderRadius: '8px',
                        overflow: 'hidden',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                    }}
                >
                    <video
                        ref={(video) => {
                            if (video && screenShare.stream) {
                                video.srcObject = screenShare.stream;
                            }
                        }}
                        autoPlay
                        playsInline
                        style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'contain'
                        }}
                    />
                    <div style={{
                        position: 'absolute',
                        bottom: '10px',
                        left: '10px',
                        backgroundColor: 'rgba(0, 0, 0, 0.7)',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        color: 'white',
                        fontSize: '14px'
                    }}>
                        {screenShare.label}
                    </div>
                </div>
            ))}
        </div>
    );
};