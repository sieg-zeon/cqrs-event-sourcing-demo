# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A demo application implementing CQRS + Event Sourcing patterns. Uses Aggregates to enforce domain rules with separated Command and Query Services.

## Implementation Guidelines and Architecture Principles

### Layer Structure and Dependencies

```text
Presentation → Application → Domain → Infrastructure
```

- **Presentation layer** depends only on **Application layer**
- **Application layer** depends on **Domain layer**
- **Infrastructure layer** provides implementations for other layers
- Apply Dependency Inversion Principle (DIP) - Domain layer has no external dependencies

### Dependency Injection (DI)

- DI container using **tsyringe**
- Make classes injectable with `@injectable()` decorator
- Centralize token management in `src/shared/di/tokens.ts`
- Register dependencies in `src/shared/di/container.ts`
- Require `import "reflect-metadata"` at entry points

### Error Handling

Use custom error class hierarchy:

```typescript
BaseError
├── DomainError (Domain rule violations)
│   ├── InsufficientBalanceError
│   └── InvalidAmountError
├── ApplicationError (Application layer errors)
│   ├── ValidationError
│   └── RequiredFieldError
└── InfrastructureError (Infrastructure layer errors)
    ├── DatabaseConnectionError
    └── EventBusError
```

### Configuration Management

- Centralize environment variables with `ConfigService` singleton
- Type-safe configuration value retrieval
- Default values and validation capabilities

### Event-Driven Design

- Event types as constants (`EVENT_TYPES`)
- Common event sourcing logic in `AggregateRoot` base class
- Separate event processing and Read Model updates with BalanceProjectionHandler

## Architecture

### Service Structure

1. **Command API Service** (Port 3010) - Accepts deposit/withdraw commands and publishes events
2. **Query API Service** (Port 3011) - Provides balance queries (read-only from MySQL)
3. **Projection Service Entry** - Subscribes to EventBus and updates Read Model via BalanceProjectionHandler
4. **AccountAggregate** - Replays events to restore state and enforces domain rules (balance cannot go negative)

### Data Stores

- **MongoDB** - Event Store (persists event history)
- **MySQL** - Read Model (current balance state)
- **Redis** - Pub/Sub (asynchronous event delivery)

### Data Flow

1. Command API → UseCase → Aggregate validation → MongoDB save → Redis publish
2. Projection Entry subscribes to EventBus → BalanceProjectionHandler → MySQL update
3. Query API → UseCase → BalanceQueryService → Direct balance retrieval from MySQL

## Development Environment Setup

### Required Docker Services

```bash
# Start services with Docker Compose
docker-compose up -d mongo mysql redis
```

### Service Implementation Notes

#### Command API Service

- `/deposit` - Process deposit events
- `/withdraw` - Process withdrawal events
- Delegate to Aggregate for business rule validation
- Always publish to Redis after saving events to MongoDB

#### Query API Service

- `/balance` - Balance inquiry
- Direct read from MySQL balances table (no writes)

#### Projection Service Entry

- Subscribe directly to events from EventBus
- Delegate processing to BalanceProjectionHandler
- Update MySQL balances table based on event type
- Must implement idempotency

## Data Schema

### MongoDB events collection

```json
{
  "_id": "event-uuid",
  "account_id": "account-1",
  "type": "deposit|withdraw",
  "amount": 100,
  "created_at": "2025-08-26T12:00:00Z"
}
```

### MySQL balances table

```sql
CREATE TABLE balances (
  account_id VARCHAR(255) PRIMARY KEY,
  balance DECIMAL(10, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

## Code Conventions

### Formatting Settings

- Use Prettier (semi: true, printWidth: 100, trailingComma: "all")
- Enable editor auto-formatting

### TypeScript/JavaScript Implementation

- Prefer absolute imports over relative paths
- Utilize ESLint and auto-import organization
- Enable strict type checking with **strict: true**
- Avoid using any type, provide proper type definitions
- Use constants for magic strings like event types

### Testing Strategy

- Unit tests: Focus on Domain and Application layer business logic
- E2E tests: Verify entire system behavior with running services
- Minimize mocking, test in environments close to actual operation

## Implementation Priority (Completed)

1. ✅ MongoDB Event Store implementation
2. ✅ AccountAggregate implementation (event replay and rule validation)
3. ✅ Command API basic endpoints
4. ✅ Redis Pub/Sub implementation
5. ✅ Projection Service implementation
6. ✅ MySQL Read Model implementation
7. ✅ Query API Service implementation

## Future Extension Guidelines

- Follow existing architecture patterns when adding new features
- Remember to register with DI container
- Use custom error classes appropriately
- Add constants to `EVENT_TYPES` when adding event types
- Concentrate business logic in Domain layer
- Keep Infrastructure layer implementations loosely coupled via interfaces

## Code Quality Checks

After completing any implementation, always run the following commands to ensure code quality:

```bash
# Type checking
nr check

# Linting
nr lint

# Code formatting
nr format

# Run all tests
nr test
```

These commands help maintain consistent code quality and catch issues early.
