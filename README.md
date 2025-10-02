# Inventory Management System

A secure, immutable inventory management system built with Node.js, Express, and ImmuDB. This system provides cryptographic proof of all inventory transactions and ensures data integrity through ImmuDB's tamper-proof database.

## Features

- **Immutable Transaction History**: All inventory changes are permanently recorded with cryptographic verification
- **Product Management**: Full CRUD operations for products with SKU-based identification
- **Inventory Tracking**: Record stock movements (IN/OUT/ADJUSTMENT) with automatic validation
- **Audit Trail**: Complete audit history with verification status for every transaction
- **Data Integrity**: Cryptographic proof that data hasn't been tampered with
- **API Authentication**: Secure API key-based authentication
- **Stock Validation**: Prevents negative stock levels and validates all operations
- **Real-time Snapshots**: Current inventory levels calculated from transaction history

## Architecture

### Technology Stack

- **Node.js** + **Express**: REST API server
- **ImmuDB**: Immutable database with cryptographic verification
- **Docker**: Containerized deployment
- **Joi**: Input validation
- **Helmet**: Security headers
- **Morgan**: Request logging

### Design Decisions

1. **SKU-based Product Identification**: Products are identified by SKU rather than auto-generated IDs for better real-world compatibility
2. **Transaction-based Stock Calculation**: Current stock is calculated from the initial quantity plus all transactions, ensuring complete audit trail
3. **Verified Operations**: All critical operations use ImmuDB's `verifiedSet` and `verifiedGet` for cryptographic proof
4. **Atomic Transactions**: Each inventory movement is atomic and validated before being committed
5. **Dual Transaction Storage**: Transactions are stored both by SKU (for history queries) and by transaction ID (for audit lookups)

## Setup Instructions

### Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for local development)

### Setup Local Development with Docker

1. Clone the repository and navigate to the project directory
```bash
git clone git@github.com:archiemercader/inventory-management-system.git
```

2. Create `.env` file: (you can configure the `.env` file if necessary)
```bash
cp .env.example .env
```

3. Configure environment variables in `.env`:
```env
NODE_ENV=development
PORT=3000
# ImmuDB Configuration
IMMUDB_HOST=localhost
IMMUDB_PORT=3322
IMMUDB_USER=immudb
IMMUDB_PASSWORD=immudb
IMMUDB_DATABASE=inventory
# API Security
API_KEY=your-secure-api-key
ADMIN_PASSWORD=admin123
```

4. Start the services:
```bash
docker-compose up -d
```

5. Verify services are running:
```bash
docker-compose ps
```

6. Install dependencies:
```bash
npm install
```

7. Run the application:
```bash
npm run dev
```

8. Check application health:
```bash
curl http://localhost:3000/health
```

## API Documentation

### Authentication

All API endpoints require authentication via API key. Include the following headers:

```
x-api-key: your-secure-api-key
x-user-email: user@example.com
```

### Endpoints

#### Products

**POST /api/products**
- Add new product to inventory
- Returns product with ImmuDB verification hash

Request:
```json
{
  "sku": "PROD-001",
  "name": "Laptop",
  "description": "Gaming Laptop",
  "price": 1299.99,
  "quantity": 50,
  "category": "Electronics",
  "supplier": "TechCorp"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "sku": "PROD-001",
    "name": "Laptop",
    "description": "Gaming Laptop",
    "price": 1299.99,
    "quantity": 50,
    "category": "Electronics",
    "supplier": "TechCorp",
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-15T10:30:00Z",
    "created_by": "user@example.com",
    "verification": {
      "tx": 1,
      "verified": true
    }
  }
}
```

**GET /api/products/:sku**
- Get product details with current stock level
- Includes data integrity verification

Response:
```json
{
  "success": true,
  "data": {
    "sku": "PROD-001",
    "name": "Laptop",
    "current_stock": 45,
    "verification": {
      "verified": true,
      "tx": 5
    }
  }
}
```

**GET /api/products**
- List all products with current stock levels

**PUT /api/products/:sku**
- Update product information

**DELETE /api/products/:sku**
- Soft delete product (marks as deleted but retains history)

#### Inventory Transactions

**POST /api/inventory/transaction**
- Record inventory movement with cryptographic proof
- Validates stock levels and prevents negative inventory

Request:
```json
{
  "sku": "PROD-001",
  "type": "OUT",
  "quantity": 5,
  "reason": "Sale Order #456"
}
```

Response:
```json
{
  "success": true,
  "data": {
    "transaction_id": "uuid-here",
    "sku": "PROD-001",
    "type": "OUT",
    "quantity_change": -5,
    "reason": "Sale Order #456",
    "performed_by": "user@example.com",
    "timestamp": "2024-01-15T14:30:00Z",
    "previous_stock": 50,
    "new_stock": 45,
    "verification": {
      "tx": 3,
      "verified": true,
      "hash": "0x..."
    }
  }
}
```

Transaction types:
- `IN`: Stock receipt/addition
- `OUT`: Stock removal/sale
- `ADJUSTMENT`: Manual stock adjustment (can be positive or negative)

**GET /api/inventory/history/:sku**
- Complete transaction history for a product
- Includes verification status and running balance

Response:
```json
{
  "success": true,
  "data": {
    "sku": "PROD-001",
    "product_name": "Laptop",
    "initial_quantity": 50,
    "current_stock": 45,
    "transaction_count": 2,
    "transactions": [
      {
        "transaction_id": "uuid-1",
        "type": "OUT",
        "quantity_change": -5,
        "reason": "Sale Order #456",
        "performed_by": "user@example.com",
        "timestamp": "2024-01-15T14:30:00Z",
        "running_balance": 45,
        "verification": {
          "verified": true,
          "tx": 3
        }
      }
    ]
  }
}
```

