-- Migration 002: Add SOP (Standard Operating Procedure) metadata support
-- This migration adds tables to support SOP-specific features while maintaining
-- backward compatibility with existing document storage
--
-- Dependencies: Requires existing documents and document_chunks tables from schema.sql
-- Date: 2025-09-04

-- ============================================================================
-- Table: sop_metadata
-- Purpose: Stores SOP-specific metadata for documents that are SOPs
-- Relationship: Optional extension of documents table
-- ============================================================================
CREATE TABLE IF NOT EXISTS sop_metadata (
    id BIGSERIAL PRIMARY KEY,
    document_id BIGINT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    version VARCHAR(50) NOT NULL, -- e.g., "1.0", "2.1", "3.0-draft"
    category VARCHAR(100) NOT NULL, -- e.g., "Account Management", "Technical Support"
    region VARCHAR(50) NOT NULL, -- e.g., "US-WEST", "EMEA", "APAC", "GLOBAL"
    effective_date TIMESTAMP NOT NULL, -- When this SOP becomes active
    expiry_date TIMESTAMP, -- When this SOP expires (NULL = no expiry)
    is_active BOOLEAN DEFAULT true, -- Quick flag for active/inactive status
    supersedes_id BIGINT REFERENCES sop_metadata(id), -- Links to previous version
    approval_status VARCHAR(20) DEFAULT 'approved', -- approved, draft, review
    approved_by VARCHAR(255), -- Who approved this SOP
    metadata JSONB DEFAULT '{}', -- Additional flexible metadata
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Ensure one document can only have one SOP metadata entry per version
    CONSTRAINT unique_sop_document_version UNIQUE(document_id, version)
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_sop_metadata_category ON sop_metadata(category);
CREATE INDEX IF NOT EXISTS idx_sop_metadata_region ON sop_metadata(region);
CREATE INDEX IF NOT EXISTS idx_sop_metadata_effective_date ON sop_metadata(effective_date);
CREATE INDEX IF NOT EXISTS idx_sop_metadata_expiry_date ON sop_metadata(expiry_date);
CREATE INDEX IF NOT EXISTS idx_sop_metadata_is_active ON sop_metadata(is_active);
CREATE INDEX IF NOT EXISTS idx_sop_metadata_version ON sop_metadata(version);
CREATE INDEX IF NOT EXISTS idx_sop_metadata_document_id ON sop_metadata(document_id);

-- ============================================================================
-- Table: sop_references
-- Purpose: Tracks when SOPs are cited/referenced in chat conversations
-- Use case: Analytics on which SOPs are most frequently used
-- ============================================================================
CREATE TABLE IF NOT EXISTS sop_references (
    id BIGSERIAL PRIMARY KEY,
    chat_message_id VARCHAR(255) NOT NULL, -- ID from chat system
    sop_id BIGINT NOT NULL REFERENCES sop_metadata(id) ON DELETE CASCADE,
    reference_type VARCHAR(50) DEFAULT 'citation', -- citation, compliance_check, escalation
    reference_context TEXT, -- The context in which SOP was referenced
    user_session_id VARCHAR(255), -- Optional: track which user session
    confidence_score FLOAT, -- Optional: AI confidence in the reference
    created_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for analytics queries
CREATE INDEX IF NOT EXISTS idx_sop_references_sop_id ON sop_references(sop_id);
CREATE INDEX IF NOT EXISTS idx_sop_references_created_at ON sop_references(created_at);
CREATE INDEX IF NOT EXISTS idx_sop_references_chat_message_id ON sop_references(chat_message_id);
CREATE INDEX IF NOT EXISTS idx_sop_references_reference_type ON sop_references(reference_type);

-- ============================================================================
-- Table: escalations
-- Purpose: Logs escalation events for tracking and compliance
-- Use case: When issues need to be escalated per SOP guidelines
-- ============================================================================
CREATE TABLE IF NOT EXISTS escalations (
    id BIGSERIAL PRIMARY KEY,
    escalation_reason TEXT NOT NULL, -- Why was this escalated
    escalated_by VARCHAR(255) NOT NULL, -- System or user ID that triggered escalation
    escalation_type VARCHAR(50) NOT NULL, -- technical, compliance, customer_request, etc.
    priority VARCHAR(20) NOT NULL DEFAULT 'medium', -- low, medium, high, critical
    status VARCHAR(50) NOT NULL DEFAULT 'pending', -- pending, acknowledged, in_progress, resolved, cancelled
    chat_message_id VARCHAR(255), -- Optional: related chat message
    sop_id BIGINT REFERENCES sop_metadata(id) ON DELETE SET NULL, -- Related SOP if applicable
    assigned_to VARCHAR(255), -- Who is handling the escalation
    resolution_notes TEXT, -- Notes about how it was resolved
    resolution_time TIMESTAMP, -- When it was resolved
    metadata JSONB DEFAULT '{}', -- Additional data (ticket IDs, etc.)
    escalation_timestamp TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for escalation queries
CREATE INDEX IF NOT EXISTS idx_escalations_status ON escalations(status);
CREATE INDEX IF NOT EXISTS idx_escalations_priority ON escalations(priority);
CREATE INDEX IF NOT EXISTS idx_escalations_escalation_timestamp ON escalations(escalation_timestamp);
CREATE INDEX IF NOT EXISTS idx_escalations_escalation_type ON escalations(escalation_type);
CREATE INDEX IF NOT EXISTS idx_escalations_sop_id ON escalations(sop_id);
CREATE INDEX IF NOT EXISTS idx_escalations_assigned_to ON escalations(assigned_to);

-- ============================================================================
-- Table: procedure_times
-- Purpose: Stores estimated and actual time for procedures in SOPs
-- Use case: Help agents understand how long procedures should take
-- ============================================================================
CREATE TABLE IF NOT EXISTS procedure_times (
    id BIGSERIAL PRIMARY KEY,
    sop_id BIGINT NOT NULL REFERENCES sop_metadata(id) ON DELETE CASCADE,
    procedure_name VARCHAR(255) NOT NULL, -- Name/ID of the procedure
    procedure_description TEXT, -- Optional description
    estimated_minutes INTEGER NOT NULL, -- Official estimate from SOP
    average_actual_minutes INTEGER, -- Calculated from actual usage
    min_minutes INTEGER, -- Fastest recorded time
    max_minutes INTEGER, -- Longest recorded time
    sample_count INTEGER DEFAULT 0, -- Number of samples in average
    last_updated TIMESTAMP DEFAULT NOW(),
    created_at TIMESTAMP DEFAULT NOW(),
    
    -- One procedure per SOP
    CONSTRAINT unique_sop_procedure UNIQUE(sop_id, procedure_name)
);

-- Indexes for procedure time queries
CREATE INDEX IF NOT EXISTS idx_procedure_times_sop_id ON procedure_times(sop_id);
CREATE INDEX IF NOT EXISTS idx_procedure_times_procedure_name ON procedure_times(procedure_name);

-- ============================================================================
-- Helper Views for Common Queries
-- ============================================================================

-- View: Active SOPs with document details
CREATE OR REPLACE VIEW active_sops AS
SELECT 
    s.id as sop_id,
    s.document_id,
    d.title as document_title,
    d.file_name,
    s.version,
    s.category,
    s.region,
    s.effective_date,
    s.expiry_date,
    s.approved_by,
    d.created_at as document_created,
    s.created_at as sop_created
FROM sop_metadata s
JOIN documents d ON s.document_id = d.id
WHERE s.is_active = true 
  AND s.approval_status = 'approved'
  AND s.effective_date <= NOW()
  AND (s.expiry_date IS NULL OR s.expiry_date > NOW());

-- View: SOP usage statistics
CREATE OR REPLACE VIEW sop_usage_stats AS
SELECT 
    s.id as sop_id,
    s.version,
    s.category,
    s.region,
    COUNT(DISTINCT r.id) as reference_count,
    COUNT(DISTINCT r.chat_message_id) as unique_conversations,
    MAX(r.created_at) as last_referenced
FROM sop_metadata s
LEFT JOIN sop_references r ON s.id = r.sop_id
GROUP BY s.id, s.version, s.category, s.region;

-- ============================================================================
-- Helper Functions
-- ============================================================================

-- Function: Get the latest version of an SOP for a given category and region
CREATE OR REPLACE FUNCTION get_latest_sop_version(
    p_category VARCHAR(100),
    p_region VARCHAR(50)
)
RETURNS TABLE(
    sop_id BIGINT,
    document_id BIGINT,
    version VARCHAR(50),
    effective_date TIMESTAMP
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        s.id as sop_id,
        s.document_id,
        s.version,
        s.effective_date
    FROM sop_metadata s
    WHERE s.category = p_category
      AND (s.region = p_region OR s.region = 'GLOBAL')
      AND s.is_active = true
      AND s.approval_status = 'approved'
      AND s.effective_date <= NOW()
      AND (s.expiry_date IS NULL OR s.expiry_date > NOW())
    ORDER BY s.effective_date DESC
    LIMIT 1;
END;
$$;

-- Function: Log an SOP reference
CREATE OR REPLACE FUNCTION log_sop_reference(
    p_chat_message_id VARCHAR(255),
    p_sop_id BIGINT,
    p_reference_type VARCHAR(50) DEFAULT 'citation',
    p_context TEXT DEFAULT NULL,
    p_confidence FLOAT DEFAULT NULL
)
RETURNS BIGINT
LANGUAGE plpgsql
AS $$
DECLARE
    v_reference_id BIGINT;
BEGIN
    INSERT INTO sop_references (
        chat_message_id,
        sop_id,
        reference_type,
        reference_context,
        confidence_score
    ) VALUES (
        p_chat_message_id,
        p_sop_id,
        p_reference_type,
        p_context,
        p_confidence
    ) RETURNING id INTO v_reference_id;
    
    RETURN v_reference_id;
END;
$$;

-- ============================================================================
-- Migration Validation
-- ============================================================================

-- Add comment to track migration version
COMMENT ON TABLE sop_metadata IS 'Migration 002: SOP metadata support - Applied on 2025-09-04';
COMMENT ON TABLE sop_references IS 'Migration 002: Tracks SOP usage in chat - Applied on 2025-09-04';
COMMENT ON TABLE escalations IS 'Migration 002: Escalation logging - Applied on 2025-09-04';
COMMENT ON TABLE procedure_times IS 'Migration 002: Procedure time tracking - Applied on 2025-09-04';