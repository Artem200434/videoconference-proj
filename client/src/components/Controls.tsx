import React from 'react';

interface ControlsProps {
  isCameraOn: boolean;
  isMicOn: boolean;
  isSharing: boolean;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onToggleScreenShare: () => void;
  onLeaveRoom: () => void;
}

export const Controls: React.FC<ControlsProps> = ({
  isCameraOn,
  isMicOn,
  isSharing,
  onToggleCamera,
  onToggleMic,
  onToggleScreenShare,
  onLeaveRoom
}) => {
  const buttonStyle = (active: boolean) => ({
    padding: '12px 24px',
    margin: '0 8px',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 'bold',
    backgroundColor: active ? '#4CAF50' : '#f44336',
    color: 'white',
    transition: 'background-color 0.3s'
  });

  const screenShareButtonStyle = {
    padding: '12px 24px',
    margin: '0 8px',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 'bold',
    backgroundColor: isSharing ? '#ff9800' : '#2196F3',
    color: 'white',
    transition: 'background-color 0.3s'
  };

  const leaveButtonStyle = {
    padding: '12px 24px',
    margin: '0 8px',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 'bold',
    backgroundColor: '#9e9e9e',
    color: 'white',
    transition: 'background-color 0.3s'
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: '20px',
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      gap: '8px',
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
      padding: '16px',
      borderRadius: '12px',
      zIndex: 10
    }}>
      <button
        style={buttonStyle(isCameraOn)}
        onClick={onToggleCamera}
      >
        {isCameraOn ? '📹 Camera On' : '📹 Camera Off'}
      </button>

      <button
        style={buttonStyle(isMicOn)}
        onClick={onToggleMic}
      >
        {isMicOn ? '🎤 Mic On' : '🎤 Mic Off'}
      </button>

      <button
        style={screenShareButtonStyle}
        onClick={onToggleScreenShare}
      >
        {isSharing ? '🛑 Stop Sharing' : '🖥️ Share Screen'}
      </button>

      <button
        style={leaveButtonStyle}
        onClick={onLeaveRoom}
      >
        🚪 Leave Room
      </button>
    </div>
  );
};