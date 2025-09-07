# Medical Health Records Application

A secure, privacy-focused medical records management system built with Next.js, Prisma, and PostgreSQL. This application implements role-based access control (RBAC) with QR code consent sharing for secure patient data access.

## 🚀 Features

### Core Functionality
- **JWT Authentication** with role-based access control
- **QR Code Consent System** for secure patient data sharing
- **Medical Records Management** with structured data storage
- **Prescription Tracking** from issuance to dispense
- **Appointment Scheduling** and management
- **Comprehensive Audit Logging** for all data access
- **File Upload Support** with MinIO/S3 storage

### User Roles
1. **Patient** - Owns health data, generates QR consent codes
2. **Doctor** - Accesses patient data with consent, creates records
3. **Hospital Admin** - Manages doctors and appointments
4. **Pharmacy** - Scans prescriptions and logs dispense events

### Security Features
- JWT tokens for all API requests
- Consent-based access control
- Short-lived QR codes (5 minutes to 1 hour)
- Comprehensive audit logging
- Role-based permissions

## 🛠️ Tech Stack

- **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: PostgreSQL with Prisma ORM
- **File Storage**: MinIO (S3-compatible)
- **Authentication**: JWT with bcrypt password hashing
- **Validation**: Zod schema validation
- **QR Codes**: qrcode library
- **Deployment**: Docker Compose for local development

## 📋 Prerequisites

- Node.js 18+ 
- Docker and Docker Compose
- Git

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd medical-health-records
```

### 2. Environment Setup

Copy the environment file and configure it:

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
# Database
DATABASE_URL="postgresql://medical_user:medical_password@localhost:5432/medical_records"

# JWT
JWT_SECRET="your-super-secret-jwt-key-here-change-in-production"

# MinIO/S3
MINIO_ENDPOINT="localhost"
MINIO_PORT=9000
MINIO_ACCESS_KEY="minioadmin"
MINIO_SECRET_KEY="minioadmin123"
MINIO_BUCKET="medical-records"
MINIO_USE_SSL=false

# Next.js
NEXTAUTH_SECRET="your-nextauth-secret-here"
NEXTAUTH_URL="http://localhost:3000"

# App
NODE_ENV="development"
```

### 3. Start Infrastructure

Start PostgreSQL and MinIO using Docker Compose:

```bash
docker compose up -d
```

Wait for services to be healthy (check with `docker compose ps`).

### 4. Install Dependencies

```bash
npm install
```

### 5. Database Setup

Generate Prisma client and run migrations:

```bash
npx prisma generate
npx prisma migrate dev --name init
```

### 6. Start Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:3000`

## 🏗️ Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── register/      # User registration
│   │   ├── login/         # User authentication
│   │   ├── patient/qr/    # QR code generation
│   │   ├── consent/       # Consent management
│   │   ├── records/       # Medical records
│   │   ├── prescriptions/ # Prescriptions
│   │   ├── dispense/      # Pharmacy dispense
│   │   └── appointments/  # Appointment management
│   ├── patient/           # Patient dashboard pages
│   ├── doctor/            # Doctor dashboard pages
│   ├── hospital/          # Hospital admin pages
│   ├── pharmacy/          # Pharmacy dashboard pages
│   ├── globals.css        # Global styles
│   ├── layout.tsx         # Root layout
│   └── page.tsx           # Landing page
├── lib/                   # Utility libraries
│   ├── auth.ts            # Authentication utilities
│   ├── prisma.ts          # Database client
│   ├── s3.ts              # File storage utilities
│   ├── qr.ts              # QR code generation
│   └── validation.ts      # Zod validation schemas
└── types/                 # TypeScript type definitions

prisma/
└── schema.prisma          # Database schema

