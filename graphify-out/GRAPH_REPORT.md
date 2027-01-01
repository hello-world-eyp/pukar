# Graph Report - Pukar game  (2027-01-01)

## Corpus Check
- 175 files · ~240,334 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .css 1, .command 1)

## Summary
- 900 nodes · 3038 edges · 38 communities (29 shown, 9 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 105 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `841b4413`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- react
- engine/types.ts
- RoomManager
- TableMeldBoard.tsx
- server.ts
- useLocalGame.ts
- Bot AI & Turn Decision Strategies
- server/types.ts
- TypeScript Configuration
- Asset Generation Scripts
- macOS Native Integration
- Package Manifest & Metadata
- Build Tooling & Dev Dependencies
- Package Run Scripts
- Security Overrides
- Production Dependencies
- Vite Build Configuration
- Card
- Game Launcher Shell Script
- Game Rules & Mechanics
- Design Specification: Pukar Multiplayer (LAN & Online)
- room-manager.ts
- vitest
- 3. Game Rules & Formal Specification
- game-coordinator.ts
- useMultiplayerGame.test.ts
- MockResizeObserver
- App.tsx
- build-royal-heritage-deck.py
- CLAUDE.md
- GEMINI.md
- MockRTCPeerConnection
- PlayerHand.tsx
- PukarSlamOverlay.tsx
- Global Constraints
- Team

## God Nodes (most connected - your core abstractions)
1. `Card` - 95 edges
2. `vitest` - 92 edges
3. `Meld` - 63 edges
4. `App()` - 59 edges
5. `dealInitialState()` - 56 edges
6. `react` - 51 edges
7. `GameState` - 50 edges
8. `react-dom` - 47 edges
9. `pukarReducer()` - 45 edges
10. `canAddCardsToMeld()` - 41 edges

## Surprising Connections (you probably didn't know these)
- `Task 9: Realistic Uncle Pukar Deck Selection (No Peeking into Face-Down Cards)` --references--> `selectBotPukarDeck()`  [INFERRED]
  docs/superpowers/plans/2026-10-14-bot-intelligence-enhancements.md → src/engine/bots/bot-player.ts
- `4.3 Game Coordinator (`server/game-coordinator.ts`)` --references--> `sanitizeStateForPlayer()`  [INFERRED]
  docs/superpowers/specs/2026-10-09-pukar-multiplayer-design.md → src/engine/sanitizer.ts
- `8.1 Unit Tests` --references--> `sanitizeStateForPlayer()`  [INFERRED]
  docs/superpowers/specs/2026-10-09-pukar-multiplayer-design.md → src/engine/sanitizer.ts
- `Task 7: Full Application Assembly & End-to-End Verification` --references--> `GameState`  [INFERRED]
  docs/superpowers/plans/2026-10-07-pukar-card-game.md → src/engine/types.ts
- `Task 1: Networking Dependencies, Core Server Types & Structured Diagnostic Logger` --references--> `RoomStatus`  [INFERRED]
  docs/superpowers/plans/2026-10-09-pukar-multiplayer.md → server/types.ts

## Import Cycles
- None detected.

## Communities (38 total, 9 thin omitted)

### Community 0 - "react"
Cohesion: 0.21
Nodes (3): ErrorBoundary, ErrorBoundaryProps, ErrorBoundaryState

### Community 1 - "engine/types.ts"
Cohesion: 0.06
Nodes (67): Global Constraints, Pukar Multiplayer (LAN & Online) Implementation Plan, Task 2: Decoupled Room Manager & Reconnection Session Store, Task 3: Authoritative Game Coordinator & State Sanitization, Task 4: WebSocket Server, Connection Lifecycle & Multi-Client E2E Test Suite, Task 5: Client Networking Layer & React State Hook (`useMultiplayerGame`), Core Objectives:, AppProps (+59 more)

### Community 2 - "RoomManager"
Cohesion: 0.15
Nodes (4): 5.3 React Hook (`src/network/useMultiplayerGame.ts`), RoomManager, sanitizePlayerName(), gameState()

### Community 3 - "TableMeldBoard.tsx"
Cohesion: 0.10
Nodes (26): Task 5: Sequence Zoom Modal & Enlarged Card Sizing, CANONICAL_RANKS, CANONICAL_SUITS, CARD_BACK_KEY, failedWebpKeys, getAllCanonicalCardKeys(), getRankLabel(), getSuitSymbol() (+18 more)

### Community 4 - "server.ts"
Cohesion: 0.18
Nodes (15): ws, broadcastGameState(), broadcastLobby(), broadcastToRoom(), __dirname, distDir, ExtWebSocket, __filename (+7 more)

### Community 5 - "useLocalGame.ts"
Cohesion: 0.08
Nodes (41): clearDebugLog(), DebugPlayerSnapshot, DebugSnapshot, exportDebugLogFile(), GameDebugLogger, getDebugLogData(), getDebugSnapshotCount(), globalDebugLogger (+33 more)

### Community 6 - "Bot AI & Turn Decision Strategies"
Cohesion: 0.07
Nodes (76): Task 2: Core Data Types & Deck Management, Bot Intelligence Enhancements Implementation Plan, Global Constraints, Task 10: Strict Lockdown Against Opponent on 1 Card & Burying Connecting Cards for Partner, Task 1: Clean 7 Completion Priority Over Opening New 3-Card Melds, Task 2: Preserving Clean Runs (Preventing Premature Wildcard Tainting), Task 3: Multi-Meld Opening Turns (Pure + Dirty in the Same Turn), Task 4: Natural Joker Retrieval Priority & Mid-Turn Re-Planning (+68 more)

### Community 7 - "server/types.ts"
Cohesion: 0.15
Nodes (14): Task 1: Networking Dependencies, Core Server Types & Structured Diagnostic Logger, JoinRoomSuccess, ClientMessageType, PlayerSession, RoomStatus, Seat, ServerMessage, ServerMessageType (+6 more)

### Community 8 - "TypeScript Configuration"
Cohesion: 0.11
Nodes (18): compilerOptions, baseUrl, isolatedModules, jsx, lib, module, moduleResolution, noEmit (+10 more)

### Community 9 - "Asset Generation Scripts"
Cohesion: 0.18
Nodes (14): CARDS_DIR, __dirname, __filename, generateCardSVG(), getClubPip(), getDiamondPip(), getHeartPip(), getSpadePip() (+6 more)

### Community 10 - "macOS Native Integration"
Cohesion: 0.17
Nodes (7): AppKit, Foundation, applyCornerPips(), createCardContext(), makePipSvg(), MasterCard, savePNG()

### Community 11 - "Package Manifest & Metadata"
Cohesion: 0.12
Nodes (16): engines, node, name, private, type, version, autoprefixer, postcss (+8 more)

### Community 12 - "Build Tooling & Dev Dependencies"
Cohesion: 0.14
Nodes (14): devDependencies, autoprefixer, postcss, tailwindcss, tsx, @types/node, @types/react, @types/react-dom (+6 more)

### Community 13 - "Package Run Scripts"
Cohesion: 0.25
Nodes (8): scripts, build, dev, preview, server, start, test, test:watch

### Community 14 - "Security Overrides"
Cohesion: 0.40
Nodes (5): overrides, braces, micromatch, postcss-selector-parser, tinypool

### Community 15 - "Production Dependencies"
Cohesion: 0.50
Nodes (4): dependencies, lucide-react, react-dom, ws

### Community 17 - "Card"
Cohesion: 0.13
Nodes (20): Task 5: Visual Card & Meld Board UI Components, Task 6: Hand, Action Controls, Scoreboard & Inspector Components, Task 4: Center Table Deck Refinement & Click-To-Zoom on Discard Pile, 6.1 Mode Selection Entry Point, 6.2 Lobby View, 6.3 In-Game Multiplayer Experience, 6. User Experience & UI Integration, CandidateAddition (+12 more)

### Community 21 - "Game Rules & Mechanics"
Cohesion: 0.08
Nodes (23): Deck Setup & Dealing, Game Modes, Game Rules & Mechanics, Getting Started, Installation, License, Local Pass & Play, Melds & Sequences (+15 more)

### Community 22 - "Design Specification: Pukar Multiplayer (LAN & Online)"
Cohesion: 0.10
Nodes (19): 1. Executive Summary & Objective, 2. High-Level Architecture & System Topology, 3.1 Client → Server Messages, 3.2 Server → Client Messages, 3. Network Protocol Specification, 4.1 Diagnostic Logger (`server/logger.ts`), 4.2 Room Manager (`server/room-manager.ts`), 4.3 Game Coordinator (`server/game-coordinator.ts`) (+11 more)

### Community 23 - "room-manager.ts"
Cohesion: 0.18
Nodes (12): formatLog, formatLogMessage(), LogContext, logger, LogLevel, safeString(), safeStringify(), serverLogger (+4 more)

### Community 24 - "vitest"
Cohesion: 0.18
Nodes (9): react-dom, vitest, ScoreboardPage(), SequencesPage(), PlayerInfo, TEAM_AVATAR_PALETTE, TopNavBar(), TopNavBarProps (+1 more)

### Community 25 - "3. Game Rules & Formal Specification"
Cohesion: 0.12
Nodes (15): 1. Executive Summary & Objective, 2.1 Engine Principles, 2. Architecture & Multiplayer Readiness, 3.1 Players, Decks & Dealing, 3.2 Card Model & Jokers, 3.3 Melds & Sequences, 3.4 Turn Lifecycle State Machine, 3.5 Stock Deck Exhaustion & Round Termination (+7 more)

### Community 27 - "useMultiplayerGame.test.ts"
Cohesion: 0.06
Nodes (41): Task 6: Multiplayer UI Components: Mode Selector, Create/Join View & Interactive Lobby, ClientMessage, LobbySeat, clearSessionCredentials(), getLocalStorage(), getSessionCredentials(), getStorage(), getStoredPlayerName() (+33 more)

### Community 29 - "App.tsx"
Cohesion: 0.11
Nodes (23): Task 7: App Integration, In-Game Multiplayer Experience & End-to-End Verification, lucide-react, react, App(), parseRoomCodeFromUrl(), BOT_PROFILES, BotSetupModal(), BotSetupModalProps (+15 more)

### Community 30 - "build-royal-heritage-deck.py"
Cohesion: 0.25
Nodes (8): build_aces_and_jokers(), build_court_cards(), build_master_base_pristine(), create_bespoke_gold_numeral(), erase_isolated_emblem(), generate_pip_card(), get_positions(), main()

### Community 34 - "PlayerHand.tsx"
Cohesion: 0.13
Nodes (13): FrustrationOverlay(), FrustrationOverlayProps, calculateHandOverlap(), HandOverlapResult, PlayerHand(), sortCardsByRank(), sortCardsBySuit(), SortDirection (+5 more)

### Community 35 - "PukarSlamOverlay.tsx"
Cohesion: 0.24
Nodes (7): react, JokerPromptModal(), BurstParticle, CELEBRATION_SYMBOLS, generateParticles(), PukarSlamOverlay(), PukarSlamOverlayProps

### Community 36 - "Global Constraints"
Cohesion: 0.29
Nodes (6): Global Constraints, Pukar Card Game Implementation Plan, Task 1: Project Scaffolding & Configuration, Task 3: Meld Validation, Scoring & Movable "2" Joker Dynamics, Task 4: Pure Game Engine Reducer & Turn Lifecycle, Task 7: Full Application Assembly & End-to-End Verification

### Community 40 - "Team"
Cohesion: 0.11
Nodes (35): Global Constraints, Pukar Table UI Redesign & Sequence Renaming Plan, Task 1: UI Terminology Migration: "Meld" -> "Sequence" Across Components & Modals, Task 2: Relative Seating Calculation & `PlayerSeat` / `TableSeating` Component, Task 3: Casino Felt Table Styling & Wide Layout Container, Task 6: Full Integration Verification & Build Audit, calculateMatchMVP(), FeederAward (+27 more)

## Knowledge Gaps
- **12 isolated node(s):** `@types/node`, `@types/react`, `@types/react-dom`, `@types/ws`, `@vitest/coverage-v8` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 287 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `react`, `engine/types.ts`, `PlayerHand.tsx`, `PukarSlamOverlay.tsx`, `server.ts`, `useLocalGame.ts`, `Bot AI & Turn Decision Strategies`, `server/types.ts`, `TableMeldBoard.tsx`, `Team`, `Package Manifest & Metadata`, `Card`, `room-manager.ts`, `game-coordinator.ts`, `useMultiplayerGame.test.ts`, `App.tsx`?**
  _High betweenness centrality (0.139) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Card` (e.g. with `Task 2: Core Data Types & Deck Management` and `Task 5: Visual Card & Meld Board UI Components`) actually correct?**
  _`Card` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@types/node`, `@types/react`, `@types/react-dom` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `engine/types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05728924080111784 - nodes in this community are weakly interconnected._
- **Why does `Card` connect `Card` to `engine/types.ts`, `PlayerHand.tsx`, `TableMeldBoard.tsx`, `PukarSlamOverlay.tsx`, `useLocalGame.ts`, `Bot AI & Turn Decision Strategies`, `Team`, `vitest`, `game-coordinator.ts`, `App.tsx`?**
  _High betweenness centrality (0.063) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Meld` (e.g. with `Task 2: Core Data Types & Deck Management` and `Task 5: Visual Card & Meld Board UI Components`) actually correct?**
  _`Meld` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `TableMeldBoard.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09620721554116558 - nodes in this community are weakly interconnected._