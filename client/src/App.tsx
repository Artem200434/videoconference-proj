import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { AppState } from './types';
import { joinRoom, leaveRoom, clearError, setPosition } from './ducks/room';
import { startCamera, stopCamera, toggleCamera, toggleMic } from './ducks/media';
import { startScreenShare, stopScreenShare } from './ducks/screen';
import { setFullscreenUser, clearFullscreen } from './ducks/ui';
import { VideoGrid } from './components/VideoGrid';
import { Controls } from './components/Controls';
import { FullscreenVideo } from './components/FullscreenVideo';
import { PositionSelector } from './components/PositionSelector';
import { ScreenShareOnlyGrid } from './components/ScreenShareOnlyGrid';
import { ParticipantsList } from './components/ParticipantsList';

export const App: React.FC = () => {
    const dispatch = useDispatch();
    const [roomId, setRoomId] = useState('');
    const [userName, setUserName] = useState('');
    const [showPositionSelector, setShowPositionSelector] = useState(false);

    const room = useSelector((state: AppState) => state.room);
    const media = useSelector((state: AppState) => state.media);
    const screen = useSelector((state: AppState) => state.screen);
    const ui = useSelector((state: AppState) => state.ui);

    const handleVideoClick = (userId: string, stream: MediaStream) => {
        dispatch(setFullscreenUser(userId, stream));
    };

    const handleCloseFullscreen = () => {
        dispatch(clearFullscreen());
    };

    const handleJoinRoomClick = () => {
        if (!roomId.trim() || !userName.trim()) {
            alert('Please enter room ID and your name');
            return;
        }

        setShowPositionSelector(true);
    };

    const handlePositionSelect = (position: number) => {
        const userId = `${userName}-${Date.now()}`;
        dispatch(setPosition(position));
        dispatch(joinRoom(roomId, userId, position));

        // Don't start camera for Screen Share position
        if (position !== 4) {
            dispatch(startCamera());
        }

        setShowPositionSelector(false);
    };

    const handleCancelPositionSelect = () => {
        setShowPositionSelector(false);
    };

    const handleLeaveRoom = () => {
        if (room.selectedPosition !== 4) {
            dispatch(stopCamera());
        }
        dispatch(leaveRoom());
    };

    const handleToggleCamera = () => {
        dispatch(toggleCamera());
    };

    const handleToggleMic = () => {
        dispatch(toggleMic());
    };

    const handleToggleScreenShare = () => {
        if (screen.isSharing) {
            dispatch(stopScreenShare());
        } else {
            dispatch(startScreenShare());
        }
    };

    const handleCloseErrorModal = () => {
        dispatch(clearError());
    };

    if (!room.isJoined) {
        return (
            <div style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                height: '100vh',
                backgroundColor: '#1a1a1a',
                color: 'white'
            }}>
                <div style={{
                    backgroundColor: '#2a2a2a',
                    padding: '40px',
                    borderRadius: '12px',
                    boxShadow: '0 4px 6px rgba(0, 0, 0, 0.3)',
                    minWidth: '400px'
                }}>
                    <h1 style={{ marginBottom: '32px', textAlign: 'center' }}>
                        Video Conference
                    </h1>

                    <div style={{ marginBottom: '16px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>
                            Your Name:
                        </label>
                        <input
                            type="text"
                            value={userName}
                            onChange={(e) => setUserName(e.target.value)}
                            placeholder="Enter your name"
                            style={{
                                width: '100%',
                                padding: '12px',
                                fontSize: '16px',
                                borderRadius: '8px',
                                border: '1px solid #444',
                                backgroundColor: '#1a1a1a',
                                color: 'white'
                            }}
                        />
                    </div>

                    <div style={{ marginBottom: '24px' }}>
                        <label style={{ display: 'block', marginBottom: '8px', fontSize: '14px' }}>
                            Room ID:
                        </label>
                        <input
                            type="text"
                            value={roomId}
                            onChange={(e) => setRoomId(e.target.value)}
                            placeholder="Enter room ID"
                            style={{
                                width: '100%',
                                padding: '12px',
                                fontSize: '16px',
                                borderRadius: '8px',
                                border: '1px solid #444',
                                backgroundColor: '#1a1a1a',
                                color: 'white'
                            }}
                        />
                    </div>

                    <button
                        onClick={handleJoinRoomClick}
                        style={{
                            width: '100%',
                            padding: '14px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: '#4CAF50',
                            color: 'white',
                            cursor: 'pointer',
                            transition: 'background-color 0.3s'
                        }}
                    >
                        Join Room
                    </button>
                </div>

                {showPositionSelector && (
                    <PositionSelector
                        roomId={roomId}
                        onPositionSelect={handlePositionSelect}
                        onCancel={handleCancelPositionSelect}
                    />
                )}

                {room.error && (
                    <div style={{
                        position: 'fixed',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 1000
                    }}>
                        <div style={{
                            backgroundColor: '#2a2a2a',
                            padding: '32px',
                            borderRadius: '12px',
                            boxShadow: '0 8px 16px rgba(0, 0, 0, 0.5)',
                            maxWidth: '400px',
                            textAlign: 'center'
                        }}>
                            <div style={{
                                fontSize: '48px',
                                marginBottom: '16px'
                            }}>
                                🚫
                            </div>
                            <h2 style={{
                                marginBottom: '16px',
                                color: '#f44336'
                            }}>
                                Room Full
                            </h2>
                            <p style={{
                                marginBottom: '24px',
                                color: '#ccc',
                                lineHeight: '1.5'
                            }}>
                                {room.error}
                            </p>
                            <button
                                onClick={handleCloseErrorModal}
                                style={{
                                    padding: '12px 32px',
                                    fontSize: '16px',
                                    fontWeight: 'bold',
                                    borderRadius: '8px',
                                    border: 'none',
                                    backgroundColor: '#4CAF50',
                                    color: 'white',
                                    cursor: 'pointer',
                                    transition: 'background-color 0.3s'
                                }}
                            >
                                OK
                            </button>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div style={{
            height: '100vh',
            width: '100vw',
            backgroundColor: '#1a1a1a',
            position: 'relative'
        }}>
            {/* Show ScreenShareOnlyGrid if user is in position 4 */}
            {room.selectedPosition === 4 ? (
                <ScreenShareOnlyGrid
                    users={room.users}
                    localScreenStream={screen.localScreenStream}
                    isSharing={screen.isSharing}
                    userId={room.userId}
                />
            ) : (
                <VideoGrid
                    localStream={media.localStream}
                    users={room.users}
                    userId={room.userId}
                    // @ts-ignore
                    localScreenStream={screen.localScreenStream}
                    isSharing={screen.isSharing}
                    onVideoClick={handleVideoClick}
                />
            )}

            {/* Participants List - Show for positions 1, 2, 3 only */}
            {room.selectedPosition !== 4 && (
                <ParticipantsList
                    users={room.users}
                    currentUserId={room.userId}
                />
            )}

            {/* Controls - hide for Screen Share position */}
            {room.selectedPosition !== 4 && (
                <Controls
                    isCameraOn={media.isCameraOn}
                    isMicOn={media.isMicOn}
                    isSharing={screen.isSharing}
                    onToggleCamera={handleToggleCamera}
                    onToggleMic={handleToggleMic}
                    onToggleScreenShare={handleToggleScreenShare}
                    onLeaveRoom={handleLeaveRoom}
                />
            )}

            {/* Leave button only for Screen Share position */}
            {room.selectedPosition === 4 && (
                <div style={{
                    position: 'fixed',
                    bottom: '20px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    zIndex: 10
                }}>
                    <button
                        onClick={handleLeaveRoom}
                        style={{
                            padding: '14px 28px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            borderRadius: '8px',
                            border: 'none',
                            backgroundColor: '#f44336',
                            color: 'white',
                            cursor: 'pointer',
                            transition: 'background-color 0.3s',
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
                        }}
                    >
                        🚪 Leave Room
                    </button>
                </div>
            )}

            {/* Fullscreen Video */}
            {ui.fullscreenUserId && ui.fullscreenStream && (
                <FullscreenVideo
                    stream={ui.fullscreenStream}
                    userId={ui.fullscreenUserId}
                    onClose={handleCloseFullscreen}
                />
            )}
        </div>
    );
};