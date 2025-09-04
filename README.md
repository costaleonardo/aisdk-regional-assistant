# Concentrix Global Website Assistant

An AI-powered Standard Operating Procedure (SOP) assistant designed specifically for regional website teams. Built with Next.js 14, Vercel AI SDK v5, and PostgreSQL with pgvector, this application provides instant access to SOPs, compliance checking, and escalation management for global website operations.

## Features

- **📋 SOP Management** - Complete Standard Operating Procedure system with version control
- **🌍 Regional Support** - Global and region-specific SOP handling (US-WEST, EMEA, APAC, etc.)
- **✅ Compliance Checking** - Validate procedures against latest approved SOPs
- **🚨 Smart Escalation** - Automatic escalation when issues require global team intervention
- **🔍 Semantic Search** - AI-powered search across all SOPs with similarity scoring
- **📊 SOP Analytics** - Usage tracking and compliance monitoring dashboard
- **📁 File Processing** - Support for PDF, DOCX, TXT, MD, CSV document upload
- **⚡ Streaming Chat** - Real-time responses with GPT-4o and tool visualization
- **🎨 Professional UI** - Concentrix-branded design system with Montserrat typography
- **📱 Responsive Design** - Works seamlessly on desktop and mobile devices
- **📦 TypeScript** - Full type safety across the application

## Tech Stack

- **Framework**: Next.js 14 (App Router) with React 18
- **AI SDK**: Vercel AI SDK v5.0.27 with streaming and tool calling
- **LLM**: OpenAI GPT-4o for chat responses
- **Embeddings**: OpenAI text-embedding-ada-002 (1536 dimensions)
- **Database**: PostgreSQL with pgvector extension and HNSW indexes
- **File Processing**: pdf-parse, mammoth, csv-parse for document handling
- **Styling**: Tailwind CSS v4 with Concentrix design system
- **Typography**: Montserrat font family with custom scales
- **Language**: TypeScript with full type safety
- **Icons**: Lucide React for consistent iconography

## Quick Start

### Prerequisites

