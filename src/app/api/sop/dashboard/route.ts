import { NextRequest, NextResponse } from 'next/server';
import { sql } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    // Get total SOPs count and status breakdown
    const totalSOPs = await sql`
      SELECT 
        COUNT(*) as total_sops,
        COUNT(CASE WHEN is_active = true AND approval_status = 'approved' THEN 1 END) as active_sops,
        COUNT(CASE WHEN expiry_date IS NOT NULL AND expiry_date < NOW() THEN 1 END) as expired_sops,
        COUNT(CASE WHEN approval_status = 'draft' THEN 1 END) as draft_sops
      FROM sop_metadata
    `;

    // Get SOPs by category
    const sopsByCategory = await sql`
      SELECT 
        category,
        COUNT(*) as count,
        COUNT(CASE WHEN is_active = true AND approval_status = 'approved' THEN 1 END) as active_count
      FROM sop_metadata
      GROUP BY category
      ORDER BY count DESC
    `;

    // Get SOPs by region
    const sopsByRegion = await sql`
      SELECT 
        region,
        COUNT(*) as count,
        COUNT(CASE WHEN is_active = true AND approval_status = 'approved' THEN 1 END) as active_count
      FROM sop_metadata
      GROUP BY region
      ORDER BY count DESC
    `;

    // Get recent SOP updates (last 30 days)
    const recentUpdates = await sql`
      SELECT 
        s.id,
        s.version,
        s.category,
        s.region,
        s.effective_date,
        s.approval_status,
        d.title,
        d.file_name,
        s.updated_at
      FROM sop_metadata s
      JOIN documents d ON s.document_id = d.id
      WHERE s.updated_at >= NOW() - INTERVAL '30 days'
      ORDER BY s.updated_at DESC
      LIMIT 10
    `;

    // Get expiring SOPs (next 30 days)
    const expiringSoon = await sql`
      SELECT 
        s.id,
        s.version,
        s.category,
        s.region,
        s.expiry_date,
        d.title,
        d.file_name,
        EXTRACT(days FROM (s.expiry_date - NOW())) as days_until_expiry
      FROM sop_metadata s
      JOIN documents d ON s.document_id = d.id
      WHERE s.expiry_date IS NOT NULL 
        AND s.expiry_date > NOW()
        AND s.expiry_date <= NOW() + INTERVAL '30 days'
        AND s.is_active = true
      ORDER BY s.expiry_date ASC
    `;

    // Get most referenced SOPs (from sop_usage_stats view)
    const mostReferenced = await sql`
      SELECT 
        sop_id,
        version,
        category,
        region,
        reference_count,
        unique_conversations,
        last_referenced
      FROM sop_usage_stats
      WHERE reference_count > 0
      ORDER BY reference_count DESC
      LIMIT 5
    `;

    // Get escalation statistics
    const escalationStats = await sql`
      SELECT 
        COUNT(*) as total_escalations,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_escalations,
        COUNT(CASE WHEN escalation_timestamp >= NOW() - INTERVAL '7 days' THEN 1 END) as weekly_escalations
      FROM escalations
    `;

    return NextResponse.json({
      metrics: {
        totalSOPs: Number(totalSOPs[0]?.total_sops || 0),
        activeSOPs: Number(totalSOPs[0]?.active_sops || 0),
        expiredSOPs: Number(totalSOPs[0]?.expired_sops || 0),
        draftSOPs: Number(totalSOPs[0]?.draft_sops || 0)
      },
      sopsByCategory: sopsByCategory.map(item => ({
        category: item.category,
        total: Number(item.count),
        active: Number(item.active_count)
      })),
      sopsByRegion: sopsByRegion.map(item => ({
        region: item.region,
        total: Number(item.count),
        active: Number(item.active_count)
      })),
      recentUpdates: recentUpdates.map(item => ({
        id: item.id,
        version: item.version,
        category: item.category,
        region: item.region,
        title: item.title,
        fileName: item.file_name,
        effectiveDate: item.effective_date,
        approvalStatus: item.approval_status,
        updatedAt: item.updated_at
      })),
      expiringSoon: expiringSoon.map(item => ({
        id: item.id,
        version: item.version,
        category: item.category,
        region: item.region,
        title: item.title,
        fileName: item.file_name,
        expiryDate: item.expiry_date,
        daysUntilExpiry: Number(item.days_until_expiry)
      })),
      mostReferenced: mostReferenced.map(item => ({
        sopId: item.sop_id,
        version: item.version,
        category: item.category,
        region: item.region,
        referenceCount: Number(item.reference_count),
        uniqueConversations: Number(item.unique_conversations),
        lastReferenced: item.last_referenced
      })),
      escalationStats: {
        total: Number(escalationStats[0]?.total_escalations || 0),
        pending: Number(escalationStats[0]?.pending_escalations || 0),
        weekly: Number(escalationStats[0]?.weekly_escalations || 0)
      }
    });

  } catch (error) {
    console.error('Error fetching SOP dashboard data:', error);
    return NextResponse.json(
      { error: 'Failed to fetch SOP dashboard data' },
      { status: 500 }
    );
  }
}