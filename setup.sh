#!/bin/bash

echo "🚀 Setting up Medical Health Records Application..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if .env file exists
if [ ! -f .env ]; then
    echo "📝 Creating .env file from template..."
    cp env.example .env
    echo "✅ .env file created. Please review and update the configuration if needed."
else
    echo "✅ .env file already exists."
fi

# Start infrastructure
echo "🐳 Starting PostgreSQL and MinIO..."
docker compose up -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check if services are healthy
if ! docker compose ps | grep -q "healthy"; then
    echo "⚠️  Services may not be fully ready. Waiting a bit more..."
    sleep 10
fi

# Install dependencies
echo "📦 Installing Node.js dependencies..."
npm install

# Generate Prisma client
echo "🗄️  Generating Prisma client..."
npx prisma generate

# Run database migrations
echo "🔄 Running database migrations..."
npx prisma migrate dev --name init

echo ""
echo "🎉 Setup complete! You can now start the development server:"
echo "   npm run dev"
echo ""
echo "📱 The application will be available at: http://localhost:3000"
echo "🗄️  MinIO console available at: http://localhost:9001"
echo "   Username: minioadmin"
echo "   Password: minioadmin123"
echo ""
echo "🔐 Don't forget to update your .env file with secure secrets for production use!"
