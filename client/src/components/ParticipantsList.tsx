import React, { useState } from 'react';
import { User } from '../types';

interface ParticipantsListProps {
    users: Record<string, User>;
    currentUserId: string | null;
}

export const ParticipantsList: React.FC<ParticipantsListProps> = ({ users, currentUserId }) => {
    const [isOpen, setIsOpen] = useState(false);

    const participantsList = Object.values(users);
    const totalParticipants = participantsList.length + 1; // +1 for current user

    const toggleList = () => {
        setIsOpen(!isOpen);
    };

    return (
        <div style={{
            position: 'fixed',
            top: '20px',
            right: '20px',
            zIndex: 100
        }}>
            {/* Toggle Button */}
            <button
                onClick={toggleList}
                style={{
                    padding: '12px 20px',
                    fontSize: '16px',
                    fontWeight: 'bold',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: isOpen ? '#2196F3' : '#4CAF50',
                    color: 'white',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                    transition: 'all 0.3s'
                }}
            >
                <span>👥</span>
                <span>Participants ({totalParticipants})</span>
            </button>

            {/* Dropdown List */}
            {isOpen && (
                <div style={{
                    position: 'absolute',
                    top: '60px',
                    right: 0,
                    backgroundColor: '#2a2a2a',
                    borderRadius: '8px',
                    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
                    minWidth: '280px',
                    maxWidth: '350px',
                    maxHeight: '400px',
                    overflowY: 'auto',
                    padding: '12px'
                }}>
                    {/* Header */}
                    <div style={{
                        padding: '8px 12px',
                        borderBottom: '1px solid #444',
                        marginBottom: '8px'
                    }}>
                        <div style={{
                            color: 'white',
                            fontSize: '14px',
                            fontWeight: 'bold'
                        }}>
                            Room Participants
                        </div>
                        <div style={{
                            color: '#999',
                            fontSize: '12px',
                            marginTop: '4px'
                        }}>
                            {totalParticipants} {totalParticipants === 1 ? 'person' : 'people'} connected
                        </div>
                    </div>

                    {/* Current User */}
                    <div style={{
                        padding: '10px 12px',
                        backgroundColor: '#1a4d2e',
                        borderRadius: '6px',
                        marginBottom: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                    }}>
                        <div style={{
                            width: '8px',
                            height: '8px',
                            borderRadius: '50%',
                            backgroundColor: '#4CAF50'
                        }} />
                        <div style={{ flex: 1 }}>
                            <div style={{
                                color: 'white',
                                fontSize: '14px',
                                fontWeight: 'bold'
                            }}>
                                You
                            </div>
                            <div style={{
                                color: '#4CAF50',
                                fontSize: '11px',
                                marginTop: '2px'
                            }}>
                                {currentUserId ? currentUserId.split('-')[0] : 'Unknown'}
                            </div>
                        </div>
                        <div style={{
                            backgroundColor: '#4CAF50',
                            color: 'white',
                            fontSize: '10px',
                            padding: '3px 8px',
                            borderRadius: '4px',
                            fontWeight: 'bold'
                        }}>
                            YOU
                        </div>
                    </div>

                    {/* Other Participants */}
                    {participantsList.length === 0 ? (
                        <div style={{
                            padding: '20px',
                            textAlign: 'center',
                            color: '#999',
                            fontSize: '14px'
                        }}>
                            No other participants
                        </div>
                    ) : (
                        participantsList.map((user) => {
                            const userName = user.id.split('-')[0];
                            const position = user.position;
                            const hasCamera = user.cameraStream !== null;
                            const hasScreen = user.screenStream !== null;

                            return (
                                <div
                                    key={user.id}
                                    style={{
                                        padding: '10px 12px',
                                        backgroundColor: '#1a1a1a',
                                        borderRadius: '6px',
                                        marginBottom: '6px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '10px',
                                        border: '1px solid #333'
                                    }}
                                >
                                    <div style={{
                                        width: '8px',
                                        height: '8px',
                                        borderRadius: '50%',
                                        backgroundColor: '#2196F3'
                                    }} />
                                    <div style={{ flex: 1 }}>
                                        <div style={{
                                            color: 'white',
                                            fontSize: '14px',
                                            fontWeight: 'bold'
                                        }}>
                                            {userName}
                                        </div>
                                        <div style={{
                                            color: '#999',
                                            fontSize: '11px',
                                            marginTop: '2px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: '6px'
                                        }}>
                      <span>
                        {position === 4 ? '🖥️ Screen Share' : `📹 Window ${position}`}
                      </span>
                                            {hasCamera && <span style={{ color: '#4CAF50' }}>●</span>}
                                            {hasScreen && <span>🔴</span>}
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
};