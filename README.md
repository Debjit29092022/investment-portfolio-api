# Investment Portfolio API

A comprehensive backend API for managing user investment portfolios built with Node.js, Express, and MongoDB.

## 🚀 Features

- **User Authentication**: JWT-based authentication with role-based access control
- **Portfolio Management**: Create, read, update, and delete investment portfolios
- **Transaction Tracking**: Comprehensive transaction management (buy, sell, dividend, deposit, withdrawal)
- **Performance Analytics**: Portfolio returns calculation and performance metrics
- **Caching**: Redis-based caching for improved API performance
- **Rate Limiting**: API rate limiting for security and performance
- **Input Validation**: Comprehensive request validation and error handling
- **Security**: Helmet, CORS, and other security middleware

## 🛠️ Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT (JSON Web Tokens)
- **Caching**: Redis
- **Validation**: Express-validator
- **Security**: Helmet, CORS, bcryptjs
- **Rate Limiting**: Express-rate-limit

## 📋 Prerequisites

- Node.js (v16 or higher)
- MongoDB (v4.4 or higher)
- Redis (v6 or higher) - Optional but recommended for caching

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd investment-portfolio-api
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Configuration

Copy the environment template and configure your variables:

```bash
cp env.example .env
```

Edit `.env` file with your configuration:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/investment-portfolio

# JWT Configuration
JWT_SECRET=your-super-secret-jwt-key-change-in-production
JWT_EXPIRES_IN=7d

# Redis Configuration
REDIS_URL=redis://localhost:6379

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### 4. Start MongoDB and Redis

**MongoDB:**
```bash
# Start MongoDB service
mongod
```

**Redis:**
```bash
# Start Redis service
redis-server
```

### 5. Seed Sample Data (Optional)

```bash
npm run seed
```

This will create sample users, portfolios, and transactions for testing.

### 6. Start the Server

**Development mode:**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The API will be available at `http://localhost:3000`

## 📚 API Documentation

### Base URL
```
http://localhost:3000/api
```

### Authentication

Most endpoints require authentication. Include the JWT token in the Authorization header:

```
Authorization: Bearer <your-jwt-token>
```

### Endpoints

#### Authentication

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| POST | `/auth/register` | User registration | Public |
| POST | `/auth/login` | User login | Public |
| GET | `/auth/me` | Get current user profile | Private |
| PUT | `/auth/profile` | Update user profile | Private |
| PUT | `/auth/change-password` | Change password | Private |
| POST | `/auth/refresh` | Refresh JWT token | Private |
| POST | `/auth/logout` | User logout | Private |

#### Users

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/users` | Get all users (paginated) | Admin |
| GET | `/users/:id` | Get user by ID | Private |
| PUT | `/users/:id` | Update user | Private/Admin |
| DELETE | `/users/:id` | Deactivate user | Admin |
| PUT | `/users/:id/activate` | Activate user | Admin |
| GET | `/users/:id/portfolios` | Get user portfolios | Private |

#### Portfolios

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/portfolios` | Get user portfolios | Private |
| POST | `/portfolios` | Create portfolio | Private |
| GET | `/portfolios/:id` | Get portfolio by ID | Private |
| PUT | `/portfolios/:id` | Update portfolio | Private |
| DELETE | `/portfolios/:id` | Delete portfolio | Private |
| PUT | `/portfolios/:id/deactivate` | Deactivate portfolio | Private |
| GET | `/portfolios/:id/returns` | Get portfolio returns | Private |
| GET | `/portfolios/:id/holdings` | Get portfolio holdings | Private |

#### Transactions

| Method | Endpoint | Description | Access |
|--------|----------|-------------|---------|
| GET | `/transactions` | Get user transactions | Private |
| POST | `/transactions` | Create transaction | Private |
| GET | `/transactions/:id` | Get transaction by ID | Private |
| PUT | `/transactions/:id` | Update transaction | Private |
| DELETE | `/transactions/:id` | Delete transaction | Private |
| GET | `/transactions/summary/portfolio/:id` | Get portfolio transaction summary | Private |
| GET | `/transactions/analytics` | Get transaction analytics | Private |

