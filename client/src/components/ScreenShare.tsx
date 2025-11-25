import React, { useEffect, useRef } from 'react';

interface ScreenShareProps {
  stream: MediaStream | null;
  sharingUserId: string | null;
  isLocalSharing?: boolean;
  onStopSharing?: () => void;
}

export const ScreenShare: React.FC<ScreenShareProps> = ({ stream, sharingUserId, isLocalSharing = false, onStopSharing }) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  if (!stream) {
    return null;
  }

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      backgroundColor: '#000',
      zIndex: 100,
      display: 'flex',
      flexDirection: 'column'
    }}>
      <div style={{
        flex: 1,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
        paddingBottom: '80px', // Space for bottom bar
        overflow: 'hidden'
      }}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain'
          }}
        />
      </div>
      <div style={{
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '16px',
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        color: 'white',
        textAlign: 'center',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '16px',
        zIndex: 101
      }}>
        <span>
          {sharingUserId ? `${sharingUserId.substring(0, 8)} is sharing their screen` : 'Screen sharing'}
        </span>

        {/* Stop Sharing button - only show if we are the one sharing */}
        {isLocalSharing && onStopSharing && (
          <button
            onClick={onStopSharing}
            style={{
              padding: '8px 16px',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold',
              backgroundColor: '#f44336',
              color: 'white',
              transition: 'background-color 0.3s'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#d32f2f';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#f44336';
            }}
          >
            🛑 Stop Sharing
          </button>
        )}
      </div>
    </div>
  );
};