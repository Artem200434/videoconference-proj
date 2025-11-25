import React from 'react';
import { VideoTile } from './VideoTile';
import { User } from '../types';

interface VideoGridProps {
  localStream: MediaStream | null;
  users: Record<string, User>;
  userId: string | null;
  localScreenStream: MediaStream | null;
  isSharing: boolean;
  onVideoClick?: (userId: string, stream: MediaStream) => void;
}

export const VideoGrid: React.FC<VideoGridProps> = ({
  localStream,
  users,
  userId,
  localScreenStream,
  isSharing,
  onVideoClick
}) => {
  const allVideos = [];

  // Add local video
  if (localStream && userId) {
    allVideos.push(
      <VideoTile
        key="local-camera"
        stream={localStream}
        userId={userId}
        muted={true}
        isLocal={true}
        label="You (Camera)"
        onClick={() => onVideoClick?.(userId, localStream)}
      />
    );
  }

  // Add local screen share
  if (localScreenStream && isSharing && userId) {
    allVideos.push(
      <VideoTile
        key="local-screen"
        stream={localScreenStream}
        userId={userId}
        muted={true}
        isLocal={true}
        label="You (Screen)"
        onClick={() => onVideoClick?.(`${userId}-screen`, localScreenStream)}
      />
    );
  }

  // Add remote videos
  Object.values(users).forEach((user) => {
    // Add camera stream
    if (user.cameraStream) {
      allVideos.push(
        <VideoTile
          key={`${user.id}-camera`}
          stream={user.cameraStream}
          userId={user.id}
          muted={false}
          isLocal={false}
          label={`${user.id.substring(0, 8)} (Camera)`}
          onClick={() => onVideoClick?.(user.id, user.cameraStream!)}
        />
      );
    }

    // Add screen stream
    if (user.screenStream) {
      allVideos.push(
        <VideoTile
          key={`${user.id}-screen`}
          stream={user.screenStream}
          userId={user.id}
          muted={false}
          isLocal={false}
          label={`${user.id.substring(0, 8)} (Screen)`}
          onClick={() => onVideoClick?.(`${user.id}-screen`, user.screenStream!)}
        />
      );
    }
  });

  const gridColumns = Math.ceil(Math.sqrt(allVideos.length));

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: `repeat(${gridColumns}, 1fr)`,
      gap: '16px',
      padding: '16px',
      height: '100%',
      width: '100%'
    }}>
      {allVideos}
    </div>
  );
};