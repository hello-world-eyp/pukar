# Graph Report - Pukar game  (2027-01-01)

## Corpus Check
- 174 files · ~239,681 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .css 1, .command 1)

## Summary
- 897 nodes · 3024 edges · 34 communities (27 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 105 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `45279cef`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.tsx
- vitest
- server.ts
- Meld
- SanitizedGameState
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
- useMultiplayerGame.ts
- Game Launcher Shell Script
- Game Rules & Mechanics
- Design Specification: Pukar Multiplayer (LAN & Online)
- useMultiplayerGame.test.ts
- Global Constraints
- 3. Game Rules & Formal Specification
- socket-client.ts
- SocketClient
- build-royal-heritage-deck.py
- CLAUDE.md
- GEMINI.md
- MockRTCPeerConnection
- Global Constraints
- Team

## God Nodes (most connected - your core abstractions)
1. `Card` - 95 edges
2. `vitest` - 92 edges
3. `Meld` - 63 edges
4. `App()` - 56 edges
5. `dealInitialState()` - 56 edges
6. `react` - 50 edges
7. `GameState` - 50 edges
8. `react-dom` - 47 edges
9. `pukarReducer()` - 45 edges
10. `canAddCardsToMeld()` - 41 edges

## Surprising Connections (you probably didn't know these)
- `4.3 Game Coordinator (`server/game-coordinator.ts`)` --references--> `sanitizeStateForPlayer()`  [INFERRED]
  docs/superpowers/specs/2026-10-09-pukar-multiplayer-design.md → src/engine/sanitizer.ts
- `8.1 Unit Tests` --references--> `sanitizeStateForPlayer()`  [INFERRED]
  docs/superpowers/specs/2026-10-09-pukar-multiplayer-design.md → src/engine/sanitizer.ts
- `Task 7: Full Application Assembly & End-to-End Verification` --references--> `GameState`  [INFERRED]
  docs/superpowers/plans/2026-10-07-pukar-card-game.md → src/engine/types.ts
- `Task 1: Networking Dependencies, Core Server Types & Structured Diagnostic Logger` --references--> `RoomStatus`  [INFERRED]
  docs/superpowers/plans/2026-10-09-pukar-multiplayer.md → server/types.ts
- `Task 1: Networking Dependencies, Core Server Types & Structured Diagnostic Logger` --references--> `Seat`  [INFERRED]
  docs/superpowers/plans/2026-10-09-pukar-multiplayer.md → server/types.ts

## Import Cycles
- None detected.

## Communities (34 total, 7 thin omitted)

### Community 0 - "App.tsx"
Cohesion: 0.05
Nodes (44): Task 7: App Integration, In-Game Multiplayer Experience & End-to-End Verification, react, lucide-react, react, App(), AppProps, parseRoomCodeFromUrl(), BOT_PROFILES (+36 more)

### Community 1 - "vitest"
Cohesion: 0.06
Nodes (53): Task 2: Core Data Types & Deck Management, Task 3: Authoritative Game Coordinator & State Sanitization, Core Objectives:, vitest, createInitialBotMemory(), updateBotMemory(), DebugSnapshot, createDecks() (+45 more)

### Community 2 - "server.ts"
Cohesion: 0.06
Nodes (37): 5.3 React Hook (`src/network/useMultiplayerGame.ts`), ws, GameCoordinator, formatLog, formatLogMessage(), LogContext, logger, LogLevel (+29 more)

### Community 3 - "Meld"
Cohesion: 0.06
Nodes (64): Task 5: Visual Card & Meld Board UI Components, Task 6: Hand, Action Controls, Scoreboard & Inspector Components, Global Constraints, Task 1: UI Terminology Migration: "Meld" -> "Sequence" Across Components & Modals, Task 3: Casino Felt Table Styling & Wide Layout Container, Task 4: Center Table Deck Refinement & Click-To-Zoom on Discard Pile, Task 5: Sequence Zoom Modal & Enlarged Card Sizing, Task 6: Full Integration Verification & Build Audit (+56 more)

### Community 4 - "SanitizedGameState"
Cohesion: 0.25
Nodes (12): Task 6: Multiplayer UI Components: Mode Selector, Create/Join View & Interactive Lobby, LobbySeat, SanitizedGameState, UseMultiplayerGameReturn, CreateJoinView(), CreateJoinViewProps, LobbyView(), LobbyViewProps (+4 more)

### Community 5 - "useLocalGame.ts"
Cohesion: 0.07
Nodes (41): clearDebugLog(), DebugPlayerSnapshot, exportDebugLogFile(), GameDebugLogger, getDebugLogData(), getDebugSnapshotCount(), globalDebugLogger, MAX_DEBUG_SNAPSHOTS (+33 more)

### Community 6 - "Bot AI & Turn Decision Strategies"
Cohesion: 0.08
Nodes (76): Bot Intelligence Enhancements Implementation Plan, Global Constraints, Task 10: Strict Lockdown Against Opponent on 1 Card & Burying Connecting Cards for Partner, Task 1: Clean 7 Completion Priority Over Opening New 3-Card Melds, Task 2: Preserving Clean Runs (Preventing Premature Wildcard Tainting), Task 3: Multi-Meld Opening Turns (Pure + Dirty in the Same Turn), Task 4: Natural Joker Retrieval Priority & Mid-Turn Re-Planning, Task 5: Mid-Turn Pukar Claim Continuation (+68 more)

### Community 7 - "server/types.ts"
Cohesion: 0.17
Nodes (12): Task 1: Networking Dependencies, Core Server Types & Structured Diagnostic Logger, ClientMessage, ClientMessageType, RoomStatus, Seat, ServerMessage, ServerMessageType, GOOGLE_STUN_CONFIG (+4 more)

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

### Community 17 - "useMultiplayerGame.ts"
Cohesion: 0.33
Nodes (14): clearSessionCredentials(), getLocalStorage(), getSessionCredentials(), getStorage(), getStoredPlayerName(), memoryFallback, PLAYER_NAME_STORAGE_KEY, resetMemoryFallback() (+6 more)

### Community 21 - "Game Rules & Mechanics"
Cohesion: 0.08
Nodes (23): Deck Setup & Dealing, Game Modes, Game Rules & Mechanics, Getting Started, Installation, License, Local Pass & Play, Melds & Sequences (+15 more)

### Community 22 - "Design Specification: Pukar Multiplayer (LAN & Online)"
Cohesion: 0.09
Nodes (22): 1. Executive Summary & Objective, 2. High-Level Architecture & System Topology, 3.1 Client → Server Messages, 3.2 Server → Client Messages, 3. Network Protocol Specification, 4.1 Diagnostic Logger (`server/logger.ts`), 4.2 Room Manager (`server/room-manager.ts`), 4.3 Game Coordinator (`server/game-coordinator.ts`) (+14 more)

### Community 23 - "useMultiplayerGame.test.ts"
Cohesion: 0.19
Nodes (7): createMockElement(), ElementMock, HTMLElementMock, HTMLIFrameElementMock, mockDoc, MockWebSocket, renderHook()

### Community 24 - "Global Constraints"
Cohesion: 0.33
Nodes (5): Global Constraints, Pukar Multiplayer (LAN & Online) Implementation Plan, Task 2: Decoupled Room Manager & Reconnection Session Store, Task 4: WebSocket Server, Connection Lifecycle & Multi-Client E2E Test Suite, Task 5: Client Networking Layer & React State Hook (`useMultiplayerGame`)

### Community 25 - "3. Game Rules & Formal Specification"
Cohesion: 0.12
Nodes (15): 1. Executive Summary & Objective, 2.1 Engine Principles, 2. Architecture & Multiplayer Readiness, 3.1 Players, Decks & Dealing, 3.2 Card Model & Jokers, 3.3 Melds & Sequences, 3.4 Turn Lifecycle State Machine, 3.5 Stock Deck Exhaustion & Round Termination (+7 more)

### Community 26 - "socket-client.ts"
Cohesion: 0.33
Nodes (4): MessageHandler, resolveDefaultSocketUrl(), SocketClientOptions, StatusHandler

### Community 27 - "SocketClient"
Cohesion: 0.18
Nodes (4): SocketClient, ConnectionStatus, UseMultiplayerGameOptions, MultiplayerStatusBarProps

### Community 30 - "build-royal-heritage-deck.py"
Cohesion: 0.25
Nodes (8): build_aces_and_jokers(), build_court_cards(), build_master_base_pristine(), create_bespoke_gold_numeral(), erase_isolated_emblem(), generate_pip_card(), get_positions(), main()

### Community 36 - "Global Constraints"
Cohesion: 0.29
Nodes (6): Global Constraints, Pukar Card Game Implementation Plan, Task 1: Project Scaffolding & Configuration, Task 3: Meld Validation, Scoring & Movable "2" Joker Dynamics, Task 4: Pure Game Engine Reducer & Turn Lifecycle, Task 7: Full Application Assembly & End-to-End Verification

### Community 40 - "Team"
Cohesion: 0.11
Nodes (31): Pukar Table UI Redesign & Sequence Renaming Plan, Task 2: Relative Seating Calculation & `PlayerSeat` / `TableSeating` Component, calculateMatchMVP(), FeederAward, getBiggestHeistAward(), getChiefFeederAward(), HeistAward, MatchMVPAward (+23 more)

## Knowledge Gaps
- **12 isolated node(s):** `@types/node`, `@types/react`, `@types/react-dom`, `@types/ws`, `@vitest/coverage-v8` (+7 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 286 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `vitest` connect `vitest` to `App.tsx`, `server.ts`, `Meld`, `SanitizedGameState`, `useLocalGame.ts`, `Bot AI & Turn Decision Strategies`, `server/types.ts`, `Team`, `Package Manifest & Metadata`, `useMultiplayerGame.ts`, `useMultiplayerGame.test.ts`?**
  _High betweenness centrality (0.141) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Card` (e.g. with `Task 2: Core Data Types & Deck Management` and `Task 5: Visual Card & Meld Board UI Components`) actually correct?**
  _`Card` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@types/node`, `@types/react`, `@types/react-dom` to the rest of the system?**
  _12 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05266106442577031 - nodes in this community are weakly interconnected._
- **Why does `Card` connect `vitest` to `App.tsx`, `server.ts`, `Meld`, `useLocalGame.ts`, `Bot AI & Turn Decision Strategies`, `Team`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `Meld` (e.g. with `Task 2: Core Data Types & Deck Management` and `Task 5: Visual Card & Meld Board UI Components`) actually correct?**
  _`Meld` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `vitest` be split into smaller, more focused modules?**
  _Cohesion score 0.06022408963585434 - nodes in this community are weakly interconnected._