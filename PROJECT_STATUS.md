# NM Nexus — Project Status

## 1. Project Overview
NM Nexus is an independent, modular, AI-powered software ecosystem designed to support personal productivity, learning, software development, and business operations.

The goal is to support Windows, Linux, macOS, and other supported platforms.

## 2. Development Stack
- TypeScript
- Node.js
- npm workspaces
- Vitest
- ESLint
- Prettier

## 3. Project Structure
Current main workspace:

`packages/core/`

Core source files:
- event-bus.ts
- service-lifecycle.ts
- service-registry.ts
- service-runtime.ts
- service-manager.ts
- index.ts

## 4. Implemented Functionality
- EventBus
- Service Registry
- Service Lifecycle Management
- Service Runtime Registry
- Core Service Manager
- Service initialization
- Service startup
- Service shutdown
- Duplicate operation prevention
- Active operation tracking
- Service lifecycle events
- Service failure notifications for initialization and startup
- Service failure notifications for shutdown failures.
- Controlled service state transitions through lifecycle operations      (no  public manual state override in CoreServiceManager).
- Event handler failure isolation and AggregateError reporting
- Safe subscription snapshot behavior during event publishing
- Protected unsubscribe callbacks against stale subscription cleanup
- Protected ServiceRegistry data using defensive copies in get() and list()
- Centralized and strengthened service-name validation
- Expanded ServiceRegistry test coverage from 11 to 19 tests
- Centralized ServiceRuntimeRegistry service-name normalization and validation
- Strengthened ServiceRuntimeRegistry runtime adapter validation
- Consistent service-name validation across register(), get(), and unregister()
- Verified runtime identity preservation and safe duplicate registration handling
- Expanded ServiceRuntimeRegistry test coverage to 20 tests

## 5. Latest Verified Results
- Test files: 5 passed
- Total tests: 86 passed
- ServiceRegistry tests: 19 passed
- EventBus tests: 20 passed
- ServiceRuntimeRegistry tests: 20 passed
- ServiceManager tests: 19 passed
- ServiceLifecycle tests: 8 passed
- TypeScript core build: successful

## 6. Development Progress

Last completed: Step 84 — Core Service Manager architecture review and verification.

Completed:
- Reviewed service registration and removal.
- Verified runtime registration and lifecycle operations.
- Verified prevention of simultaneous operations.
- Verified service failure notifications.
- Confirmed controlled lifecycle state transitions.
- Completed focused Core Service Manager review without unnecessary redesign.

Latest verification:
- 86 tests passed across 5 test files.
- TypeScript core build successful.

Next objective: Prepare the React + TypeScript frontend foundation for NM Nexus.

## 7. Development Rules
1. Preserve previously approved architectural decisions.
2. Avoid duplicating existing functionality.
3. Work incrementally.
4. Explain implementations before coding.
5. Write tests before implementing new behavior where appropriate.
6. Verify changes before moving forward.
7. Keep this document updated at significant milestones.
8. Never mark planned functionality as implemented without verification.

## 8. Important Project Principle
NM Nexus is a long-term modular software project. Prioritize reliable architecture, maintainability, security, privacy, and cross-platform compatibility over rushing implementation.

Always resume from the last verified development step.