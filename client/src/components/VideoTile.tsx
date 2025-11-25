import React, { useEffect, useRef, useState } from 'react';

interface VideoTileProps {
  stream: MediaStream | null;
  userId: string;
  muted?: boolean;
  isLocal?: boolean;
  label?: string;
  onClick?: () => void;
}

export const VideoTile: React.FC<VideoTileProps> = ({ stream, userId, muted = false, isLocal = false, label, onClick }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isHovered, setIsHovered] = useState(false);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        backgroundColor: '#2a2a2a',
        borderRadius: '8px',
        overflow: 'hidden',
        cursor: onClick ? 'pointer' : 'default',
        border: isHovered ? '3px solid #4CAF50' : '3px solid transparent',
        transition: 'all 0.2s',
        transform: isHovered ? 'scale(1.02)' : 'scale(1)'
      }}
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {stream ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={muted}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover'
          }}
        />
      ) : (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          color: '#666'
        }}>
          No video
        </div>
      )}
      <div style={{
        position: 'absolute',
        bottom: '8px',
        left: '8px',
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        color: 'white',
        padding: '4px 8px',
        borderRadius: '4px',
        fontSize: '12px'
      }}>
        {label || (isLocal ? 'You' : userId.substring(0, 8))}
      </div>
    </div>
  );
};