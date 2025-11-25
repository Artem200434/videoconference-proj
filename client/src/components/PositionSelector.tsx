import React, { useState, useEffect } from 'react';
import { socketService } from '../services/socket';

interface PositionSelectorProps {
    roomId: string;
    onPositionSelect: (position: number) => void;
    onCancel: () => void;
}

export const PositionSelector: React.FC<PositionSelectorProps> = ({
                                                                      roomId,
                                                                      onPositionSelect,
                                                                      onCancel
                                                                  }) => {
    const [availablePositions, setAvailablePositions] = useState<number[]>([]);
    const [selectedPosition, setSelectedPosition] = useState<number | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const socket = socketService.connect();

        const handleAvailablePositions = (positions: number[]) => {
            console.log('Available positions:', positions);
            setAvailablePositions(positions);
            setLoading(false);
        };

        socket.on('available-positions', handleAvailablePositions);
        socket.emit('get-available-positions', roomId);

        return () => {
            socket.off('available-positions', handleAvailablePositions);
        };
    }, [roomId]);

    const handlePositionClick = (position: number) => {
        if (availablePositions.includes(position)) {
            setSelectedPosition(position);
        }
    };

    const handleConfirm = () => {
        if (selectedPosition !== null) {
            onPositionSelect(selectedPosition);
        }
    };

    const allPositions = [1, 2, 3, 4];

    return (
        <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.95)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000
        }}>
            <div style={{
                backgroundColor: '#2a2a2a',
                padding: '60px 80px',
                borderRadius: '20px',
                boxShadow: '0 20px 60px rgba(0, 0, 0, 0.7)',
                maxWidth: '1200px',
                width: '90%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center'
            }}>
                <h2 style={{
                    color: 'white',
                    marginBottom: '12px',
                    textAlign: 'center',
                    fontSize: '28px',
                    fontWeight: 'bold'
                }}>
                    Select Your Position
                </h2>

                <p style={{
                    color: '#999',
                    marginBottom: '50px',
                    textAlign: 'center',
                    fontSize: '16px'
                }}>
                    {loading
                        ? 'Loading available positions...'
                        : `${availablePositions.length} of 4 positions available`
                    }
                </p>

                <div style={{
                    display: 'flex',
                    gap: '24px',
                    marginBottom: '50px',
                    justifyContent: 'center',
                    width: '100%',
                    flexWrap: 'wrap'
                }}>
                    {allPositions.map((position) => {
                        const isAvailable = availablePositions.includes(position);
                        const isSelected = selectedPosition === position;
                        const isScreenShare = position === 4;

                        return (
                            <div
                                key={position}
                                onClick={() => handlePositionClick(position)}
                                style={{
                                    width: '200px',
                                    aspectRatio: '16/9',
                                    border: `4px solid ${
                                        isSelected
                                            ? '#4CAF50'
                                            : isAvailable
                                                ? '#555'
                                                : '#333'
                                    }`,
                                    borderRadius: '16px',
                                    backgroundColor: isAvailable ? '#1a1a1a' : '#0a0a0a',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    cursor: isAvailable ? 'pointer' : 'not-allowed',
                                    opacity: isAvailable ? 1 : 0.5,
                                    transition: 'all 0.2s ease',
                                    position: 'relative',
                                    boxShadow: isSelected
                                        ? '0 0 0 4px rgba(76, 175, 80, 0.3)'
                                        : isAvailable
                                            ? '0 4px 12px rgba(0, 0, 0, 0.3)'
                                            : 'none'
                                }}
                            >
                                <div style={{
                                    fontSize: '48px',
                                    marginBottom: '8px',
                                    filter: isAvailable ? 'none' : 'grayscale(100%)'
                                }}>
                                    {isScreenShare
                                        ? (isAvailable ? '🖥️' : '🔒')
                                        : (isAvailable ? '📹' : '🔒')
                                    }
                                </div>

                                <div style={{
                                    fontSize: isScreenShare ? '18px' : '24px',
                                    fontWeight: 'bold',
                                    color: isAvailable ? 'white' : '#555',
                                    marginBottom: '4px',
                                    textAlign: 'center',
                                    padding: '0 8px'
                                }}>
                                    {isScreenShare ? 'Screen Share' : `Window ${position}`}
                                </div>

                                <div style={{
                                    fontSize: '12px',
                                    color: isAvailable ? '#4CAF50' : '#f44336',
                                    fontWeight: 'bold',
                                    textTransform: 'uppercase',
                                    letterSpacing: '1px'
                                }}>
                                    {isAvailable ? 'Available' : 'Taken'}
                                </div>

                                {isSelected && (
                                    <div style={{
                                        position: 'absolute',
                                        top: '8px',
                                        right: '8px',
                                        backgroundColor: '#4CAF50',
                                        borderRadius: '50%',
                                        width: '32px',
                                        height: '32px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '20px',
                                        fontWeight: 'bold',
                                        color: 'white',
                                        boxShadow: '0 4px 12px rgba(76, 175, 80, 0.5)'
                                    }}>
                                        ✓
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>

                <div style={{
                    display: 'flex',
                    gap: '20px',
                    width: '100%',
                    maxWidth: '500px'
                }}>
                    <button
                        onClick={onCancel}
                        style={{
                            flex: 1,
                            padding: '16px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            borderRadius: '12px',
                            border: 'none',
                            backgroundColor: '#555',
                            color: 'white',
                            cursor: 'pointer',
                            transition: 'all 0.2s ease',
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)'
                        }}
                    >
                        Cancel
                    </button>

                    <button
                        onClick={handleConfirm}
                        disabled={selectedPosition === null}
                        style={{
                            flex: 1,
                            padding: '16px',
                            fontSize: '16px',
                            fontWeight: 'bold',
                            borderRadius: '12px',
                            border: 'none',
                            backgroundColor: selectedPosition !== null ? '#4CAF50' : '#333',
                            color: 'white',
                            cursor: selectedPosition !== null ? 'pointer' : 'not-allowed',
                            opacity: selectedPosition !== null ? 1 : 0.6,
                            transition: 'all 0.2s ease',
                            boxShadow: selectedPosition !== null
                                ? '0 4px 12px rgba(76, 175, 80, 0.4)'
                                : 'none'
                        }}
                    >
                        Confirm
                    </button>
                </div>
            </div>
        </div>
    );
};