docker-compose.yml         # Infrastructure setup
```

## 🔐 Authentication Flow

### User Registration
1. User selects role (Patient, Doctor, Hospital Admin, Pharmacy)
2. Fills in role-specific profile information
3. Account is created with hashed password

### User Login
1. User provides email and password
2. System verifies credentials and returns JWT token
3. Token is stored in localStorage for subsequent requests

### Consent Management
1. **Patient generates QR code** with selected permissions and expiration
2. **Doctor scans QR code** to get temporary access
3. **Access is granted** for specified duration with selected scopes
4. **Audit logs** track all access attempts

## 📱 Usage Examples

### Patient Workflow
1. Register as a patient
2. Login to dashboard
3. Generate QR consent code with desired permissions
4. Show QR code to doctor
5. View medical records and prescriptions

### Doctor Workflow
1. Register as a doctor (requires hospital ID)
2. Login to dashboard
3. Scan patient's QR code
4. Access patient records and create new ones
5. Issue prescriptions

### Pharmacy Workflow
1. Register as a pharmacy
2. Login to dashboard
3. Enter prescription ID or scan barcode
4. Log dispense event
5. View dispense history

## 🗄️ Database Schema

The application uses a comprehensive database schema with the following main entities:

- **User**: Base user information and authentication
- **Patient**: Patient-specific health information
- **Doctor**: Medical professional details
- **Hospital**: Healthcare facility information
- **Pharmacy**: Pharmacy details
- **MedicalRecord**: Patient health records
- **Prescription**: Medication prescriptions
- **Appointment**: Scheduled appointments
- **AccessGrant**: Temporary access permissions
- **QRConsent**: QR code consent tokens
- **DispenseEvent**: Prescription dispense tracking
- **AuditLog**: Comprehensive access logging

## 🔒 Security Considerations

### Data Protection
- All passwords are hashed using bcrypt
- JWT tokens have configurable expiration times
- QR codes are short-lived and single-use
- Patient data access requires explicit consent

### Access Control
- Role-based permissions for all operations
- Consent-based access to patient data
- Audit logging for all data access
- No PII stored in QR codes

### API Security
- JWT authentication on all protected routes
- Input validation using Zod schemas
- Rate limiting considerations (implement as needed)
- CORS configuration for production

## 🚀 Deployment

### Production Considerations
1. **Environment Variables**: Use strong, unique secrets
2. **Database**: Use managed PostgreSQL service
3. **File Storage**: Use production S3 or MinIO instance
4. **HTTPS**: Enable SSL/TLS encryption
5. **Monitoring**: Implement logging and monitoring
6. **Backup**: Regular database backups

### Docker Production
```bash
# Build production image
docker build -t medical-records .

# Run with production environment
docker run -p 3000:3000 --env-file .env.production medical-records
```

## 🧪 Testing

### Manual Testing
1. **Patient Registration**: Create a patient account
2. **Doctor Registration**: Create a doctor account
3. **QR Generation**: Generate consent QR code
4. **Consent Exchange**: Scan QR code as doctor
5. **Data Access**: Access patient records with consent
6. **Prescription Flow**: Create and dispense prescriptions

### API Testing
Use tools like Postman or curl to test API endpoints:

```bash
# Test registration
curl -X POST http://localhost:3000/api/register \
  -H "Content-Type: application/json" \
  -d '{"name":"John Doe","email":"john@example.com","password":"password123","role":"PATIENT"}'

# Test login
curl -X POST http://localhost:3000/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"john@example.com","password":"password123"}'
```

## 🐛 Troubleshooting

### Common Issues

1. **Database Connection Error**
   - Ensure Docker containers are running
   - Check DATABASE_URL in .env
   - Verify PostgreSQL is healthy

2. **MinIO Connection Error**
   - Check MinIO container status
   - Verify MINIO_* environment variables
   - Access MinIO console at http://localhost:9001

3. **Prisma Migration Issues**
   - Reset database: `npx prisma migrate reset`
   - Regenerate client: `npx prisma generate`

4. **JWT Errors**
   - Verify JWT_SECRET is set
   - Check token expiration
   - Ensure Authorization header format

### Logs
Check Docker logs for infrastructure issues:
```bash
docker compose logs postgres
docker compose logs minio
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:
1. Check the troubleshooting section
2. Review the code and documentation
3. Open an issue on GitHub

## 🔮 Future Enhancements

- **Mobile App**: React Native application
- **Real-time Updates**: WebSocket integration
- **Advanced Analytics**: Patient health insights
- **Integration APIs**: EHR system connections
- **Multi-language Support**: Internationalization
- **Advanced Security**: 2FA, biometric authentication
- **AI Features**: Medical record analysis, diagnosis assistance

---

**Note**: This is a demonstration application. For production use in healthcare, ensure compliance with relevant regulations (HIPAA, GDPR, etc.) and implement additional security measures as required by your jurisdiction.
"# startup-healthcare" 
