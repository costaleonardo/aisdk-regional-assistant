import { sql, type Document, type DocumentChunk } from './db';
import { openai } from '@ai-sdk/openai';
import { embed } from 'ai';

export interface SearchResult {
  content: string;
  similarity: number;
  document_id: number;
  chunk_id: number;
  document_title?: string;
  document_url?: string;
}

export interface StoredDocument {
  id: number;
  url?: string;
  title?: string;
  chunksCreated: number;
}

interface FileDocumentInput {
  title: string;
  content: string;
  chunks: string[];
  url?: string;
  metadata?: any;
  file_name?: string;
  file_type?: string;
  file_size?: number;
  source_type?: string;
}

// SOP-specific TypeScript interfaces
export interface SOPMetadata {
  id?: number;
  document_id?: number;
  version: string;
  category: string;
  region: string;
  effective_date: Date | string;
  expiry_date?: Date | string | null;
  is_active?: boolean;
  supersedes_id?: number | null;
  approval_status?: 'approved' | 'draft' | 'review';
  approved_by?: string;
  metadata?: Record<string, any>;
}

export interface SOPSearchFilters {
  category?: string;
  region?: string;
  is_active?: boolean;
  version?: string;
  effective_before?: Date | string;
  effective_after?: Date | string;
  approval_status?: 'approved' | 'draft' | 'review';
}

export interface SOPSearchResult extends SearchResult {
  sop_id?: number;
  version?: string;
  category?: string;
  region?: string;
  effective_date?: Date;
  expiry_date?: Date | null;
}

export interface SOPDocument extends Document {
  sop_metadata?: SOPMetadata;
}

export interface StoredSOPDocument extends StoredDocument {
  sop_id: number;
  version: string;
  category: string;
  region: string;
}

export interface SOPReference {
  chat_message_id: string;
  sop_id: number;
  reference_type?: 'citation' | 'compliance_check' | 'escalation';
  reference_context?: string;
  confidence_score?: number;
}

/**
 * Stores a document and its chunks with embeddings in the database
 */
