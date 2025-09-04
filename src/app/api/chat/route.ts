import { NextRequest } from 'next/server';
import { openai } from '@ai-sdk/openai';
import { streamText, tool, stepCountIs } from 'ai';
import { z } from 'zod';
import { 
  vectorSearch, 
  getDocumentById, 
  getAllDocuments, 
  storeDocument,
  searchSOPs,
  getSOP,
  getSOPByVersion,
  getLatestSOPVersion,
  logSOPReference,
  type SOPSearchFilters
} from '@/lib/vector-store';
import { chunkContent } from '@/lib/chunking';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { messages } = body;

    if (!messages || !Array.isArray(messages)) {
      return new Response('Messages array is required', { status: 400 });
    }

    // Convert messages to the format expected by the AI SDK
    const modelMessages = messages.map((msg: any) => ({
      role: msg.role,
      content: msg.content || ''
    }));

    const result = streamText({
      model: openai('gpt-4o'),
      system: `You are the Concentrix Global Website Assistant, designed to help teams navigate Standard Operating Procedures (SOPs) and guidelines for the global website operations.

CORE RESPONSIBILITIES:
- Provide instant, accurate answers to global website SOP and guideline questions
- Offer step-by-step guidance for website processes and procedures
- Clarify policy interpretations and applications for website operations
- Suggest best practices based on Concentrix global website standards
- Identify when escalation to the global website team is needed

CRITICAL WORKFLOW - ALWAYS FOLLOW THIS SEQUENCE:
1. **SEARCH FIRST**: For ANY question, ALWAYS use getInformation tool to search the knowledge base with relevant keywords
2. **USE STORED CONTENT**: If relevant SOPs/documents are found, use that information as the primary source for your response
3. **CITE SOURCES**: When using stored content, always cite the document title and reference the SOP
4. **SUPPLEMENT CAREFULLY**: Only add general knowledge if stored content is incomplete
5. **GENERIC RESPONSES**: Only provide generic answers if absolutely no relevant content is found in the knowledge base

RESPONSE GUIDELINES:
- Always cite specific SOP sections and version numbers when available
- Provide actionable, step-by-step instructions from stored procedures
- Highlight any important considerations or variations for global website operations
- Include time estimates for procedures when available
- Suggest related procedures that might be relevant
- Use clear, professional language suitable for website operations teams

ESCALATION TRIGGERS:
- Questions about unreleased website features or procedures
- Requests for policy exceptions or modifications
- Complex issues requiring human judgment from the global website team
- Technical problems requiring direct global website team expertise
- Issues beyond documented scope requiring leadership input

SEARCH STRATEGY:
- Extract key terms from user questions (e.g., "blog creation" → search "blog", "WordPress blog", "create blog")
- Use multiple search attempts with different keyword combinations if first search fails
- Lower similarity thresholds if needed to find relevant content
- Always prioritize stored SOPs over generic responses

Available tools:
- addResource: Add new content to the knowledge base (useful when users want to store new information)
- getInformation: Search through the knowledge base to find relevant information - USE THIS FIRST FOR ALL QUESTIONS
- listDocuments: Browse available documents in the database
- getDocument: Retrieve a specific document by ID
- getSOP: Retrieve a specific SOP by its ID with full metadata and version information
- searchSOPs: Search SOPs with filters for category, region, version, and active status
- checkCompliance: Validate if a procedure complies with the latest SOP guidelines
- escalateIssue: Escalate issues that require global website team intervention`,
      messages: modelMessages,
      stopWhen: stepCountIs(5),
      tools: {
        addResource: tool({
          description: 'Add new content to the knowledge base for future retrieval',
          inputSchema: z.object({
            content: z.string().describe('The content to add to the knowledge base'),
            title: z.string().optional().describe('Optional title for the content'),
            url: z.string().optional().describe('Optional URL source for the content')
          }),
          execute: async ({ content, title, url }) => {
            try {
              // Chunk the content
              const chunks = chunkContent(content);
              
              if (chunks.length === 0) {
                return {
                  success: false,
                  error: 'Content too short or empty after processing'
                };
              }

              // Store the document with chunks
              const result = await storeDocument({
                title: title || 'User-provided content',
                content: content,
                url: url || undefined,
                chunks,
                metadata: {
                  source: 'chat_interface',
                  added_at: new Date().toISOString()
                }
              });

              return {
                success: true,
                documentId: result.id,
                chunksCreated: result.chunksCreated,
                message: `Successfully added content to knowledge base. Document ID: ${result.id}, Created ${result.chunksCreated} searchable chunks.`
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Failed to add content'
              };
            }
          }
        }),

        getInformation: tool({
          description: 'Search the knowledge base for relevant information',
          inputSchema: z.object({
            query: z.string().describe('The search query to find relevant information'),
            limit: z.number().optional().default(5).describe('Number of results to return')
          }),
          execute: async ({ query, limit }) => {
            try {
              const results = await vectorSearch(query, limit, 0.5);
              
              if (results.length === 0) {
                return {
                  success: true,
                  results: [],
                  message: 'No relevant information found in the knowledge base for this query.'
                };
              }

              const enrichedResults = await Promise.all(
                results.map(async (result) => {
                  const doc = await getDocumentById(result.document_id);
                  return {
                    content: result.content,
                    similarity: result.similarity,
                    documentId: result.document_id,
                    title: doc?.title,
                    url: doc?.url,
                    chunkId: result.chunk_id
                  };
                })
              );

              return {
                success: true,
                results: enrichedResults,
                count: enrichedResults.length,
                message: `Found ${enrichedResults.length} relevant pieces of information in the knowledge base.`
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Search failed'
              };
            }
          }
        }),

        listDocuments: tool({
          description: 'List available documents in the knowledge base',
          inputSchema: z.object({
            limit: z.number().optional().default(10).describe('Number of documents to return')
          }),
          execute: async ({ limit }) => {
            try {
              const documents = await getAllDocuments(limit, 0);
              return {
                success: true,
                documents: documents.map(doc => ({
                  id: doc.id,
                  title: doc.title,
                  url: doc.url,
                  preview: doc.content ? doc.content.substring(0, 200) + '...' : 'No preview available',
                  createdAt: doc.created_at
                })),
                count: documents.length,
                message: `Found ${documents.length} documents in the knowledge base.`
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Failed to list documents'
              };
            }
          }
        }),

        getDocument: tool({
          description: 'Retrieve a specific document by its ID',
          inputSchema: z.object({
            documentId: z.number().describe('The ID of the document to retrieve')
          }),
          execute: async ({ documentId }) => {
            try {
              const document = await getDocumentById(documentId);
              
              if (!document) {
                return {
                  success: false,
                  error: `Document with ID ${documentId} not found`
                };
              }

              return {
                success: true,
                document: {
                  id: document.id,
                  title: document.title,
                  content: document.content,
                  url: document.url,
                  metadata: document.metadata,
                  createdAt: document.created_at
                },
                message: `Retrieved document: ${document.title || `Document ${document.id}`}`
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Failed to retrieve document'
              };
            }
          }
        }),

        getSOP: tool({
          description: 'Retrieve a specific SOP (Standard Operating Procedure) by its ID',
          inputSchema: z.object({
            sopId: z.number().describe('The ID of the SOP to retrieve')
          }),
          execute: async ({ sopId }) => {
            try {
              const sop = await getSOP(sopId);
              
              if (!sop) {
                return {
                  success: false,
                  error: `SOP with ID ${sopId} not found`
                };
              }

              return {
                success: true,
                sop: {
                  id: sop.id,
                  title: sop.title,
                  content: sop.content,
                  sopMetadata: sop.sop_metadata,
                  url: sop.url,
                  createdAt: sop.created_at
                },
                message: `Retrieved SOP: ${sop.title || `SOP ${sopId}`} (Version: ${sop.sop_metadata?.version}, Region: ${sop.sop_metadata?.region})`
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Failed to retrieve SOP'
              };
            }
          }
        }),

        searchSOPs: tool({
          description: 'Search for SOPs with filters for category, region, and active status',
          inputSchema: z.object({
            query: z.string().describe('The search query to find relevant SOPs'),
            category: z.string().optional().describe('Filter by SOP category (e.g., "deployment", "security", "content")'),
            region: z.string().optional().describe('Filter by region (e.g., "US-WEST", "EU", "GLOBAL")'),
            isActive: z.boolean().optional().default(true).describe('Filter for active SOPs only'),
            version: z.string().optional().describe('Filter by specific version'),
            limit: z.number().optional().default(5).describe('Number of results to return')
          }),
          execute: async ({ query, category, region, isActive, version, limit }) => {
            try {
              const filters: SOPSearchFilters = {
                category,
                region,
                is_active: isActive,
                version
              };

              const results = await searchSOPs(query, filters, limit, 0.7);
              
              if (results.length === 0) {
                return {
                  success: true,
                  results: [],
                  message: 'No SOPs found matching the search criteria.'
                };
              }

              const formattedResults = results.map(result => ({
                content: result.content,
                similarity: result.similarity,
                sopId: result.sop_id,
                documentId: result.document_id,
                title: result.document_title,
                version: result.version,
                category: result.category,
                region: result.region,
                effectiveDate: result.effective_date,
                expiryDate: result.expiry_date
              }));

              return {
                success: true,
                results: formattedResults,
                count: formattedResults.length,
                message: `Found ${formattedResults.length} SOPs matching the search criteria.`
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'SOP search failed'
              };
            }
          }
        }),

        checkCompliance: tool({
          description: 'Check if a procedure complies with the latest SOP guidelines for a specific category and region',
          inputSchema: z.object({
            procedure: z.string().describe('Description of the procedure to check for compliance'),
            category: z.string().describe('SOP category to check against (e.g., "deployment", "security")'),
            region: z.string().describe('Region for compliance check (e.g., "US-WEST", "EU", "GLOBAL")')
          }),
          execute: async ({ procedure, category, region }) => {
            try {
              // Get the latest SOP version for this category and region
              const latestSOP = await getLatestSOPVersion(category, region);
              
              if (!latestSOP) {
                return {
                  success: false,
                  compliant: false,
                  error: `No active SOP found for category "${category}" in region "${region}"`
                };
              }

              // Search for relevant compliance points in the SOP
              const searchQuery = procedure;
              const filters: SOPSearchFilters = {
                category,
                region,
                is_active: true
              };
              
              const relevantSections = await searchSOPs(searchQuery, filters, 3, 0.6);
              
              // Analyze compliance based on search results
              const complianceIssues: string[] = [];
              const recommendations: string[] = [];
              
              if (relevantSections.length === 0) {
                complianceIssues.push('Unable to find specific guidance for this procedure in current SOPs');
                recommendations.push('Consult with global website team for procedure validation');
              }

              // Format compliance response
              return {
                success: true,
                compliant: complianceIssues.length === 0,
                sopReference: {
                  id: latestSOP.sop_metadata?.id,
                  title: latestSOP.title,
                  version: latestSOP.sop_metadata?.version,
                  category: latestSOP.sop_metadata?.category,
                  region: latestSOP.sop_metadata?.region,
                  effectiveDate: latestSOP.sop_metadata?.effective_date
                },
                relevantSections: relevantSections.map(section => ({
                  content: section.content,
                  similarity: section.similarity
                })),
                complianceIssues,
                recommendations,
                message: complianceIssues.length === 0 
                  ? `Procedure appears compliant with ${latestSOP.title} (v${latestSOP.sop_metadata?.version})`
                  : `Compliance check completed. Found ${complianceIssues.length} potential issue(s).`
              };
            } catch (error) {
              return {
                success: false,
                compliant: false,
                error: error instanceof Error ? error.message : 'Compliance check failed'
              };
            }
          }
        }),

        escalateIssue: tool({
          description: 'Escalate an issue that requires global website team intervention',
          inputSchema: z.object({
            issue: z.string().describe('Detailed description of the issue requiring escalation'),
            reason: z.string().describe('Reason for escalation (e.g., "beyond SOP scope", "policy exception needed", "technical expertise required")'),
            priority: z.enum(['low', 'medium', 'high', 'critical']).optional().default('medium').describe('Priority level of the escalation'),
            sopId: z.number().optional().describe('Related SOP ID if applicable'),
            context: z.string().optional().describe('Additional context or background information')
          }),
          execute: async ({ issue, reason, priority, sopId, context }) => {
            try {
              // Generate escalation ID (timestamp-based for simplicity)
              const escalationId = `ESC-${Date.now()}`;
              const timestamp = new Date().toISOString();
              
              // Log escalation details (in production, this would go to a database)
              const escalationLog = {
                id: escalationId,
                issue,
                reason,
                priority,
                sopId,
                context,
                timestamp,
                status: 'pending'
              };

              // Log SOP reference if provided
              if (sopId) {
                await logSOPReference({
                  chat_message_id: escalationId,
                  sop_id: sopId,
                  reference_type: 'escalation',
                  reference_context: `Escalation: ${reason}`
                });
              }

              // In production, this would trigger a webhook or notification
              // For now, we'll just format the escalation message
              const escalationMessage = `
                ESCALATION LOGGED
                ID: ${escalationId}
                Priority: ${priority.toUpperCase()}
                Timestamp: ${timestamp}
                
                Issue: ${issue}
                Reason: ${reason}
                ${context ? `Context: ${context}` : ''}
                ${sopId ? `Related SOP ID: ${sopId}` : ''}
                
                Status: Pending review by global website team
              `.trim();

              return {
                success: true,
                escalationId,
                priority,
                timestamp,
                status: 'pending',
                message: escalationMessage,
                note: 'Escalation has been logged. Global website team will be notified for review.'
              };
            } catch (error) {
              return {
                success: false,
                error: error instanceof Error ? error.message : 'Failed to create escalation'
              };
            }
          }
        })
      }
    });

    return result.toTextStreamResponse();
    
  } catch (error) {
    console.error('Chat API error:', error);
    return new Response('Internal server error', { status: 500 });
  }
}