### Request/Response Examples

#### User Registration

```bash
POST /api/auth/register
Content-Type: application/json

{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john.doe@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "_id": "60f7b3b3b3b3b3b3b3b3b3b3",
      "firstName": "John",
      "lastName": "Doe",
      "email": "john.doe@example.com",
      "role": "user",
      "isActive": true,
      "createdAt": "2023-01-01T00:00:00.000Z"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

#### Create Portfolio

```bash
POST /api/portfolios
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "name": "Growth Portfolio",
  "description": "Aggressive growth-focused portfolio",
  "type": "individual",
  "currency": "USD",
  "settings": {
    "riskLevel": "aggressive",
    "rebalanceFrequency": "quarterly"
  }
}
```

#### Create Transaction

```bash
POST /api/transactions
Authorization: Bearer <jwt-token>
Content-Type: application/json

{
  "portfolioId": "60f7b3b3b3b3b3b3b3b3b3b3",
  "type": "buy",
  "symbol": "AAPL",
  "shares": 10,
  "price": 150.00,
  "fees": 5.00,
  "notes": "Buying Apple stock"
}
```

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | 3000 |
| `NODE_ENV` | Environment mode | development |
| `MONGODB_URI` | MongoDB connection string | mongodb://localhost:27017/investment-portfolio |
| `JWT_SECRET` | JWT signing secret | - |
| `JWT_EXPIRES_IN` | JWT expiration time | 7d |
| `REDIS_URL` | Redis connection string | redis://localhost:6379 |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window (ms) | 900000 (15 min) |
| `RATE_LIMIT_MAX_REQUESTS` | Max requests per window | 100 |

### Database Schema

The API uses three main collections:

1. **Users**: User accounts and profiles
2. **Portfolios**: Investment portfolios with holdings
3. **Transactions**: All portfolio transactions

## 🧪 Testing

### Run Tests
```bash
npm test
```

### Manual Testing

Use the sample data created by the seeding script:

**Sample Users:**
- `john.doe@example.com` / `password123` (Admin)
- `jane.smith@example.com` / `password123` (User)
- `bob.johnson@example.com` / `password123` (User)

## 🚀 Deployment

### Production Considerations

1. **Environment Variables**: Set proper production values
2. **JWT Secret**: Use a strong, unique secret
3. **MongoDB**: Use MongoDB Atlas or production MongoDB instance
4. **Redis**: Use Redis Cloud or production Redis instance
5. **Rate Limiting**: Adjust based on your needs
6. **Logging**: Implement proper logging
7. **Monitoring**: Add health checks and monitoring

### Docker Deployment

```dockerfile
FROM node:16-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 📊 Performance Features

### Caching
- Redis-based caching for frequently accessed data
- Configurable cache duration
- Automatic cache invalidation

### Rate Limiting
- Per-IP rate limiting
- Configurable windows and limits
- Special limits for authentication endpoints

### Database Optimization
- Proper indexing on frequently queried fields
- Efficient aggregation pipelines
- Connection pooling

## 🔒 Security Features

- JWT authentication with configurable expiration
- Password hashing with bcrypt
- Input validation and sanitization
- CORS protection
- Helmet security headers
- Rate limiting to prevent abuse
- Role-based access control

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
3. Add tests if applicable
4. Submit a pull request

## 📝 License

This project is licensed under the MIT License.

## 🆘 Support

For support and questions:
- Create an issue in the repository
- Check the API documentation
- Review the error logs

## 🔮 Future Enhancements

- Real-time stock price updates
- Advanced portfolio analytics
- Rebalancing algorithms
- Tax reporting
- Mobile app support
- WebSocket for real-time updates
- Integration with external brokers
- Advanced charting and visualization

---

**Note**: This is a demonstration API. For production use, ensure proper security measures, error handling, and testing are implemented.