**GET /api/inventory/snapshot**
- Current inventory levels for all products
- Includes last transaction timestamp

**GET /api/inventory/low-stock?threshold=10**
- Get products with stock below threshold

#### Audit & Verification

**GET /api/audit/verify/:transaction_id**
- Verify specific transaction hasn't been tampered
- Returns cryptographic proof

Response:
```json
{
  "success": true,
  "data": {
    "transaction": {
      "transaction_id": "uuid-here",
      "sku": "PROD-001",
      "type": "OUT",
      "quantity_change": -5
    },
    "verification": {
      "verified": true,
      "tx_id": 3,
      "tampered": false
    },
    "cryptographic_proof": {
      "total_revisions": 1,
      "history": [
        {
          "tx": 3,
          "timestamp": "2024-01-15T14:30:00Z",
          "revision": 0
        }
      ]
    }
  }
}
```

**GET /api/audit/product/:sku**
- Complete audit trail for a product
- All revisions and transactions

**GET /api/audit/integrity-check**
- Verify database integrity across all products
- Returns verification status for each product

**GET /api/audit/timeline?limit=50&offset=0**
- System-wide audit timeline
- All transactions across all products

### Health Check

**GET /health**
```json
{
  "status": "ok",
  "message": "Inventory Management System is running",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

## Error Handling

The API returns structured error responses:

```json
{
  "success": false,
  "error": "Error message",
  "details": {
    "field": "quantity",
    "message": "Must be a positive integer"
  }
}
```

Common HTTP status codes:
- `200`: Success
- `201`: Created
- `400`: Bad Request (validation error)
- `401`: Unauthorized (invalid/missing API key)
- `404`: Not Found
- `409`: Conflict (duplicate SKU)
- `500`: Internal Server Error
- `503`: Service Unavailable (database connection error)

## Core Features Implementation

### Verification Logic
- All critical reads use `verifiedGet` operations
- State is stored and checked for tampering detection
- Each transaction includes cryptographic proof

### Transaction Atomicity
- Inventory updates are atomic
- Stock validation prevents race conditions
- Transactions are verified before commit

### Error Handling
- Connection failure handling with graceful degradation
- Verification failure detection and reporting
- Invalid operation prevention (negative stock, etc.)
- Input validation with detailed error messages

### Basic Authentication
- API key authentication for all endpoints
- User tracking for all inventory changes
- Performed_by field in all transactions

## Testing

### Using Postman Collection

Added a Postman collection is included in `postman_collection.json` with all API endpoints pre-configured.

**Import the Collection:**

1. Open Postman
2. Click **Import** button (top left)
3. Select **File** tab
4. Click **Choose Files** and select `postman_collection.json` from the project directory
5. Click **Import**

**Configure Variables:**

After importing, configure the collection variables:

1. Select the **Inventory Management API** collection
2. Go to the **Variables** tab
3. Update the following variables if needed:
   - `base_url`: Default is `http://localhost:3000`
   - `api_key`: Your API key from `.env` (default: `your-secure-api-key`)
   - `user_email`: Email for tracking operations (default: `test@example.com`)

**Available Endpoints:**

The collection includes all API endpoints organized by category:
- **Health Check**: Verify service status
- **Products**: Create, read, update, delete products
- **Inventory**: Record transactions, view history, check stock levels
- **Audit**: Verify transactions, check integrity, view audit trails

### Manual Testing with cURL

Create a product:
```bash
curl -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-secure-api-key" \
  -H "x-user-email: test@example.com" \
  -d '{
    "sku": "PROD-001",
    "name": "Laptop",
    "description": "Gaming Laptop",
    "price": 1299.99,
    "quantity": 50,
    "category": "Electronics",
    "supplier": "TechCorp"
  }'
```

Record a transaction:
```bash
curl -X POST http://localhost:3000/api/inventory/transaction \
  -H "Content-Type: application/json" \
  -H "x-api-key: your-secure-api-key" \
  -H "x-user-email: test@example.com" \
  -d '{
    "sku": "PROD-001",
    "type": "OUT",
    "quantity": 5,
    "reason": "Sale Order #456"
  }'
```

Get product history:
```bash
curl http://localhost:3000/api/inventory/history/PROD-001 \
  -H "x-api-key: your-secure-api-key"
```

Verify transaction:
```bash
curl http://localhost:3000/api/audit/verify/<transaction-id> \
  -H "x-api-key: your-secure-api-key"
```

## Project Structure

```
├── src/
│   ├── config/
│   │   └── immudb.js          # ImmuDB connection and verification methods
│   ├── controllers/
│   │   ├── productController.js
│   │   ├── inventoryController.js
│   │   └── auditController.js
│   ├── routes/
│   │   ├── products.js
│   │   ├── inventory.js
│   │   └── audit.js
│   ├── middleware/
│   │   ├── auth.js             # API key authentication
│   │   ├── validation.js       # Request validation
│   │   └── errorHandler.js     # Global error handling
│   └── server.js               # Application entry point
├── docker-compose.yml
├── Dockerfile
├── package.json
├── postman_collection.json
├── .env
└── .env.example
```

## Security Considerations

1. **Change default credentials**: Update `API_KEY` and `ADMIN_PASSWORD` in production
2. **Use HTTPS**: Deploy behind a reverse proxy with SSL/TLS
3. **Rate limiting**: Consider adding rate limiting middleware
4. **Input sanitization**: All inputs are validated with Joi schemas
5. **Security headers**: Helmet.js is configured for security headers

### Thank you