export async function storeDocument(
  input: FileDocumentInput | { title: string; content: string; url?: string; metadata?: any; chunks?: string[] }
): Promise<StoredDocument> {
  try {
    // Determine chunks - either passed directly or need to be created
    let chunks: string[];
    let content: any;
    
    if ('chunks' in input && input.chunks) {
      // FileDocumentInput or input with chunks
      chunks = input.chunks;
      content = input;
    } else {
      // Legacy format - chunks passed as separate parameter
      // This maintains backward compatibility
      throw new Error('Chunks must be provided in the input object');
    }
    
    // Check if document with URL already exists (if URL provided)
    if ('url' in content && content.url) {
      const existingDoc = await sql`
        SELECT id FROM documents WHERE url = ${content.url}
      `;
      
      if (existingDoc.length > 0) {
        // Delete existing document (cascading deletes will handle chunks)
        await sql`
          DELETE FROM documents WHERE url = ${content.url}
        `;
      }
    }
    
    // Prepare metadata
    const metadata = 'metadata' in content ? content.metadata : {};
    
    // Determine source type
    const sourceType = 'source_type' in content ? content.source_type : 
                      ('file_name' in content ? 'file' : 
                       ('url' in content && content.url ? 'url' : 'text'));
    
    // Insert document with file metadata if available
    console.log('Inserting document into database...');
    console.log('Document data:', {
      url: content.url || null,
      title: content.title,
      contentLength: content.content?.length,
      metadata,
      file_name: 'file_name' in content ? content.file_name : null,
      file_type: 'file_type' in content ? content.file_type : null,
      file_size: 'file_size' in content ? content.file_size : null,
      source_type: sourceType
    });
    
    const [document] = await sql`
      INSERT INTO documents (url, title, content, metadata, file_name, file_type, file_size, source_type)
      VALUES (
        ${content.url || null}, 
        ${content.title}, 
        ${content.content},
        ${JSON.stringify(metadata)},
        ${'file_name' in content ? content.file_name : null},
        ${'file_type' in content ? content.file_type : null},
        ${'file_size' in content ? content.file_size : null},
        ${sourceType}
      )
      RETURNING id, url, title
    `;
    
    console.log('Document inserted with ID:', document?.id, 'Title:', document?.title);
    
    if (!document || !document.id) {
      console.error('Document insertion failed - no document returned');
      throw new Error('Failed to insert document - no ID returned');
    }
    
    let chunksCreated = 0;
    
    // Generate and store embeddings for each chunk
    console.log(`Processing ${chunks.length} chunks for embedding...`);
    
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      
      if (!chunk.trim()) {
        console.log(`Skipping empty chunk ${i}`);
        continue; // Skip empty chunks
      }
      
      try {
        console.log(`Generating embedding for chunk ${i + 1}/${chunks.length} (${chunk.length} chars)...`);
        
        // Generate embedding using OpenAI
        const { embedding } = await embed({
          model: openai.embedding('text-embedding-ada-002'),
          value: chunk
        });
        
        console.log(`Storing chunk ${i + 1} with embedding (${embedding.length} dimensions)...`);
        
        // Store chunk with embedding
        await sql`
          INSERT INTO document_chunks (document_id, content, embedding, chunk_index)
          VALUES (
            ${document.id}, 
            ${chunk}, 
            ${JSON.stringify(embedding)}::vector,
            ${i}
          )
        `;
        
        chunksCreated++;
        console.log(`Chunk ${i + 1} stored successfully`);
      } catch (error) {
        console.error(`Failed to process chunk ${i}:`, error);
        console.error('Chunk error details:', error);
        // Continue with other chunks even if one fails
      }
    }
    
    console.log(`Total chunks created: ${chunksCreated}/${chunks.length}`);
    
    if (chunksCreated === 0) {
      // Clean up document if no chunks were created
      await sql`DELETE FROM documents WHERE id = ${document.id}`;
      throw new Error('Failed to create any chunks for document');
    }
    
    // Verify the document and chunks are stored
    const verifyDoc = await sql`
      SELECT id, file_name, file_type, file_size 
      FROM documents 
      WHERE id = ${document.id}
    `;
    
    const verifyChunks = await sql`
      SELECT COUNT(*) as count 
      FROM document_chunks 
      WHERE document_id = ${document.id}
    `;
    
    console.log('Verification - Document found:', verifyDoc.length > 0);
    console.log('Verification - Chunks count:', verifyChunks[0]?.count);
    
    const result = {
      id: document.id,
      url: document.url || null,
      title: document.title || null,
      chunksCreated
    };
    
    console.log('=== Document storage complete ===');
    console.log('Result:', result);
    
    return result;
  } catch (error) {
    console.error('=== Document storage failed ===');
    console.error('Error:', error);
    throw new Error(`Failed to store document: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Performs vector similarity search on stored documents
 */
export async function vectorSearch(
  query: string, 
  limit: number = 5,
  similarityThreshold: number = 0.7
): Promise<SearchResult[]> {
  try {
    if (!query.trim()) {
      return [];
    }
    
    // Generate query embedding
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-ada-002'),
      value: query
    });
    
    // Search for similar chunks
    const results = await sql`
      SELECT 
        dc.id as chunk_id,
        dc.document_id,
        dc.content,
        d.title as document_title,
        d.url as document_url,
        1 - (dc.embedding <=> ${JSON.stringify(embedding)}::vector) as similarity
      FROM document_chunks dc
      JOIN documents d ON dc.document_id = d.id
      WHERE 1 - (dc.embedding <=> ${JSON.stringify(embedding)}::vector) > ${similarityThreshold}
      ORDER BY dc.embedding <=> ${JSON.stringify(embedding)}::vector
      LIMIT ${limit}
    `;
    
    return results.map((item: any) => ({
      chunk_id: item.chunk_id,
      document_id: item.document_id,
      content: item.content,
      document_title: item.document_title,
      document_url: item.document_url,
      similarity: parseFloat(item.similarity)
    }));
  } catch (error) {
    console.error('Vector search error:', error);
    throw new Error(`Vector search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Gets a document by ID
 */
export async function getDocumentById(documentId: number): Promise<Document | null> {
  try {
    const result = await sql`
      SELECT * FROM documents WHERE id = ${documentId}
    `;
    return result.length > 0 ? result[0] as Document : null;
  } catch (error) {
    console.error('Error fetching document:', error);
    return null;
  }
}

/**
 * Gets all documents with pagination
 */
export async function getAllDocuments(limit: number = 50, offset: number = 0): Promise<Document[]> {
  try {
    const documents = await sql`
      SELECT * FROM documents 
      ORDER BY created_at DESC 
      LIMIT ${limit}
      OFFSET ${offset}
    `;
    return documents as Document[];
  } catch (error) {
    console.error('Error fetching documents:', error);
    return [];
  }
}

/**
 * Deletes a document and its chunks
 */
export async function deleteDocument(documentId: number): Promise<boolean> {
  try {
    const result = await sql`
      DELETE FROM documents WHERE id = ${documentId}
    `;
    return (result as any).count > 0;
  } catch (error) {
    console.error('Error deleting document:', error);
    return false;
  }
}

/**
 * Gets chunks for a specific document
 */
export async function getDocumentChunks(documentId: number): Promise<DocumentChunk[]> {
  try {
    const chunks = await sql`
      SELECT * FROM document_chunks 
      WHERE document_id = ${documentId}
      ORDER BY chunk_index
    `;
    return chunks as DocumentChunk[];
  } catch (error) {
    console.error('Error fetching document chunks:', error);
    return [];
  }
}

/**
 * Full-text search on documents (requires GIN index)
 */
export async function fullTextSearch(
  query: string,
  limit: number = 10
): Promise<Document[]> {
  try {
    const documents = await sql`
      SELECT * FROM documents
      WHERE to_tsvector('english', content) @@ plainto_tsquery('english', ${query})
      OR to_tsvector('english', title) @@ plainto_tsquery('english', ${query})
      ORDER BY ts_rank(to_tsvector('english', content), plainto_tsquery('english', ${query})) DESC
      LIMIT ${limit}
    `;
    return documents as Document[];
  } catch (error) {
    console.error('Full-text search error:', error);
    return [];
  }
}

/**
 * Stores an SOP document with metadata
 */
export async function storeSOP(
  input: {
    title: string;
    content: string;
    chunks: string[];
    url?: string;
    file_name?: string;
    file_type?: string;
    file_size?: number;
    sop_metadata: SOPMetadata;
  }
): Promise<StoredSOPDocument> {
  try {
    // Validate required SOP metadata
    const { sop_metadata } = input;
    if (!sop_metadata.version || !sop_metadata.category || !sop_metadata.region || !sop_metadata.effective_date) {
      throw new Error('Missing required SOP metadata: version, category, region, and effective_date are required');
    }

    // Store the document first
    const storedDoc = await storeDocument({
      title: input.title,
      content: input.content,
      chunks: input.chunks,
      url: input.url,
      file_name: input.file_name,
      file_type: input.file_type,
      file_size: input.file_size,
      source_type: 'sop',
      metadata: { ...sop_metadata, document_type: 'sop' }
    });

    // Insert SOP metadata
    console.log('Storing SOP metadata...');
    const [sopMetadata] = await sql`
      INSERT INTO sop_metadata (
        document_id,
        version,
        category,
        region,
        effective_date,
        expiry_date,
        is_active,
        supersedes_id,
        approval_status,
        approved_by,
        metadata
      ) VALUES (
        ${storedDoc.id},
        ${sop_metadata.version},
        ${sop_metadata.category},
        ${sop_metadata.region},
        ${sop_metadata.effective_date},
        ${sop_metadata.expiry_date || null},
        ${sop_metadata.is_active !== false},
        ${sop_metadata.supersedes_id || null},
        ${sop_metadata.approval_status || 'approved'},
        ${sop_metadata.approved_by || null},
        ${JSON.stringify(sop_metadata.metadata || {})}
      )
      RETURNING id, version, category, region
    `;

    console.log(`SOP metadata stored with ID: ${sopMetadata.id}`);

    return {
      ...storedDoc,
      sop_id: sopMetadata.id,
      version: sopMetadata.version,
      category: sopMetadata.category,
      region: sopMetadata.region
    };
  } catch (error) {
    console.error('Failed to store SOP:', error);
    throw new Error(`Failed to store SOP: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Gets an SOP by its ID with full metadata
 */
export async function getSOP(sopId: number): Promise<SOPDocument | null> {
  try {
    const result = await sql`
      SELECT 
        d.*,
        s.id as sop_id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.expiry_date,
        s.is_active,
        s.supersedes_id,
        s.approval_status,
        s.approved_by,
        s.metadata as sop_metadata_json,
        s.created_at as sop_created_at,
        s.updated_at as sop_updated_at
      FROM documents d
      JOIN sop_metadata s ON d.id = s.document_id
      WHERE s.id = ${sopId}
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];
    return {
      id: row.id,
      url: row.url,
      title: row.title,
      content: row.content,
      metadata: row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sop_metadata: {
        id: row.sop_id,
        document_id: row.id,
        version: row.version,
        category: row.category,
        region: row.region,
        effective_date: row.effective_date,
        expiry_date: row.expiry_date,
        is_active: row.is_active,
        supersedes_id: row.supersedes_id,
        approval_status: row.approval_status,
        approved_by: row.approved_by,
        metadata: row.sop_metadata_json
      }
    };
  } catch (error) {
    console.error('Error fetching SOP:', error);
    return null;
  }
}

/**
 * Searches SOPs with vector similarity and metadata filters
 */
export async function searchSOPs(
  query: string,
  filters?: SOPSearchFilters,
  limit: number = 5,
  similarityThreshold: number = 0.7
): Promise<SOPSearchResult[]> {
  try {
    if (!query.trim()) {
      return [];
    }

    // Generate query embedding
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-ada-002'),
      value: query
    });

    // Build filter conditions
    const conditions: string[] = [
      `1 - (dc.embedding <=> ${JSON.stringify(embedding)}::vector) > ${similarityThreshold}`
    ];

    if (filters?.category) {
      conditions.push(`s.category = '${filters.category}'`);
    }
    if (filters?.region) {
      conditions.push(`(s.region = '${filters.region}' OR s.region = 'GLOBAL')`);
    }
    if (filters?.is_active !== undefined) {
      conditions.push(`s.is_active = ${filters.is_active}`);
    }
    if (filters?.version) {
      conditions.push(`s.version = '${filters.version}'`);
    }
    if (filters?.approval_status) {
      conditions.push(`s.approval_status = '${filters.approval_status}'`);
    }
    if (filters?.effective_after) {
      conditions.push(`s.effective_date >= '${filters.effective_after}'`);
    }
    if (filters?.effective_before) {
      conditions.push(`s.effective_date <= '${filters.effective_before}'`);
    }

    const whereClause = conditions.join(' AND ');

    // Search for similar chunks in SOPs
    const results = await sql`
      SELECT 
        dc.id as chunk_id,
        dc.document_id,
        dc.content,
        d.title as document_title,
        d.url as document_url,
        s.id as sop_id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.expiry_date,
        1 - (dc.embedding <=> ${JSON.stringify(embedding)}::vector) as similarity
      FROM document_chunks dc
      JOIN documents d ON dc.document_id = d.id
      JOIN sop_metadata s ON d.id = s.document_id
      WHERE ${sql.unsafe(whereClause)}
        AND (s.expiry_date IS NULL OR s.expiry_date > NOW())
      ORDER BY dc.embedding <=> ${JSON.stringify(embedding)}::vector
      LIMIT ${limit}
    `;

    return results.map((item: any) => ({
      chunk_id: item.chunk_id,
      document_id: item.document_id,
      content: item.content,
      document_title: item.document_title,
      document_url: item.document_url,
      similarity: parseFloat(item.similarity),
      sop_id: item.sop_id,
      version: item.version,
      category: item.category,
      region: item.region,
      effective_date: item.effective_date,
      expiry_date: item.expiry_date
    }));
  } catch (error) {
    console.error('SOP search error:', error);
    throw new Error(`SOP search failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Gets an SOP by version, category, and region
 */
export async function getSOPByVersion(
  category: string,
  region: string,
  version: string
): Promise<SOPDocument | null> {
  try {
    const result = await sql`
      SELECT 
        d.*,
        s.id as sop_id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.expiry_date,
        s.is_active,
        s.supersedes_id,
        s.approval_status,
        s.approved_by,
        s.metadata as sop_metadata_json,
        s.created_at as sop_created_at,
        s.updated_at as sop_updated_at
      FROM documents d
      JOIN sop_metadata s ON d.id = s.document_id
      WHERE s.category = ${category}
        AND (s.region = ${region} OR s.region = 'GLOBAL')
        AND s.version = ${version}
      LIMIT 1
    `;

    if (result.length === 0) {
      return null;
    }

    const row = result[0];
    return {
      id: row.id,
      url: row.url,
      title: row.title,
      content: row.content,
      metadata: row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sop_metadata: {
        id: row.sop_id,
        document_id: row.id,
        version: row.version,
        category: row.category,
        region: row.region,
        effective_date: row.effective_date,
        expiry_date: row.expiry_date,
        is_active: row.is_active,
        supersedes_id: row.supersedes_id,
        approval_status: row.approval_status,
        approved_by: row.approved_by,
        metadata: row.sop_metadata_json
      }
    };
  } catch (error) {
    console.error('Error fetching SOP by version:', error);
    return null;
  }
}

/**
 * Gets the latest active SOP version for a category and region
 */
export async function getLatestSOPVersion(
  category: string,
  region: string
): Promise<SOPDocument | null> {
  try {
    // Use the database function
    const result = await sql`
      SELECT * FROM get_latest_sop_version(${category}, ${region})
    `;

    if (result.length === 0) {
      return null;
    }

    // Get the full SOP document
    return await getSOP(result[0].sop_id);
  } catch (error) {
    console.error('Error fetching latest SOP version:', error);
    return null;
  }
}

/**
 * Gets all SOPs for a specific category
 */
export async function getSOPsByCategory(
  category: string,
  activeOnly: boolean = true
): Promise<SOPDocument[]> {
  try {
    const activeCondition = activeOnly ? 'AND s.is_active = true AND (s.expiry_date IS NULL OR s.expiry_date > NOW())' : '';
    
    const results = await sql`
      SELECT 
        d.*,
        s.id as sop_id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.expiry_date,
        s.is_active,
        s.supersedes_id,
        s.approval_status,
        s.approved_by,
        s.metadata as sop_metadata_json,
        s.created_at as sop_created_at,
        s.updated_at as sop_updated_at
      FROM documents d
      JOIN sop_metadata s ON d.id = s.document_id
      WHERE s.category = ${category}
        ${sql.unsafe(activeCondition)}
      ORDER BY s.effective_date DESC
    `;

    return results.map((row: any) => ({
      id: row.id,
      url: row.url,
      title: row.title,
      content: row.content,
      metadata: row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sop_metadata: {
        id: row.sop_id,
        document_id: row.id,
        version: row.version,
        category: row.category,
        region: row.region,
        effective_date: row.effective_date,
        expiry_date: row.expiry_date,
        is_active: row.is_active,
        supersedes_id: row.supersedes_id,
        approval_status: row.approval_status,
        approved_by: row.approved_by,
        metadata: row.sop_metadata_json
      }
    }));
  } catch (error) {
    console.error('Error fetching SOPs by category:', error);
    return [];
  }
}

/**
 * Gets all SOPs for a specific region
 */
export async function getSOPsByRegion(
  region: string,
  activeOnly: boolean = true
): Promise<SOPDocument[]> {
  try {
    const activeCondition = activeOnly ? 'AND s.is_active = true AND (s.expiry_date IS NULL OR s.expiry_date > NOW())' : '';
    
    const results = await sql`
      SELECT 
        d.*,
        s.id as sop_id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.expiry_date,
        s.is_active,
        s.supersedes_id,
        s.approval_status,
        s.approved_by,
        s.metadata as sop_metadata_json,
        s.created_at as sop_created_at,
        s.updated_at as sop_updated_at
      FROM documents d
      JOIN sop_metadata s ON d.id = s.document_id
      WHERE (s.region = ${region} OR s.region = 'GLOBAL')
        ${sql.unsafe(activeCondition)}
      ORDER BY s.effective_date DESC
    `;

    return results.map((row: any) => ({
      id: row.id,
      url: row.url,
      title: row.title,
      content: row.content,
      metadata: row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sop_metadata: {
        id: row.sop_id,
        document_id: row.id,
        version: row.version,
        category: row.category,
        region: row.region,
        effective_date: row.effective_date,
        expiry_date: row.expiry_date,
        is_active: row.is_active,
        supersedes_id: row.supersedes_id,
        approval_status: row.approval_status,
        approved_by: row.approved_by,
        metadata: row.sop_metadata_json
      }
    }));
  } catch (error) {
    console.error('Error fetching SOPs by region:', error);
    return [];
  }
}

/**
 * Gets all currently active SOPs
 */
export async function getActiveSOPs(
  limit: number = 100,
  offset: number = 0
): Promise<SOPDocument[]> {
  try {
    const results = await sql`
      SELECT 
        d.*,
        s.id as sop_id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.expiry_date,
        s.is_active,
        s.supersedes_id,
        s.approval_status,
        s.approved_by,
        s.metadata as sop_metadata_json,
        s.created_at as sop_created_at,
        s.updated_at as sop_updated_at
      FROM documents d
      JOIN sop_metadata s ON d.id = s.document_id
      WHERE s.is_active = true
        AND s.approval_status = 'approved'
        AND s.effective_date <= NOW()
        AND (s.expiry_date IS NULL OR s.expiry_date > NOW())
      ORDER BY s.effective_date DESC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    return results.map((row: any) => ({
      id: row.id,
      url: row.url,
      title: row.title,
      content: row.content,
      metadata: row.metadata,
      created_at: row.created_at,
      updated_at: row.updated_at,
      sop_metadata: {
        id: row.sop_id,
        document_id: row.id,
        version: row.version,
        category: row.category,
        region: row.region,
        effective_date: row.effective_date,
        expiry_date: row.expiry_date,
        is_active: row.is_active,
        supersedes_id: row.supersedes_id,
        approval_status: row.approval_status,
        approved_by: row.approved_by,
        metadata: row.sop_metadata_json
      }
    }));
  } catch (error) {
    console.error('Error fetching active SOPs:', error);
    return [];
  }
}

/**
 * Logs an SOP reference in chat
 */
export async function logSOPReference(reference: SOPReference): Promise<number | null> {
  try {
    const result = await sql`
      SELECT log_sop_reference(
        ${reference.chat_message_id},
        ${reference.sop_id},
        ${reference.reference_type || 'citation'},
        ${reference.reference_context || null},
        ${reference.confidence_score || null}
      ) as reference_id
    `;

    return result[0]?.reference_id || null;
  } catch (error) {
    console.error('Error logging SOP reference:', error);
    return null;
  }
}

/**
 * Test vector store functionality
 */
export async function testVectorStore(): Promise<void> {
  try {
    console.log('Testing vector store connection...');
    
    // Test database connectivity
    const testQuery = await sql`SELECT 1 as test`;
    console.log('Database connection: OK');
    
    // Test vector extension
    const vectorTest = await sql`
      SELECT EXISTS (
        SELECT 1 FROM pg_extension WHERE extname = 'vector'
      ) as vector_enabled
    `;
    console.log('Vector extension:', vectorTest[0].vector_enabled ? 'OK' : 'NOT INSTALLED');
    
    // Test embedding generation
    const { embedding } = await embed({
      model: openai.embedding('text-embedding-ada-002'),
      value: 'test embedding'
    });
    console.log('Embedding generation: OK', `(${embedding.length} dimensions)`);
    
    console.log('Vector store test completed successfully');
  } catch (error) {
    console.error('Vector store test failed:', error);
    throw error;
  }
}

/**
 * Test SOP-specific functions
 */
export async function testSOPFunctions(): Promise<void> {
  try {
    console.log('Testing SOP functions...');
    
    // Test SOP tables exist
    const sopTableTest = await sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_name = 'sop_metadata'
      ) as table_exists
    `;
    console.log('SOP metadata table:', sopTableTest[0].table_exists ? 'OK' : 'NOT FOUND');
    
    // Test SOP views exist
    const sopViewTest = await sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.views 
        WHERE table_name = 'active_sops'
      ) as view_exists
    `;
    console.log('Active SOPs view:', sopViewTest[0].view_exists ? 'OK' : 'NOT FOUND');
    
    // Test SOP function exists
    const sopFunctionTest = await sql`
      SELECT EXISTS (
        SELECT 1 FROM information_schema.routines 
        WHERE routine_name = 'get_latest_sop_version'
      ) as function_exists
    `;
    console.log('Get latest SOP function:', sopFunctionTest[0].function_exists ? 'OK' : 'NOT FOUND');
    
    console.log('SOP functions test completed successfully');
  } catch (error) {
    console.error('SOP functions test failed:', error);
    throw error;
  }
}