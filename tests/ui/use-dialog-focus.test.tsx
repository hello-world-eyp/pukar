import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { GameSetupModal } from '../../src/ui/components/GameSetupModal';
import { BotSetupModal } from '../../src/ui/components/BotSetupModal';
import { RoundSummaryModal } from '../../src/ui/components/RoundSummaryModal';
import { UnclePukarChoiceModal } from '../../src/ui/components/UnclePukarChoiceModal';
import { PureSequenceCelebrationModal } from '../../src/ui/components/PureSequenceCelebrationModal';
import { PukarSlamOverlay } from '../../src/ui/components/PukarSlamOverlay';
import { useDialogFocus } from '../../src/ui/hooks/useDialogFocus';

describe('useDialogFocus & Accessible Dialog Modals', () => {
  it('exports useDialogFocus hook cleanly', () => {
    expect(typeof useDialogFocus).toBe('function');
  });

  it('renders all 6 standalone modal components with role="dialog"', () => {
    const modals = [
      <GameSetupModal key="game" isOpen onClose={vi.fn()} onStartGame={vi.fn()} />,
      <BotSetupModal key="bot" isOpen onClose={vi.fn()} onStartBotGame={vi.fn()} />,
      <RoundSummaryModal key="round" isOpen round={1} onStartNextRound={vi.fn()} onClose={vi.fn()} />,
      <UnclePukarChoiceModal key="pukar" isOpen availableDecksCount={2} onSelectDeck={vi.fn()} />,
      <PureSequenceCelebrationModal key="pure" onClose={vi.fn()} />,
      <PukarSlamOverlay key="slam" team="A" playerName="Player 1" onClose={vi.fn()} />,
    ];

    for (const modal of modals) {
      const html = renderToString(modal);
      expect(html).toContain('role="dialog"');
    }
  });
});
