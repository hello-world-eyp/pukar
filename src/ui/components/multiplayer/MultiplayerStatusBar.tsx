import React from 'react';
import { Wifi, WifiOff, LogOut, Radio, Square } from 'lucide-react';
import { ConnectionStatus } from '../../../network/types';
import { ConfirmDialog } from '../ConfirmDialog';

export interface MultiplayerStatusBarProps {
  roomCode: string;
  connectionStatus: ConnectionStatus;
  seatIndex: number | null | undefined;
  isHost?: boolean;
  onLeave: () => void;
  onEndGame?: () => void;
}

/**
 * Persistent status bar displayed during active multiplayer matches.
 * Provides real-time network connectivity feedback, room code,
 * assigned seat & team badge, and a button to exit back to the multiplayer hub.
 */
export const MultiplayerStatusBar: React.FC<MultiplayerStatusBarProps> = ({
  roomCode,
  connectionStatus,
  seatIndex,
  isHost = false,
  onLeave,
  onEndGame,
}) => {
  const [showConfirmModal, setShowConfirmModal] = React.useState(false);
  const isSeated = typeof seatIndex === 'number' && !isNaN(seatIndex) && seatIndex >= 0;
  const teamLetter = isSeated ? (seatIndex % 2 === 0 ? 'A' : 'B') : null;

  return (
    <div
      data-testid="multiplayer-status-bar"
      role="region"
      aria-label="Multiplayer Game Status"
      className="w-full bg-slate-900/95 border-b border-slate-700/80 px-4 py-2 flex items-center justify-between text-xs text-slate-300 backdrop-blur-md z-40 transition-[color,background-color,border-color,box-shadow,transform,opacity] shadow-md"
    >
      <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
        {/* Connection Status Icon & Label */}
        <div
          data-testid="status-connection-badge"
          className="flex items-center gap-1.5 font-bold"
          title={`Connection: ${connectionStatus}`}
        >
          {connectionStatus === 'CONNECTED' ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              <Wifi className="w-3.5 h-3.5 text-emerald-400" data-testid="status-icon-connected" />
              <span className="text-emerald-400 font-extrabold uppercase text-xs tracking-wide">
                Connected
              </span>
            </>
          ) : connectionStatus === 'RECONNECTING' ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" aria-hidden="true" />
              <Radio className="w-3.5 h-3.5 text-amber-400 animate-pulse" data-testid="status-icon-reconnecting" />
              <span className="text-amber-400 font-extrabold uppercase text-xs tracking-wide">
                Reconnecting...
              </span>
            </>
          ) : (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-red-400" aria-hidden="true" />
              <WifiOff className="w-3.5 h-3.5 text-red-400" data-testid="status-icon-disconnected" />
              <span className="text-red-400 font-extrabold uppercase text-xs tracking-wide">
                Disconnected
              </span>
            </>
          )}
        </div>

        {/* 4-Letter Room Code */}
        <div className="flex items-center gap-1.5" data-testid="status-room-container">
          <span className="text-slate-400 font-semibold uppercase text-xs tracking-wider">Room:</span>
          <span
            data-testid="status-room-code"
            className="font-mono font-black text-amber-300 tracking-wider text-sm px-2 py-0.5 rounded bg-slate-800/80 border border-slate-700/60"
          >
            {roomCode}
          </span>
        </div>

        {/* Assigned Seat & Team Badge */}
        {isSeated && (
          <div
            data-testid="status-seat-badge"
            className={`px-2.5 py-0.5 rounded-lg border font-bold text-xs flex items-center gap-1.5 pukar-num ${
              teamLetter === 'A'
                ? 'bg-blue-950/60 text-blue-300 border-blue-600/60'
                : 'bg-amber-950/60 text-amber-300 border-amber-600/60'
            }`}
          >
            <span>{`Seat ${seatIndex! + 1}`}</span>
            <span>{`(Team ${teamLetter})`}</span>
          </div>
        )}
      </div>

      {/* Action Button: Host gets "Leave & End Game", Non-host gets "Leave Room" */}
      {isHost ? (
        <button
          type="button"
          data-testid="btn-leave-and-end-game"
          onClick={() => setShowConfirmModal(true)}
          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-950/80 hover:bg-red-900 text-red-200 border border-red-700/80 font-bold text-xs transition-colors cursor-pointer shadow-sm"
          aria-label="Leave and End Game"
          title="End match and terminate game session for all players"
        >
          <Square className="w-3 h-3 text-red-400 fill-red-400" />
          <span>Leave & End Game</span>
        </button>
      ) : (
        <button
          type="button"
          data-testid="btn-leave-room"
          onClick={onLeave}
          className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-800 hover:bg-red-950/60 hover:text-red-300 hover:border-red-600/60 text-slate-300 border border-slate-700 font-bold text-xs transition-colors cursor-pointer"
          aria-label="Leave Room"
        >
          <LogOut className="w-3.5 h-3.5 text-red-400" />
          <span>Leave Room</span>
        </button>
      )}

      {/* Shared Confirmation Modal for Host Leave & End Game */}
      <ConfirmDialog
        isOpen={showConfirmModal}
        title="Leave & End Game?"
        description="As the game host, leaving will terminate this match and close the room for all players. The game will no longer run."
        confirmLabel="Yes, End Game"
        cancelLabel="Cancel"
        variant="danger"
        titleId="end-game-dialog-title"
        dialogTestId="end-game-confirm-modal"
        cancelTestId="btn-cancel-end-game"
        confirmTestId="btn-confirm-end-game"
        onCancel={() => setShowConfirmModal(false)}
        onConfirm={() => {
          setShowConfirmModal(false);
          if (onEndGame) {
            onEndGame();
          } else {
            onLeave();
          }
        }}
      />
    </div>
  );
};