1. **OpenAI API Key**: Get one from [OpenAI Platform](https://platform.openai.com/api-keys)
2. **PostgreSQL Database** with pgvector extension:
   - **Neon** (Recommended): [neon.tech](https://neon.tech) - Serverless PostgreSQL with pgvector
   - **Supabase**: [supabase.com](https://supabase.com) - Includes pgvector support
   - **Local**: Install PostgreSQL and pgvector extension

### Installation

1. **Clone the repository**:
```bash
git clone <repository-url>
cd concentrix-website-assistant
```

2. **Install dependencies**:
```bash
pnpm install
# or
npm install
```

**Note**: This project uses `pnpm` as the primary package manager, but `npm` commands work as well.

3. **Set up environment variables**:
```bash
cp .env.example .env
```

Edit `.env` and add your credentials:
```env
OPENAI_API_KEY=sk-...
DATABASE_URL=postgresql://...
```

4. **Initialize the database**:

Run the schema and migrations in your PostgreSQL database:
```bash
# Initial schema
psql $DATABASE_URL < database/schema.sql

# File support migration
psql $DATABASE_URL < database/migrations/001_add_file_columns.sql

# SOP metadata migration (core feature)
psql $DATABASE_URL < database/migrations/002_add_sop_metadata.sql
```

Or use your database provider's SQL editor to run these files in order.

5. **Start the development server**:
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see your application.

## Usage

### 1. SOP Management

**Add SOPs to the system**:
- Upload SOP documents via the Files page (supports PDF, DOCX, TXT, MD, CSV)
- Add SOP content directly through chat: "Add this SOP about deployment procedures..."
- Use the `addResource` tool with proper SOP metadata (version, category, region)

**SOP Features**:
- **Version Control**: Track different versions of SOPs with effective/expiry dates
- **Regional Scope**: Support for GLOBAL, US-WEST, EMEA, APAC, and other regions
- **Categories**: Organize SOPs by category (deployment, security, content, etc.)
- **Approval Status**: Track draft, review, and approved SOPs

### 2. Chat with the Assistant

The AI assistant specializes in website SOP guidance:
- **SOP Search**: "How do I deploy a blog post?" - searches relevant deployment SOPs
- **Compliance Check**: Validates procedures against latest approved guidelines
- **Step-by-step Guidance**: Provides detailed instructions from stored procedures
- **Smart Escalation**: Automatically escalates complex issues to global team
- **Regional Context**: Considers your region's specific SOPs and variations

### Available AI Tools

The chat interface includes specialized tools for SOP management:

- **`addResource`**: Add new SOPs and guidelines to the knowledge base
- **`getInformation`**: Semantic search across all SOP content with similarity scoring
- **`listDocuments`**: Browse available documents with metadata filtering
- **`getDocument`**: Retrieve complete documents with full content
- **`getSOP`**: Get specific SOP with metadata and version information
- **`searchSOPs`**: Advanced SOP search with filters (category, region, version, status)
- **`checkCompliance`**: Validate procedures against latest SOP guidelines
- **`escalateIssue`**: Escalate complex issues requiring global website team intervention

### 3. SOP Dashboard

Access the dashboard at `/dashboard` for:
- SOP usage analytics and statistics
- Active SOPs overview by category and region
- Compliance tracking and escalation logs
- Version management and approval workflows

## Project Structure

```
concentrix-website-assistant/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/              # Main AI chat endpoint with SOP tools
│   │   │   ├── ingest/            # Content ingestion endpoint
│   │   │   ├── upload/            # File upload handler (PDF, DOCX, etc.)
│   │   │   ├── files/             # File management endpoints
│   │   │   │   └── [id]/          # Individual file retrieval
│   │   │   ├── sop/
│   │   │   │   └── dashboard/     # SOP analytics endpoint
│   │   │   ├── test-db/           # Database connectivity testing
│   │   │   ├── test-search/       # Vector search testing
│   │   │   ├── files-debug/       # File operations debugging
│   │   │   └── check-content/     # Content validation
│   │   ├── dashboard/
│   │   │   └── page.tsx           # SOP management dashboard
│   │   ├── files/
│   │   │   └── page.tsx           # File management interface
│   │   ├── page.tsx               # Main chat interface
│   │   ├── layout.tsx             # Root layout with Concentrix branding
│   │   └── globals.css            # Global styles with design system
│   ├── components/
│   │   ├── main-layout.tsx        # Root layout with collapsible sidebar
│   │   ├── sidebar.tsx            # Professional sidebar navigation
│   │   ├── chat-interface.tsx     # Chat UI with streaming and tool visualization
│   │   ├── file-upload.tsx        # Drag-and-drop file uploader
│   │   ├── file-list.tsx          # File management component
│   │   ├── sop-dashboard.tsx      # SOP analytics dashboard
│   │   └── ui/                    # Reusable UI components
│   │       ├── button.tsx         # Styled button component
│   │       ├── card.tsx           # Card component with variants
│   │       ├── input.tsx          # Form input component
│   │       ├── badge.tsx          # Status badge component
│   │       └── quick-actions.tsx  # Quick action buttons
│   ├── lib/
│   │   ├── db.ts                  # PostgreSQL connection with pgvector
│   │   ├── vector-store.ts        # Vector operations with SOP-specific functions
│   │   ├── chunking.ts            # Intelligent text chunking
│   │   └── file-processor.ts      # Multi-format file processing
│   └── types/
│       └── modules.d.ts           # TypeScript module declarations
├── database/
│   ├── schema.sql                 # Base PostgreSQL schema
│   └── migrations/
│       ├── 001_add_file_columns.sql    # File upload support
│       └── 002_add_sop_metadata.sql    # SOP management tables
├── public/
│   ├── concentrix-logo.webp       # Concentrix branding
│   └── logo.svg                   # Application logo
├── docs/
│   └── specs/
│       └── CHECKLIST.md           # Development checklist
├── package.json                   # Dependencies and scripts
├── tailwind.config.js             # Concentrix design system
├── CLAUDE.md                      # Development guidance
└── README.md                      # This file
```

## API Endpoints

### Core Endpoints

#### POST `/api/chat`
Main chat interface with SOP-specialized AI assistant.

**Request body**:
```json
{
  "messages": [
    {
      "role": "user",
      "content": "How do I deploy a WordPress blog post?"
    }
  ]
}
```

#### POST `/api/ingest`
Ingest text content with optional SOP metadata.

**Request body**:
```json
{
  "content": "SOP content...",
  "title": "Website Deployment SOP v2.1",
  "chunkSize": 1000,
  "chunkOverlap": 100,
  "sopMetadata": {
    "version": "2.1",
    "category": "deployment",
    "region": "GLOBAL",
    "effective_date": "2025-01-01"
  }
}
```

#### POST `/api/upload`
Upload files (PDF, DOCX, TXT, MD, CSV) with automatic processing.

**Form data**: `multipart/form-data` with file field

### File Management

#### GET `/api/files`
List all uploaded documents with metadata.

#### GET `/api/files/[id]`
Retrieve specific document by ID.

### SOP Management

#### GET `/api/sop/dashboard`
SOP analytics and usage statistics.

### Debug Endpoints

#### GET `/api/test-db`
Test database connectivity and vector operations.

#### GET `/api/test-search`
Test vector similarity search functionality.

#### GET `/api/files-debug`
Debug file operations and storage.

#### GET `/api/check-content`
Validate content processing and chunking.

## Database Schema

The application uses a comprehensive schema optimized for SOP management:

### Core Tables
- **`documents`**: Stores original content with file metadata and source type
- **`document_chunks`**: Text chunks with 1536-dimensional embeddings

### SOP-Specific Tables
- **`sop_metadata`**: SOP versions, categories, regions, approval status, effective dates
- **`sop_references`**: Tracks SOP usage in chat conversations for analytics
- **`escalations`**: Logs escalation events for compliance tracking
- **`procedure_times`**: Stores estimated vs actual procedure execution times

### Views and Functions
- **`active_sops`**: View of currently effective SOPs
- **`sop_usage_stats`**: Usage analytics by SOP
- **`get_latest_sop_version()`**: Function to retrieve latest SOP versions
- **`log_sop_reference()`**: Function to track SOP citations

### Indexes
- **HNSW index** on embeddings for fast cosine similarity search
- **GIN indexes** on JSONB metadata fields
- **B-tree indexes** on frequently queried SOP metadata fields

## UI Design System

The application uses Concentrix's professional design system:

### Typography
- **Font**: Montserrat font family throughout
- **Scale**: heading-1 (48px) to caption (12px) with proper line heights
- **Weights**: regular (400), medium (500), semibold (600), bold (700)

### Color Palette
- **Primary**: #003D5B (Unifying Blue) - Sidebar and primary accents
- **Secondary**: Jade Green (#007380) for secondary elements
- **Seafoam Teal**: #25E2CC with tints (80%, 60%, 40%, 20%, 10%) for highlights
- **Accent Colors**: 
  - Tangerine Orange (#FF8400) with 20% tint
  - Sunshine Yellow (#FBCA18) with 20% tint
  - Raspberry Pink (#CC3262)
- **Layout**: White content areas with professional blue sidebar theme

### Layout System
- **Sidebar**: Collapsible navigation (64px collapsed, 256px expanded) with smooth animations
- **Responsive**: Mobile-friendly design with proper touch interactions
- **Components**: Consistent UI components with variant support (buttons, cards, badges)
- **Spacing**: Consistent spacing system following Tailwind best practices

## Customization

### Modify the System Prompt

Edit the AI assistant behavior in `src/app/api/chat/route.ts`:

```typescript
system: `Your custom system prompt here...`
```

### Add Custom Tools

Extend the AI capabilities with new tools:

```typescript
tools: {
  yourCustomTool: tool({
    description: 'Tool description',
    inputSchema: z.object({
      // Define parameters with Zod validation
    }),
    execute: async (params) => {
      // Tool implementation
    }
  })
}
```

### Add Custom SOP Categories

Extend SOP categories in the database and AI tools:

```sql
-- Add new categories to your SOPs
INSERT INTO sop_metadata (document_id, version, category, region, effective_date)
VALUES (1, '1.0', 'custom_category', 'GLOBAL', NOW());
```

### Change Embedding Model

Update the embedding model in `src/lib/vector-store.ts`:

```typescript
model: openai.embedding('text-embedding-3-small'), // or another model
```

### Adjust Chunking Strategy

Modify text processing in `src/lib/chunking.ts`:

```typescript
const {
  maxLength = 1000,      // Chunk size
  overlap = 100,         // Overlap between chunks
  minChunkLength = 100   // Minimum chunk size
} = options;
```

### Customize UI Theme

Update the Concentrix design system in `tailwind.config.js`:

```javascript
colors: {
  'unifying-blue': '#003D5B',     // Concentrix primary
  'jade-green': '#007380',        // Concentrix secondary
  'seafoam': {
    100: '#25E2CC',               // Base seafoam teal
    80: '#51EBD6',                // 80% tint
    // ... other tints
  },
  'tangerine': {
    100: '#FF8400',               // Tangerine orange
    20: '#FFE6CC',                // 20% tint
  },
  // Add your custom colors while maintaining brand consistency
}
```

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENAI_API_KEY` | OpenAI API key for embeddings and chat | Yes |
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `NODE_ENV` | Environment (development/production) | No |

## Database Providers

### Neon (Recommended)
1. Sign up at [neon.tech](https://neon.tech)
2. Create a new project
3. Enable pgvector extension:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
4. Copy connection string to `.env`

### Supabase
1. Sign up at [supabase.com](https://supabase.com)
2. Create a new project
3. Enable pgvector in Database → Extensions
4. Copy connection string to `.env`

### Local PostgreSQL
1. Install PostgreSQL
2. Install pgvector:
   ```bash
   git clone https://github.com/pgvector/pgvector.git
   cd pgvector
   make
   make install
   ```
3. Create database and enable extension:
   ```sql
   CREATE DATABASE concentrix_assistant;
   CREATE EXTENSION vector;
   ```

## Production Deployment

### Vercel (Recommended)

1. Push to GitHub
2. Import project in Vercel
3. Add environment variables
4. Deploy

### Docker

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

## Common Issues & Solutions

### "DATABASE_URL environment variable is not set"
- Make sure you've created `.env` file
- Check that `.env` is in the root directory
- Restart the development server

### "pgvector extension not found"
- Enable the extension: `CREATE EXTENSION IF NOT EXISTS vector;`
- Check your database provider supports pgvector
- For Neon: Extension should be available by default
- For Supabase: Enable in Database → Extensions

### "OpenAI API key is invalid"
- Verify your API key is correct
- Check you have credits in your OpenAI account
- Ensure the key has proper permissions

### "SOP metadata not found"
- Ensure you've run migration `002_add_sop_metadata.sql`
- Check that SOP documents have proper metadata when stored
- Use `storeSOP()` function instead of `storeDocument()` for SOPs

### "File upload fails"
- Check file size (max 10MB)
- Verify file type is supported (PDF, DOCX, TXT, MD, CSV)
- Ensure proper file processing dependencies are installed

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - feel free to use this template for your projects.

## Support

For issues and questions:
- Open an issue on GitHub
- Check existing issues for solutions
- Review the documentation above

## Acknowledgments

- [Vercel AI SDK](https://sdk.vercel.ai/) for the excellent AI framework
- [OpenAI](https://openai.com/) for GPT and embedding models
- [pgvector](https://github.com/pgvector/pgvector) for vector similarity search
- [Next.js](https://nextjs.org/) for the React framework

---

**Concentrix Global Website Assistant** - Empowering regional website teams with AI-powered SOP guidance, built with Vercel AI SDK, PostgreSQL, and Concentrix's professional design system.